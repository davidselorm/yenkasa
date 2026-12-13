import { GhanaianLanguage, TTSConfig } from '../types';

// Vowel formant frequencies in Hz [F1, F2, F3] modeled from Ghanaian phonology
const GHANAIAN_VOWEL_FORMANTS: Record<string, [number, number, number]> = {
  a: [750, 1300, 2400],
  'ɛ': [580, 1800, 2550],
  e: [400, 2100, 2700],
  i: [300, 2300, 2900],
  'ɔ': [550, 950, 2450],
  o: [420, 850, 2400],
  u: [320, 800, 2300],
  'ã': [790, 1350, 2400],
  'ẽ': [590, 1850, 2550],
  'ĩ': [330, 2200, 2850],
  'õ': [560, 980, 2450],
  'ũ': [350, 840, 2300]
};

type SpeakingListener = (isSpeaking: boolean) => void;

class GhanaianAudioEngine {
  private audioCtx: AudioContext | null = null;
  private isSpeaking = false;
  private voices: SpeechSynthesisVoice[] = [];
  private listeners = new Set<SpeakingListener>();
  private speakGeneration = 0;
  private activeAudioElement: HTMLAudioElement | null = null;
  private activeFormantNodes: AudioNode[] = [];
  private activeFormantTimer: number | null = null;
  private activeFormantResolve: (() => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.loadVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.loadVoices();
      };
    }
  }

  public subscribe(listener: SpeakingListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setSpeaking(speaking: boolean): void {
    if (this.isSpeaking === speaking) return;
    this.isSpeaking = speaking;
    this.listeners.forEach(listener => listener(speaking));
  }

  private loadVoices(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.voices = window.speechSynthesis.getVoices();
    }
  }

  private getAudioContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtxClass();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  /**
   * Phonetic converter so browser speech engines pronounce Ghanaian orthography
   * (Akan/Twi, Fante, Ga, Ewe, Dagbani) more accurately and articulately.
   */
  public getPhoneticMapping(text: string, language: GhanaianLanguage): string {
    let mapped = text;

    // Normalize Ghanaian extended Latin characters & tonal/nasal vowel diacritics
    mapped = mapped
      .replace(/ɛ/g, 'eh')
      .replace(/Ɛ/g, 'Eh')
      .replace(/ɔ/g, 'aw')
      .replace(/Ɔ/g, 'Aw')
      .replace(/ŋ/g, 'ng')
      .replace(/Ŋ/g, 'Ng')
      .replace(/ɣ/g, 'gh')
      .replace(/Ɣ/g, 'Gh')
      .replace(/ʊ/g, 'oo')
      .replace(/[ãàá]/g, 'a')
      .replace(/[ÃÀÁ]/g, 'A')
      .replace(/[ẽèé]/g, 'e')
      .replace(/[ẼÈÉ]/g, 'E')
      .replace(/[ĩìí]/g, 'i')
      .replace(/[ĨÌÍ]/g, 'I')
      .replace(/[õòó]/g, 'o')
      .replace(/[ÕÒÓ]/g, 'O')
      .replace(/[ũùú]/g, 'u')
      .replace(/[ŨÙÚ]/g, 'U');

    if (language.startsWith('twi') || language === 'fante') {
      // Akan consonant palatalizations & digraphs
      mapped = mapped
        .replace(/ky/gi, 'ch')
        .replace(/gy/gi, 'j')
        .replace(/tw/gi, 'chw')
        .replace(/dw/gi, 'jw')
        .replace(/hw/gi, 'fw')
        .replace(/hy/gi, 'sh');
    } else if (language === 'ewe') {
      // Ewe bilabial fricatives and retroflex stops
      mapped = mapped
        .replace(/ɖ/g, 'd')
        .replace(/Ɖ/g, 'D')
        .replace(/ƒ/g, 'f')
        .replace(/Ƒ/g, 'F')
        .replace(/ʋ/g, 'v')
        .replace(/Ʋ/g, 'V');
    }

    return mapped;
  }

  /**
   * Play a recorded Voice Bank clip (data URL) directly with clean cancellation.
   */
  public playAudioUrl(dataUrl: string, volume = 1.0): Promise<void> {
    this.stop();
    const generation = ++this.speakGeneration;

    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !dataUrl) {
        resolve();
        return;
      }

      const audio = new Audio(dataUrl);
      audio.volume = Math.max(0.05, Math.min(1.0, volume));
      this.activeAudioElement = audio;
      this.setSpeaking(true);

      const finish = () => {
        if (this.activeAudioElement === audio) {
          this.activeAudioElement = null;
        }
        if (this.speakGeneration === generation) {
          this.setSpeaking(false);
        }
        resolve();
      };

      audio.onended = finish;
      audio.onerror = finish;
      audio.play().catch(finish);
    });
  }

  /**
   * Subtle auditory tick for switch-access scanning cues without interrupting speech.
   */
  public playScanTick(): void {
    if (typeof window === 'undefined' || this.isSpeaking) return;
    try {
      const ctx = this.getAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.045);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.05, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.055);
    } catch {
      // Ignore Web Audio autoplay restriction until user interacts
    }
  }

  /**
   * Speak clear human voice using browser Web Speech API with Ghanaian phonetics
   * and optional English translation subtitle.
   */
  private speakWithBrowserAPI(
    text: string,
    language: GhanaianLanguage,
    config: TTSConfig,
    generation: number,
    englishMeaning?: string,
    phoneticOverride?: string
  ): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }

      window.speechSynthesis.cancel();

      if (this.voices.length === 0) {
        this.voices = window.speechSynthesis.getVoices();
      }

      const phoneticGhanaian = phoneticOverride || this.getPhoneticMapping(text, language);

      let speechText = phoneticGhanaian;
      if (
        config.speakEnglishSubtitle &&
        englishMeaning &&
        englishMeaning.trim().toLowerCase() !== text.trim().toLowerCase()
      ) {
        speechText = `${phoneticGhanaian}. ${englishMeaning}`;
      }

      const utterance = new SpeechSynthesisUtterance(speechText);
      utterance.rate = Math.max(0.5, Math.min(1.5, config.speed));
      utterance.volume = Math.max(0.05, Math.min(1.0, config.volume));

      // Pitch adjusted cleanly for gender profile
      let targetPitch = config.pitch;
      if (config.voiceGender === 'child') {
        targetPitch = config.pitch * 1.28;
      } else if (config.voiceGender === 'male') {
        targetPitch = config.pitch * 0.9;
      }
      utterance.pitch = Math.max(0.6, Math.min(1.8, targetPitch));

      let selectedVoice: SpeechSynthesisVoice | undefined;

      // 1. Prefer West/South African English voices when installed on OS
      selectedVoice = this.voices.find(
        v =>
          v.lang.includes('GH') ||
          v.lang.includes('NG') ||
          v.lang.includes('ZA') ||
          v.name.toLowerCase().includes('ghana') ||
          v.name.toLowerCase().includes('nigeria')
      );

      // 2. Match requested gender voice if available
      if (!selectedVoice && config.voiceGender) {
        if (config.voiceGender === 'male') {
          selectedVoice = this.voices.find(
            v =>
              v.lang.startsWith('en') &&
              /male|david|george|daniel|james|mark|ryan|alex/i.test(v.name)
          );
        } else {
          // Both 'female' and 'child' work best starting from a higher-register female voice
          selectedVoice = this.voices.find(
            v =>
              v.lang.startsWith('en') &&
              /female|zira|susan|hazel|samantha|victoria|karen|libby|aria/i.test(v.name)
          );
        }
      }

      // 3. Fallback to British or any English voice
      if (!selectedVoice) {
        selectedVoice = this.voices.find(v => v.lang.startsWith('en-GB') || v.lang.startsWith('en'));
      }

      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      utterance.onstart = () => {
        if (this.speakGeneration === generation) {
          this.setSpeaking(true);
        }
      };

      const finish = () => {
        if (this.speakGeneration === generation) {
          this.setSpeaking(false);
        }
        resolve();
      };

      utterance.onend = finish;
      utterance.onerror = (e) => {
        if (e.error !== 'interrupted' && e.error !== 'canceled') {
          console.warn('Speech synthesis error:', e.error);
        }
        finish();
      };

      this.setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    });
  }

  /**
   * Offline Web Audio vowel-formant synthesizer modeled after Ghanaian vocal tract resonances.
   * Works with zero OS voices and zero network connectivity.
   */
  private speakFormantOffline(
    text: string,
    _language: GhanaianLanguage,
    config: TTSConfig,
    generation: number
  ): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined') {
        resolve();
        return;
      }

      try {
        const ctx = this.getAudioContext();
        this.setSpeaking(true);
        this.activeFormantResolve = resolve;

        let baseFreq = 170; // female default
        if (config.voiceGender === 'male') baseFreq = 115;
        if (config.voiceGender === 'child') baseFreq = 250;
        baseFreq *= Math.max(0.6, Math.min(1.6, config.pitch));

        const words = text.split(/\s+/).filter(Boolean);
        const syllableDuration = 0.22 / Math.max(0.5, Math.min(1.5, config.speed));
        let cursorTime = ctx.currentTime + 0.03;

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(Math.max(0.05, Math.min(1.0, config.volume)) * 0.45, cursorTime);
        masterGain.connect(ctx.destination);
        this.activeFormantNodes.push(masterGain);

        for (let w = 0; w < words.length; w++) {
          const cleanWord = words[w].toLowerCase().replace(/[^a-zɛɔãẽĩõũàáèéìíòóùú]/g, '');
          if (!cleanWord) continue;

          const vowels = cleanWord.match(/[aeiouɛɔãẽĩõũàáèéìíòóùú]/g) || ['a'];

          for (let vIdx = 0; vIdx < vowels.length; vIdx++) {
            const rawVowel = vowels[vIdx];
            const lookupKey = rawVowel
              .replace(/[àá]/g, 'a')
              .replace(/[èé]/g, 'e')
              .replace(/[ìí]/g, 'i')
              .replace(/[òó]/g, 'o')
              .replace(/[ùú]/g, 'u');

            const [f1, f2, f3] = GHANAIAN_VOWEL_FORMANTS[lookupKey] || GHANAIAN_VOWEL_FORMANTS.a;

            // Tonal contour: accented high/falling + subtle utterance-final downdrift
            const downdrift = 1 - (w / Math.max(1, words.length)) * 0.12;
            const highToneBoost = /[áéíóú]/.test(rawVowel) ? 1.15 : /[àèìòù]/.test(rawVowel) ? 0.92 : 1.0;
            const syllFreq = baseFreq * downdrift * highToneBoost;

            const osc = ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(syllFreq, cursorTime);
            osc.frequency.linearRampToValueAtTime(syllFreq * 0.94, cursorTime + syllableDuration * 0.9);

            const env = ctx.createGain();
            env.gain.setValueAtTime(0.001, cursorTime);
            env.gain.linearRampToValueAtTime(1.0, cursorTime + 0.025);
            env.gain.setValueAtTime(0.85, cursorTime + syllableDuration * 0.65);
            env.gain.exponentialRampToValueAtTime(0.001, cursorTime + syllableDuration * 0.95);

            // 3 parallel bandpass filters for F1, F2, F3
            const formants: Array<[number, number, number]> = [
              [f1, 6, 0.55],
              [f2, 9, 0.3],
              [f3, 12, 0.15]
            ];

            for (const [freq, q, gainLevel] of formants) {
              const filter = ctx.createBiquadFilter();
              filter.type = 'bandpass';
              filter.frequency.setValueAtTime(freq, cursorTime);
              filter.Q.setValueAtTime(q, cursorTime);

              const fGain = ctx.createGain();
              fGain.gain.setValueAtTime(gainLevel, cursorTime);

              osc.connect(filter);
              filter.connect(fGain);
              fGain.connect(env);
            }

            env.connect(masterGain);
            osc.start(cursorTime);
            osc.stop(cursorTime + syllableDuration);

            this.activeFormantNodes.push(osc, env);
            cursorTime += syllableDuration * 1.05;
          }

          // Inter-word pause
          cursorTime += syllableDuration * 0.35;
        }

        const totalMs = Math.max(120, Math.round((cursorTime - ctx.currentTime) * 1000) + 50);
        this.activeFormantTimer = window.setTimeout(() => {
          this.activeFormantTimer = null;
          this.activeFormantNodes = [];
          this.activeFormantResolve = null;
          if (this.speakGeneration === generation) {
            this.setSpeaking(false);
          }
          resolve();
        }, totalMs);
      } catch (err) {
        console.warn('Offline formant synthesis failed:', err);
        if (this.speakGeneration === generation) {
          this.setSpeaking(false);
        }
        resolve();
      }
    });
  }

  /**
   * Master speak method: uses selected synthesis engine, with automatic offline fallback
   * and safe cancellation across repeated utterances.
   */
  public async speak(
    text: string,
    language: GhanaianLanguage,
    config: TTSConfig,
    englishMeaning?: string,
    phoneticOverride?: string
  ): Promise<void> {
    if (!text || text.trim().length === 0) return;

    this.stop();
    const generation = ++this.speakGeneration;

    const runSinglePass = async () => {
      const canUseBrowserSpeech =
        typeof window !== 'undefined' && 'speechSynthesis' in window;

      if (config.engineMode === 'offline-formant' || !canUseBrowserSpeech) {
        await this.speakFormantOffline(text, language, config, generation);
      } else {
        await this.speakWithBrowserAPI(
          text,
          language,
          config,
          generation,
          englishMeaning,
          phoneticOverride
        );
      }
    };

    await runSinglePass();

    if (config.repeatPhrase && this.speakGeneration === generation) {
      await new Promise(r => setTimeout(r, 450));
      if (this.speakGeneration === generation) {
        await runSinglePass();
      }
    }
  }

  public stop(): void {
    this.speakGeneration++;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (this.activeAudioElement) {
      this.activeAudioElement.pause();
      this.activeAudioElement.currentTime = 0;
      this.activeAudioElement = null;
    }

    if (this.activeFormantTimer !== null) {
      clearTimeout(this.activeFormantTimer);
      this.activeFormantTimer = null;
    }

    for (const node of this.activeFormantNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Already stopped/disconnected
      }
    }
    this.activeFormantNodes = [];

    if (this.activeFormantResolve) {
      const res = this.activeFormantResolve;
      this.activeFormantResolve = null;
      res();
    }

    this.setSpeaking(false);
  }

  public getSpeakingState(): boolean {
    return this.isSpeaking;
  }
}

export const audioEngine = new GhanaianAudioEngine();
