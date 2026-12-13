import {
  AACTile,
  AcousticFeatures,
  DysarthricSample,
  DysarthriaProfile,
  GhanaianLanguage
} from '../types';
import { INITIAL_AAC_VOCABULARY } from '../data/aacVocabulary';

export interface AcousticFrame {
  energy: number;
  spectralCentroid: number;
  zeroCrossingRate: number;
  pitchEstimate: number;
}

export interface RepairCandidate {
  tileId: string;
  text: string;
  english: string;
  icon: string;
  phonetic?: string;
  recordedAudioDataUrl?: string;
  score: number; // 0 to 1
}

export interface RepairResult {
  matchedId: string;
  matchedText: string;
  english: string;
  phonetic?: string;
  recordedAudioDataUrl?: string;
  confidence: number; // 0 to 1
  isCalibratedMatch: boolean;
  matchSource: 'ghana-asr' | 'personal-calibration' | 'acoustic-heuristic';
  rawTranscript?: string;
  asrProvider?: string;
  candidates: RepairCandidate[];
  acousticMetrics: {
    energy: number;
    spectralCentroid: number;
    zeroCrossingRate: number;
    durationMs: number;
  };
  repairedAudioReady: boolean;
}

export interface ASRServerStatus {
  ok: boolean;
  khayaConfigured: boolean;
  groqConfigured: boolean;
  abenaAvailable: boolean;
}

export interface TranscribeResult {
  text: string;
  provider: string;
  language: string;
}

const STORAGE_KEY_PROFILE = 'yenkasa_dysarthria_profile_v1';

/**
 * Normalize Ghanaian text for forgiving dysarthric / dialectal comparison:
 * strips punctuation, folds ɛ->e, ɔ->o, ŋ->n, ɣ->g, ɖ->d, ƒ->f, ʋ->v,
 * collapses repeated vowels, and simplifies common Akan consonant equivalences.
 */
function normalizeGhanaianForMatch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ɛ/g, 'e')
    .replace(/ɔ/g, 'o')
    .replace(/ŋ/g, 'n')
    .replace(/ɣ/g, 'g')
    .replace(/ɖ/g, 'd')
    .replace(/ƒ/g, 'f')
    .replace(/ʋ/g, 'v')
    .replace(/ʊ/g, 'u')
    .replace(/ky/g, 'ch')
    .replace(/gy/g, 'j')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/(.)\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function getBigrams(str: string): Set<string> {
  const s = str.replace(/\s+/g, '');
  const set = new Set<string>();
  if (s.length < 2) {
    if (s.length === 1) set.add(s);
    return set;
  }
  for (let i = 0; i < s.length - 1; i++) {
    set.add(s.slice(i, i + 2));
  }
  return set;
}

function diceSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const setA = getBigrams(a);
  const setB = getBigrams(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let overlap = 0;
  setA.forEach(bg => {
    if (setB.has(bg)) overlap++;
  });
  return (2 * overlap) / (setA.size + setB.size);
}

function levenshteinSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const lenA = a.length;
  const lenB = b.length;
  const maxLen = Math.max(lenA, lenB);
  if (maxLen === 0) return 1;

  const prev = new Array<number>(lenB + 1);
  const curr = new Array<number>(lenB + 1);
  for (let j = 0; j <= lenB; j++) prev[j] = j;

  for (let i = 1; i <= lenA; i++) {
    curr[0] = i;
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= lenB; j++) prev[j] = curr[j];
  }

  return Math.max(0, 1 - prev[lenB] / maxLen);
}

function tokenOverlapScore(query: string, target: string): number {
  const qTokens = query.split(' ').filter(t => t.length >= 2);
  const tTokens = target.split(' ').filter(t => t.length >= 2);
  if (qTokens.length === 0 || tTokens.length === 0) return 0;

  let matchedWeight = 0;
  for (const qt of qTokens) {
    let bestTokenSim = 0;
    for (const tt of tTokens) {
      if (tt === qt) {
        bestTokenSim = 1;
        break;
      }
      if (tt.startsWith(qt) || qt.startsWith(tt)) {
        bestTokenSim = Math.max(bestTokenSim, 0.86);
      } else {
        bestTokenSim = Math.max(bestTokenSim, diceSimilarity(qt, tt));
      }
    }
    if (bestTokenSim >= 0.55) {
      matchedWeight += bestTokenSim;
    }
  }

  const precision = matchedWeight / qTokens.length;
  const recall = matchedWeight / tTokens.length;
  if (precision + recall === 0) return 0;
  return (2 * precision * recall) / (precision + recall);
}

