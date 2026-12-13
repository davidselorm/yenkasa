import { AcousticFeatures, DysarthricSample, DysarthriaProfile, GhanaianLanguage } from '../types';
import { INITIAL_AAC_VOCABULARY } from '../data/aacVocabulary';

export interface AcousticFrame {
  energy: number;
  spectralCentroid: number;
  zeroCrossingRate: number;
  pitchEstimate: number;
}

export interface RepairResult {
  matchedId: string;
  matchedText: string;
  english: string;
  phonetic?: string;
  confidence: number; // 0 to 1
  isCalibratedMatch: boolean;
  acousticMetrics: {
    energy: number;
    spectralCentroid: number;
    zeroCrossingRate: number;
    durationMs: number;
  };
  repairedAudioReady: boolean;
}

const STORAGE_KEY_PROFILE = 'yenkasa_dysarthria_profile_v1';

class SpeechRepairASREngine {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;
  private isListening = false;
  private activeProfile: DysarthriaProfile;

  constructor() {
    this.activeProfile = this.loadProfile();
  }

  private loadProfile(): DysarthriaProfile {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PROFILE);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.calibratedSamples)) {
          return parsed as DysarthriaProfile;
        }
      }
    } catch (e) {
      console.warn('Could not load dysarthria profile from storage', e);
    }

    return {
      id: 'default-profile',
      userName: 'Personal Profile',
      conditionType: 'dysarthria',
      sensitivity: 0.75,
      calibratedSamples: [],
      updatedAt: new Date().toISOString()
    };
  }

  public saveProfile(profile: DysarthriaProfile): void {
    this.activeProfile = profile;
    try {
      localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(profile));
    } catch (e) {
      console.error('Failed to save dysarthria profile', e);
    }
  }

  public clearCalibration(): void {
    this.saveProfile({
      ...this.activeProfile,
      calibratedSamples: [],
      updatedAt: new Date().toISOString()
    });
  }

  public getProfile(): DysarthriaProfile {
    return this.activeProfile;
  }

  /**
   * Start microphone capture and return Web Audio analyser node for visualizers.
   * Reuses a single AudioContext across captures to avoid exhausting browser limits.
   */
  public async startListening(): Promise<AnalyserNode> {
    if (this.isListening && this.analyser) {
      return this.analyser;
    }

    const AudioCtxClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      this.audioCtx = new AudioCtxClass();
    }
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: false, // keep dysarthric formants unsuppressed
        autoGainControl: true
      }
    });

    const source = this.audioCtx.createMediaStreamSource(this.mediaStream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.75;

    source.connect(this.analyser);
    this.isListening = true;

    return this.analyser;
  }

  public stopListening(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    this.analyser = null;
    if (this.audioCtx && this.audioCtx.state === 'running') {
      void this.audioCtx.suspend();
    }
    this.isListening = false;
  }

  /**
   * Extract instantaneous acoustic features from a single audio frame.
   */
  public extractAcousticFeatures(
    timeData: Float32Array,
    freqData: Uint8Array,
    durationMs: number
  ): AcousticFeatures {
    // 1. RMS Energy
    let sumSquares = 0;
    for (let i = 0; i < timeData.length; i++) {
      sumSquares += timeData[i] * timeData[i];
    }
    const rmsEnergy = Math.sqrt(sumSquares / timeData.length);

    // 2. Zero Crossing Rate (ZCR)
    let zeroCrossings = 0;
    for (let i = 1; i < timeData.length; i++) {
      if ((timeData[i] >= 0 && timeData[i - 1] < 0) || (timeData[i] < 0 && timeData[i - 1] >= 0)) {
        zeroCrossings++;
      }
    }
    const zcr = zeroCrossings / timeData.length;

    // 3. Spectral Centroid
    let num = 0;
    let denom = 0;
    for (let i = 0; i < freqData.length; i++) {
      num += i * freqData[i];
      denom += freqData[i];
    }
    const binHz = this.audioCtx ? this.audioCtx.sampleRate / 1024 : 43.0;
    const spectralCentroid = denom > 0 ? (num / denom) * binHz : 0;

    return {
      energy: Math.min(1, rmsEnergy * 5),
      spectralCentroid: Math.round(spectralCentroid),
      zeroCrossingRate: Math.round(zcr * 1000) / 1000,
      pitchEstimate: spectralCentroid > 0 ? Math.max(90, Math.min(350, Math.round(spectralCentroid * 0.15))) : 120,
      durationMs
    };
  }

  /**
   * Aggregate all captured frames across a recording, isolating voiced segments
   * above the noise floor so trailing silence at button-release does not ruin matching.
   */
  public aggregateFeatures(frames: AcousticFrame[], totalDurationMs: number): AcousticFeatures {
    if (frames.length === 0) {
      return {
        energy: 0,
        spectralCentroid: 0,
        zeroCrossingRate: 0,
        pitchEstimate: 120,
        durationMs: totalDurationMs
      };
    }

    let peakEnergy = 0;
    for (const f of frames) {
      if (f.energy > peakEnergy) peakEnergy = f.energy;
    }

    const activeThreshold = Math.max(0.03, peakEnergy * 0.25);
    const activeFrames = frames.filter(f => f.energy >= activeThreshold);
    const selected = activeFrames.length > 0 ? activeFrames : frames;

    let weightSum = 0;
    let weightedEnergy = 0;
    let weightedCentroid = 0;
    let weightedZcr = 0;
    let weightedPitch = 0;

    for (const f of selected) {
      const w = Math.max(0.01, f.energy);
      weightSum += w;
      weightedEnergy += f.energy * w;
      weightedCentroid += f.spectralCentroid * w;
      weightedZcr += f.zeroCrossingRate * w;
      weightedPitch += f.pitchEstimate * w;
    }

    const activeRatio = selected.length / frames.length;
    const effectiveDurationMs = Math.max(120, Math.round(totalDurationMs * Math.max(0.3, activeRatio)));

    return {
      energy: Math.min(1, Math.round((weightedEnergy / weightSum) * 1000) / 1000),
      spectralCentroid: Math.round(weightedCentroid / weightSum),
      zeroCrossingRate: Math.round((weightedZcr / weightSum) * 1000) / 1000,
      pitchEstimate: Math.round(weightedPitch / weightSum),
      durationMs: effectiveDurationMs
    };
  }

  /**
   * Calibrate a target phrase for dysarthric acoustic pattern matching.
   */
  public addCalibrationSample(
    phraseId: string,
    targetPhrase: string,
    acousticFeatures: AcousticFeatures
  ): void {
    const newSample: DysarthricSample = {
      phraseId,
      targetPhrase,
      timestamp: Date.now(),
      acousticFeatures
    };

    const updatedSamples = this.activeProfile.calibratedSamples.filter(s => s.phraseId !== phraseId);
    updatedSamples.push(newSample);

    this.saveProfile({
      ...this.activeProfile,
      calibratedSamples: updatedSamples,
      updatedAt: new Date().toISOString()
    });
  }

  /**
   * Repair dysarthric / distorted vocal input and map to intended Ghanaian phrase.
   */
  public repairSpeech(
    capturedFeatures: AcousticFeatures,
    currentLanguage: GhanaianLanguage
  ): RepairResult {
    let bestMatchId = 'food-water';
    let highestScore = 0;
    let isCalibratedMatch = false;

    // 1. Compare against user's personal calibrated vocal samples
    if (this.activeProfile.calibratedSamples.length > 0) {
      for (const sample of this.activeProfile.calibratedSamples) {
        const energyDiff = Math.abs(capturedFeatures.energy - sample.acousticFeatures.energy);
        const centroidDiff =
          Math.abs(capturedFeatures.spectralCentroid - sample.acousticFeatures.spectralCentroid) / 2000;
        const zcrDiff =
          Math.abs(capturedFeatures.zeroCrossingRate - sample.acousticFeatures.zeroCrossingRate) * 4;
        const durDiff =
          Math.abs(capturedFeatures.durationMs - sample.acousticFeatures.durationMs) / 1500;

        const compositeDistance =
          energyDiff * 0.25 + centroidDiff * 0.35 + zcrDiff * 0.15 + durDiff * 0.25;

        const similarityScore = Math.max(0.05, Math.min(0.99, 1 - compositeDistance));

        if (similarityScore > highestScore) {
          highestScore = similarityScore;
          bestMatchId = sample.phraseId;
        }
      }

      const matchThreshold = Math.max(0.45, 0.7 - this.activeProfile.sensitivity * 0.2);
      if (highestScore >= matchThreshold) {
        isCalibratedMatch = true;
      }
    }

    // 2. Fallback heuristic matching if uncalibrated or low similarity
    if (!isCalibratedMatch) {
      if (capturedFeatures.durationMs < 650) {
        bestMatchId = capturedFeatures.energy > 0.35 ? 'greet-yes' : 'greet-no';
        highestScore = 0.62;
      } else if (capturedFeatures.energy > 0.58 && capturedFeatures.spectralCentroid > 1600) {
        bestMatchId = 'emg-help-now';
        highestScore = 0.68;
      } else if (capturedFeatures.durationMs > 1400) {
        bestMatchId = 'greet-thank-you';
        highestScore = 0.58;
      } else if (capturedFeatures.spectralCentroid < 900) {
        bestMatchId = 'food-hungry';
        highestScore = 0.54;
      } else {
        bestMatchId = 'food-water';
        highestScore = 0.56;
      }
    }

    const matchedCard =
      INITIAL_AAC_VOCABULARY.find(c => c.id === bestMatchId) || INITIAL_AAC_VOCABULARY[0];
    const phraseText =
      matchedCard.translations[currentLanguage] || matchedCard.translations['twi-asante'];

    return {
      matchedId: matchedCard.id,
      matchedText: phraseText,
      english: matchedCard.english,
      phonetic: matchedCard.phonetics?.[currentLanguage],
      confidence: Math.round(highestScore * 100) / 100,
      isCalibratedMatch,
      acousticMetrics: {
        energy: capturedFeatures.energy,
        spectralCentroid: capturedFeatures.spectralCentroid,
        zeroCrossingRate: capturedFeatures.zeroCrossingRate,
        durationMs: capturedFeatures.durationMs
      },
      repairedAudioReady: true
    };
  }

  /**
   * Conversational partner speech recognition (Speech-to-Text).
   * Returns a cleanup function that stops recognition immediately.
   */
  public listenPartnerSpeech(
    onResult: (transcript: string) => void,
    onError: (err: string) => void,
    onEnd?: () => void
  ): () => void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      onError('Voice transcription is not supported in this browser. Use the partner text box instead.');
      onEnd?.();
      return () => {};
    }

    const recognition = new SpeechRecognitionClass();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-GH';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }
      if (finalTranscript.trim()) {
        onResult(finalTranscript.trim());
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onerror = (event: any) => {
      if (event.error !== 'aborted') {
        onError(
          event.error === 'not-allowed'
            ? 'Microphone permission was denied.'
            : `Speech recognition error: ${event.error}`
        );
      }
    };

    recognition.onend = () => {
      onEnd?.();
    };

    try {
      recognition.start();
    } catch {
      onError('Could not start speech recognition.');
      onEnd?.();
      return () => {};
    }

    return () => {
      try {
        recognition.abort();
      } catch {
        // ignore
      }
    };
  }
}

export const speechRepairASR = new SpeechRepairASREngine();