function computePhraseSimilarity(rawQuery: string, rawTarget: string): number {
  const q = normalizeGhanaianForMatch(rawQuery);
  const t = normalizeGhanaianForMatch(rawTarget);
  if (!q || !t) return 0;
  if (q === t) return 0.99;

  // High boost when short query is clearly contained inside the phrase (e.g. "nsuo" -> "Nsuo a mɛnom")
  let containment = 0;
  if (q.length >= 3 && (t.includes(q) || q.includes(t))) {
    const ratio = Math.min(q.length, t.length) / Math.max(q.length, t.length);
    containment = 0.72 + ratio * 0.24;
  }

  const dice = diceSimilarity(q, t);
  const tokens = tokenOverlapScore(q, t);
  const edit = q.length <= 28 && t.length <= 36 ? levenshteinSimilarity(q, t) : dice;

  return Math.min(0.98, Math.max(containment, dice * 0.4 + tokens * 0.4 + edit * 0.2));
}

class SpeechRepairASREngine {
  private activeProfile: DysarthriaProfile;
  private cachedServerStatus: ASRServerStatus | null = null;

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

  public async getServerStatus(): Promise<ASRServerStatus> {
    if (this.cachedServerStatus) return this.cachedServerStatus;
    try {
      const res = await fetch('/api/asr?mode=status', { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const data = (await res.json()) as ASRServerStatus;
        this.cachedServerStatus = data;
        return data;
      }
    } catch {
      // Local vite dev without Vercel Functions
    }
    return { ok: false, khayaConfigured: false, groqConfigured: false, abenaAvailable: true };
  }

  /**
   * Send recorded 16 kHz WAV audio to Vercel /api/asr for native Ghanaian transcription.
   */
  public async transcribeAudio(
    wavBlob: Blob,
    language: GhanaianLanguage | 'en-gh',
    signal?: AbortSignal
  ): Promise<TranscribeResult | null> {
    if (!wavBlob || wavBlob.size < 256) return null;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

    try {
      const formData = new FormData();
      formData.append('audio_file', wavBlob, 'speech.wav');
      formData.append('lang', language);

      const res = await fetch('/api/asr', {
        method: 'POST',
        body: formData,
        signal
      });

      if (!res.ok) return null;

      const data = (await res.json()) as {
        ok?: boolean;
        text?: string;
        provider?: string;
        language?: string;
      };

      if (data.ok && data.text && data.text.trim()) {
        return {
          text: data.text.trim(),
          provider: data.provider || 'ghana-asr',
          language: data.language || language
        };
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        console.warn('Cloud /api/asr unavailable, falling back:', err);
      }
    }

    return null;
  }

  /**
   * Extract instantaneous acoustic features from an AnalyserNode frame.
   */
  public extractAcousticFeatures(
    timeData: Float32Array,
    freqData: Uint8Array,
    durationMs: number,
    sampleRate = 48000
  ): AcousticFeatures {
    let sumSquares = 0;
    for (let i = 0; i < timeData.length; i++) {
      sumSquares += timeData[i] * timeData[i];
    }
    const rmsEnergy = Math.sqrt(sumSquares / timeData.length);

    let zeroCrossings = 0;
    for (let i = 1; i < timeData.length; i++) {
      if ((timeData[i] >= 0 && timeData[i - 1] < 0) || (timeData[i] < 0 && timeData[i - 1] >= 0)) {
        zeroCrossings++;
      }
    }
    const zcr = zeroCrossings / timeData.length;

    let num = 0;
    let denom = 0;
    for (let i = 0; i < freqData.length; i++) {
      num += i * freqData[i];
      denom += freqData[i];
    }
    const binHz = sampleRate / 1024;
    const spectralCentroid = denom > 0 ? (num / denom) * binHz : 0;

    return {
      energy: Math.min(1, rmsEnergy * 5),
      spectralCentroid: Math.round(spectralCentroid),
      zeroCrossingRate: Math.round(zcr * 1000) / 1000,
      pitchEstimate:
        spectralCentroid > 0 ? Math.max(90, Math.min(350, Math.round(spectralCentroid * 0.15))) : 120,
      durationMs
    };
  }

  /**
   * Aggregate voiced frames above noise floor across the entire recording.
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
   * Compute acoustic calibration similarity map by tileId.
   */
  private getCalibrationScores(captured: AcousticFeatures): Map<string, number> {
    const scores = new Map<string, number>();
    for (const sample of this.activeProfile.calibratedSamples) {
      const energyDiff = Math.abs(captured.energy - sample.acousticFeatures.energy);
      const centroidDiff =
        Math.abs(captured.spectralCentroid - sample.acousticFeatures.spectralCentroid) / 2000;
      const zcrDiff =
        Math.abs(captured.zeroCrossingRate - sample.acousticFeatures.zeroCrossingRate) * 4;
      const durDiff = Math.abs(captured.durationMs - sample.acousticFeatures.durationMs) / 1500;

      const compositeDistance =
        energyDiff * 0.25 + centroidDiff * 0.35 + zcrDiff * 0.15 + durDiff * 0.25;
      const similarity = Math.max(0.05, Math.min(0.99, 1 - compositeDistance));
      scores.set(sample.phraseId, similarity);
    }
    return scores;
  }

  /**
   * Hybrid Speech Clarifier:
   * 1) Runs real Ghanaian Neural ASR (/api/asr) on the 16 kHz WAV clip
   * 2) Fuzzy-matches the transcript across ALL built-in + custom Voice Bank tiles
   *    (supporting Twi/Akuapem/Fante/Ga/Ewe/Dagbani + English code-switching)
   * 3) Blends personal dysarthria calibration scores and falls back gracefully offline
   * 4) Returns top-3 tap-to-confirm candidates!
   */
  public async repairFromAudioAndFeatures(
    wavBlob: Blob | null,
    capturedFeatures: AcousticFeatures,
    currentLanguage: GhanaianLanguage,
    vocabulary: AACTile[] = INITIAL_AAC_VOCABULARY,
    signal?: AbortSignal
  ): Promise<RepairResult> {
    const tiles = vocabulary.length > 0 ? vocabulary : INITIAL_AAC_VOCABULARY;
    const calibrationMap = this.getCalibrationScores(capturedFeatures);

    // Step 1: Try real Ghanaian Neural ASR
    const asrResult = wavBlob
      ? await this.transcribeAudio(wavBlob, currentLanguage, signal)
      : null;

    if (asrResult && asrResult.text) {
      const transcript = asrResult.text;
      const ranked: RepairCandidate[] = tiles.map(tile => {
        const primaryPhrase = tile.translations[currentLanguage] || tile.translations['twi-asante'];

        let bestTextScore = computePhraseSimilarity(transcript, primaryPhrase);

        // Compare against sibling Akan dialects if speaking Twi/Fante
        if (currentLanguage.startsWith('twi') || currentLanguage === 'fante') {
          const siblingLangs: GhanaianLanguage[] = ['twi-asante', 'twi-akuapem', 'fante'];
          for (const sib of siblingLangs) {
            if (sib !== currentLanguage) {
              bestTextScore = Math.max(
                bestTextScore,
                computePhraseSimilarity(transcript, tile.translations[sib]) * 0.92
              );
            }
          }
        }

        // Compare against phonetic hint if present
        const phoneticHint = tile.phonetics?.[currentLanguage];
        if (phoneticHint) {
          bestTextScore = Math.max(
            bestTextScore,
            computePhraseSimilarity(transcript, phoneticHint) * 0.88
          );
        }

        // Compare against English meaning (Ghanaian English code-switching!)
        bestTextScore = Math.max(
          bestTextScore,
          computePhraseSimilarity(transcript, tile.english) * 0.85
        );

        // Blend gentle personal calibration boost if calibrated for this tile
        const calBoost = (calibrationMap.get(tile.id) || 0) * 0.12;
        const finalScore = Math.min(0.99, Math.round((bestTextScore + calBoost) * 100) / 100);

        return {
          tileId: tile.id,
          text: primaryPhrase,
          english: tile.english,
          icon: tile.icon,
          phonetic: phoneticHint,
          recordedAudioDataUrl: tile.recordedAudioDataUrl,
          score: finalScore
        };
      });

      ranked.sort((a, b) => b.score - a.score);
      const top3 = ranked.slice(0, 3);
      const best = top3[0];

      // If transcript clearly matched an AAC tile (>= 0.38), surface it;
      // otherwise still offer the raw Ghanaian transcript as primary + top 3 tiles as suggestions!
      if (best && best.score >= 0.38) {
        return {
          matchedId: best.tileId,
          matchedText: best.text,
          english: best.english,
          phonetic: best.phonetic,
          recordedAudioDataUrl: best.recordedAudioDataUrl,
          confidence: best.score,
          isCalibratedMatch: (calibrationMap.get(best.tileId) || 0) >= 0.6,
          matchSource: 'ghana-asr',
          rawTranscript: transcript,
          asrProvider: asrResult.provider,
          candidates: top3,
          acousticMetrics: {
            energy: capturedFeatures.energy,
            spectralCentroid: capturedFeatures.spectralCentroid,
            zeroCrossingRate: capturedFeatures.zeroCrossingRate,
            durationMs: capturedFeatures.durationMs
          },
          repairedAudioReady: true
        };
      }

      // Free-form spoken Ghanaian phrase not in the 37 preset cards — speak it back clearly!
      return {
        matchedId: 'freeform-asr',
        matchedText: transcript,
        english: 'Clarified from your Ghanaian speech',
        confidence: 0.78,
        isCalibratedMatch: false,
        matchSource: 'ghana-asr',
        rawTranscript: transcript,
        asrProvider: asrResult.provider,
        candidates: top3,
        acousticMetrics: {
          energy: capturedFeatures.energy,
          spectralCentroid: capturedFeatures.spectralCentroid,
          zeroCrossingRate: capturedFeatures.zeroCrossingRate,
          durationMs: capturedFeatures.durationMs
        },
        repairedAudioReady: true
      };
    }

    // Step 2: Offline / ASR-unavailable fallback using Personal Calibration + Acoustic Heuristics
    return this.repairAcousticFallback(capturedFeatures, currentLanguage, tiles, calibrationMap);
  }

  private repairAcousticFallback(
    capturedFeatures: AcousticFeatures,
    currentLanguage: GhanaianLanguage,
    tiles: AACTile[],
    calibrationMap: Map<string, number>
  ): RepairResult {
    const matchThreshold = Math.max(0.45, 0.7 - this.activeProfile.sensitivity * 0.2);

    const calCandidates: RepairCandidate[] = [];
    calibrationMap.forEach((score, tileId) => {
      const tile = tiles.find(t => t.id === tileId);
      if (tile) {
        calCandidates.push({
          tileId: tile.id,
          text: tile.translations[currentLanguage] || tile.translations['twi-asante'],
          english: tile.english,
          icon: tile.icon,
          phonetic: tile.phonetics?.[currentLanguage],
          recordedAudioDataUrl: tile.recordedAudioDataUrl,
          score: Math.round(score * 100) / 100
        });
      }
    });
    calCandidates.sort((a, b) => b.score - a.score);

    if (calCandidates.length > 0 && calCandidates[0].score >= matchThreshold) {
      const best = calCandidates[0];
      return {
        matchedId: best.tileId,
        matchedText: best.text,
        english: best.english,
        phonetic: best.phonetic,
        recordedAudioDataUrl: best.recordedAudioDataUrl,
        confidence: best.score,
        isCalibratedMatch: true,
        matchSource: 'personal-calibration',
        candidates: calCandidates.slice(0, 3),
        acousticMetrics: {
          energy: capturedFeatures.energy,
          spectralCentroid: capturedFeatures.spectralCentroid,
          zeroCrossingRate: capturedFeatures.zeroCrossingRate,
          durationMs: capturedFeatures.durationMs
        },
        repairedAudioReady: true
      };
    }

    // Acoustic heuristic fallback ranking 3 core phrases
    const heuristicOrder: string[] =
      capturedFeatures.durationMs < 650
        ? capturedFeatures.energy > 0.35
          ? ['greet-yes', 'greet-no', 'food-water']
          : ['greet-no', 'greet-yes', 'food-water']
        : capturedFeatures.energy > 0.58 && capturedFeatures.spectralCentroid > 1600
        ? ['emg-help-now', 'emg-stop', 'food-water']
        : capturedFeatures.durationMs > 1400
        ? ['greet-thank-you', 'greet-morning', 'food-hungry']
        : ['food-water', 'food-hungry', 'greet-thank-you'];

    const top3: RepairCandidate[] = heuristicOrder.map((id, idx) => {
      const tile = tiles.find(t => t.id === id) || tiles[0];
      return {
        tileId: tile.id,
        text: tile.translations[currentLanguage] || tile.translations['twi-asante'],
        english: tile.english,
        icon: tile.icon,
        phonetic: tile.phonetics?.[currentLanguage],
        recordedAudioDataUrl: tile.recordedAudioDataUrl,
        score: idx === 0 ? 0.58 : idx === 1 ? 0.46 : 0.38
      };
    });

    const best = top3[0];
    return {
      matchedId: best.tileId,
      matchedText: best.text,
      english: best.english,
      phonetic: best.phonetic,
      recordedAudioDataUrl: best.recordedAudioDataUrl,
      confidence: best.score,
      isCalibratedMatch: false,
      matchSource: 'acoustic-heuristic',
      candidates: top3,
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
   * Browser Web Speech API fallback for partner speech if cloud /api/asr is offline/unavailable.
   */
  public listenPartnerSpeechFallback(
    onResult: (transcript: string) => void,
    onError: (err: string) => void,
    onEnd?: () => void
  ): () => void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      onError('Offline browser speech recognition is not supported here. Use the text box instead.');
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
