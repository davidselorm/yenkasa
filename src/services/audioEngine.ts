import { AudioEngineState, GhanaianLanguage, NativeVoiceId, TTSConfig } from '../types';
import { INITIAL_AAC_VOCABULARY } from '../data/aacVocabulary';
import { neuralAudioCache } from './audioCache';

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

export interface NativeVoiceOption {
  id: NativeVoiceId;
  label: string;
  dialectNote: string;
  gender: 'female' | 'male' | 'auto';
  languages: GhanaianLanguage[];
}

export const NATIVE_VOICE_OPTIONS: NativeVoiceOption[] = [
  {
    id: 'auto',
    label: 'Auto (Best Native Voice)',
    dialectNote: 'Automatically picks native speaker for active dialect',
    gender: 'auto',
    languages: ['twi-asante', 'twi-akuapem', 'fante', 'ga', 'ewe', 'dagbani']
  },
  {
    id: 'abena_twi_lite',
    label: 'Abena Fast (Twi · Female)',
    dialectNote: 'Fast native Ghanaian Twi female voice',
    gender: 'female',
    languages: ['twi-asante', 'twi-akuapem', 'ga', 'dagbani']
  },
  {
    id: 'abena_twi_medium',
    label: 'Abena Studio 24kHz (Twi · Female)',
    dialectNote: 'Natural 24kHz Akan Twi studio voice',
    gender: 'female',
    languages: ['twi-asante', 'twi-akuapem', 'ga', 'dagbani']
  },
  {
    id: 'ama_twi_medium',
    label: 'Ama Studio 24kHz (Twi · Female)',
    dialectNote: 'Warm expressive Twi female voice',
    gender: 'female',
    languages: ['twi-asante', 'twi-akuapem']
  },
  {
    id: 'yaa_twi_medium',
    label: 'Yaa Studio 24kHz (Twi · Bright)',
    dialectNote: 'Brighter young Ghanaian female register',
    gender: 'female',
    languages: ['twi-asante', 'twi-akuapem']
  },
  {
    id: 'kofi_twi_medium',
    label: 'Kofi Studio 24kHz (Twi · Male)',
    dialectNote: 'Natural Ghanaian Twi male voice',
    gender: 'male',
    languages: ['twi-asante', 'twi-akuapem', 'ga', 'dagbani']
  },
  {
    id: 'maame_fante_medium',
    label: 'Maame Studio 24kHz (Fante · Female)',
    dialectNote: 'Dedicated coastal Mfantse native voice',
    gender: 'female',
    languages: ['fante']
  },
  {
    id: 'maame_fante_high',
    label: 'Maame Ultra HD (Fante · Female)',
    dialectNote: 'Highest fidelity Fante studio voice',
    gender: 'female',
    languages: ['fante']
  },
  {
    id: 'mawuli_ewe',
    label: 'Mawuli Native (Ewe · Male)',
    dialectNote: 'Dedicated Volta Èʋegbe native voice',
    gender: 'male',
    languages: ['ewe']
  }
];

export interface ServerTTSStatus {
  ok: boolean;
  khayaConfigured: boolean;
  abenaAvailable: boolean;
}

export interface PackDownloadProgress {
  completed: number;
  total: number;
  currentPhrase: string;
}

type SpeakingListener = (isSpeaking: boolean) => void;
type StateListener = (state: AudioEngineState) => void;

export function sanitizeSpokenText(rawText: string): string {
  return rawText
    .normalize('NFC')
    .replace(/\s*\/\s*[^,!?.]+/g, '')
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

class GhanaianAudioEngine {
  private audioCtx: AudioContext | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private speakingListeners = new Set<SpeakingListener>();
  private stateListeners = new Set<StateListener>();
  private state: AudioEngineState = {
    isSpeaking: false,
    isSynthesizing: false,
    activeProvider: null,
    activeVoice: null
  };

  private speakGeneration = 0;
  private activeFetchController: AbortController | null = null;
  private activeAudioElement: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private activeFormantNodes: AudioNode[] = [];
  private activeFormantTimer: number | null = null;
  private activeFormantResolve: (() => void) | null = null;

  private prewarmAbortController: AbortController | null = null;
  private packAbortController: AbortController | null = null;
  private cachedServerStatus: ServerTTSStatus | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.loadVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.loadVoices();
      };
    }
  }

  public subscribe(listener: SpeakingListener): () => void {
    this.speakingListeners.add(listener);
    return () => {
      this.speakingListeners.delete(listener);
    };
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public getState(): AudioEngineState {
    return { ...this.state };
  }

  private updateState(patch: Partial<AudioEngineState>): void {
    const prevSpeaking = this.state.isSpeaking;
    this.state = { ...this.state, ...patch };
    const snapshot = { ...this.state };

    if (prevSpeaking !== this.state.isSpeaking) {
      this.speakingListeners.forEach(fn => fn(this.state.isSpeaking));
    }
    this.stateListeners.forEach(fn => fn(snapshot));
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

  public async getServerStatus(): Promise<ServerTTSStatus> {
    if (this.cachedServerStatus) return this.cachedServerStatus;
    try {
      const res = await fetch('/api/tts?mode=status', { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const data = (await res.json()) as ServerTTSStatus;
        this.cachedServerStatus = data;
        return data;
      }
    } catch {
      // Local vite dev without Vercel Functions
    }
    return { ok: false, khayaConfigured: false, abenaAvailable: true };
  }

  /**
   * Phonetic converter for browser SpeechSynthesis fallback when offline without cache.
   */
  public getPhoneticMapping(text: string, language: GhanaianLanguage): string {
    let mapped = text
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
      mapped = mapped
        .replace(/ky/gi, 'ch')
        .replace(/gy/gi, 'j')
        .replace(/tw/gi, 'chw')
        .replace(/dw/gi, 'jw')
        .replace(/hw/gi, 'fw')
        .replace(/hy/gi, 'sh');
    } else if (language === 'ewe') {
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
   * Play a Blob or Data URL cleanly with playbackRate support and cancellation.
   */
  private playBlob(
    blob: Blob,
    volume: number,
    speed: number,
    generation: number,
    provider: string,
    voice: string
  ): Promise<void> {
    return new Promise(resolve => {
      if (typeof window === 'undefined' || this.speakGeneration !== generation) {
        resolve();
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      const audio = new Audio(objectUrl);
      audio.volume = Math.max(0.05, Math.min(1.0, volume));
      audio.playbackRate = Math.max(0.65, Math.min(1.45, speed || 1.0));
      if ('preservesPitch' in audio) {
        (audio as HTMLAudioElement & { preservesPitch: boolean }).preservesPitch = true;
      }

      this.activeAudioElement = audio;
      this.activeObjectUrl = objectUrl;
      this.updateState({
        isSynthesizing: false,
        isSpeaking: true,
        activeProvider: provider,
        activeVoice: voice
      });

      const finish = () => {
        if (this.activeAudioElement === audio) {
          this.activeAudioElement = null;
        }
        if (this.activeObjectUrl === objectUrl) {
          URL.revokeObjectURL(objectUrl);
          this.activeObjectUrl = null;
        }
        if (this.speakGeneration === generation) {
          this.updateState({ isSpeaking: false, isSynthesizing: false });
        }
        resolve();
      };

      audio.onended = finish;
      audio.onerror = finish;
      audio.play().catch(finish);
    });
  }

  /**
   * Play a recorded Voice Bank clip (data URL) directly.
   */
  public playAudioUrl(dataUrl: string, volume = 1.0): Promise<void> {
    this.stop();
    const generation = ++this.speakGeneration;

    return new Promise(resolve => {
      if (typeof window === 'undefined' || !dataUrl) {
        resolve();
        return;
      }

      const audio = new Audio(dataUrl);
      audio.volume = Math.max(0.05, Math.min(1.0, volume));
      this.activeAudioElement = audio;
      this.updateState({
        isSpeaking: true,
        isSynthesizing: false,
        activeProvider: 'voice-bank',
        activeVoice: 'Recorded Voice'
      });

      const finish = () => {
        if (this.activeAudioElement === audio) {
          this.activeAudioElement = null;
        }
        if (this.speakGeneration === generation) {
          this.updateState({ isSpeaking: false });
        }
        resolve();
      };

      audio.onended = finish;
      audio.onerror = finish;
      audio.play().catch(finish);
    });
  }

  /**
   * Fetch native Ghanaian neural audio via /api/tts (with IndexedDB permanent caching).
   */
  private async fetchOrGetCachedNeuralAudio(
    text: string,
    lang: GhanaianLanguage | 'en-gh',
    config: TTSConfig,
    signal?: AbortSignal
  ): Promise<{ blob: Blob; provider: string; voice: string } | null> {
    const cleanText = sanitizeSpokenText(text);
    if (!cleanText) return null;

    const effectiveVoice = lang === 'en-gh' ? 'auto' : config.nativeVoice || 'auto';
    const quality = config.voiceQuality || 'fast';
    const gender = config.voiceGender || 'female';

    const cacheKey = neuralAudioCache.makeKey(lang, effectiveVoice, quality, gender, cleanText);

    // 1. Instant IndexedDB cache hit (<15ms, 100% offline!)
    const cached = await neuralAudioCache.get(cacheKey);
    if (cached) {
      return { blob: cached.blob, provider: cached.provider, voice: cached.voice };
    }

    // 2. Request native Ghanaian neural synthesis via Vercel Serverless Function (/api/tts)
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }

    try {
      const params = new URLSearchParams({
        text: cleanText,
        lang,
        gender,
        voice: effectiveVoice,
        quality,
        speed: '1.0'
      });

      const endpoint =
        cleanText.length > 220
          ? fetch('/api/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: cleanText,
                lang,
                gender,
                voice: effectiveVoice,
                quality,
                speed: 1.0
              }),
              signal
            })
          : fetch(`/api/tts?${params.toString()}`, { method: 'GET', signal });

      const res = await endpoint;

      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.startsWith('audio/')) {
          const blob = await res.blob();
          if (blob.size > 256) {
            const provider = res.headers.get('x-tts-provider') || 'ghana-neural';
            const voice = res.headers.get('x-tts-voice') || effectiveVoice;
            void neuralAudioCache.set(cacheKey, blob, provider, voice);
            return { blob, provider, voice };
          }
        }
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return null;
      }
      console.warn('Neural /api/tts unavailable, falling back:', err);
    }

    return null;
  }

  /**
   * Subtle auditory tick for switch-access scanning cues without interrupting speech.
   */
  public playScanTick(): void {
    if (typeof window === 'undefined' || this.state.isSpeaking || this.state.isSynthesizing) return;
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
      // Ignore autoplay lock before user interaction
    }
  }

  /**
   * Browser Web Speech API fallback (instant when offline without cached neural clips).
   */
  private speakWithBrowserAPI(
    text: string,
    language: GhanaianLanguage,
    config: TTSConfig,
    generation: number,
    englishMeaning?: string,
    phoneticOverride?: string
  ): Promise<void> {
    return new Promise(resolve => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }

      window.speechSynthesis.cancel();

      if (this.voices.length === 0) {
        this.voices = window.speechSynthesis.getVoices();
      }

      const cleanText = sanitizeSpokenText(text);
      const phoneticGhanaian = phoneticOverride || this.getPhoneticMapping(cleanText, language);

      let speechText = phoneticGhanaian;
      if (
        config.speakEnglishSubtitle &&
        englishMeaning &&
        englishMeaning.trim().toLowerCase() !== cleanText.toLowerCase()
      ) {
        speechText = `${phoneticGhanaian}. ${englishMeaning}`;
      }

      const utterance = new SpeechSynthesisUtterance(speechText);
      utterance.rate = Math.max(0.5, Math.min(1.5, config.speed));
      utterance.volume = Math.max(0.05, Math.min(1.0, config.volume));

      let targetPitch = config.pitch;
      if (config.voiceGender === 'child') targetPitch = config.pitch * 1.28;
      else if (config.voiceGender === 'male') targetPitch = config.pitch * 0.9;
      utterance.pitch = Math.max(0.6, Math.min(1.8, targetPitch));

      let selectedVoice = this.voices.find(
        v =>
          v.lang.includes('GH') ||
          v.lang.includes('NG') ||
          v.lang.includes('ZA') ||
          v.name.toLowerCase().includes('ghana') ||
          v.name.toLowerCase().includes('nigeria')
      );

      if (!selectedVoice && config.voiceGender) {
        if (config.voiceGender === 'male') {
          selectedVoice = this.voices.find(
            v =>
              v.lang.startsWith('en') &&
              /male|david|george|daniel|james|mark|ryan|alex/i.test(v.name)
          );
        } else {
          selectedVoice = this.voices.find(
            v =>
              v.lang.startsWith('en') &&
              /female|zira|susan|hazel|samantha|victoria|karen|libby|aria/i.test(v.name)
          );
        }
      }

      if (!selectedVoice) {
        selectedVoice = this.voices.find(v => v.lang.startsWith('en-GB') || v.lang.startsWith('en'));
      }

      if (selectedVoice) utterance.voice = selectedVoice;

      utterance.onstart = () => {
        if (this.speakGeneration === generation) {
          this.updateState({
            isSpeaking: true,
            isSynthesizing: false,
            activeProvider: 'browser-speech',
            activeVoice: selectedVoice?.name || 'Browser Voice'
          });
        }
      };

      const finish = () => {
        if (this.speakGeneration === generation) {
          this.updateState({ isSpeaking: false, isSynthesizing: false });
        }
        resolve();
      };

      utterance.onend = finish;
      utterance.onerror = finish;

      this.updateState({
        isSpeaking: true,
        isSynthesizing: false,
        activeProvider: 'browser-speech',
        activeVoice: selectedVoice?.name || 'Browser Voice'
      });
      window.speechSynthesis.speak(utterance);
    });
  }

  /**
   * Pure offline Web Audio vowel-formant synthesizer (works with zero OS voices & zero network).
   */
  private speakFormantOffline(
    text: string,
    _language: GhanaianLanguage,
    config: TTSConfig,
    generation: number
  ): Promise<void> {
    return new Promise(resolve => {
      if (typeof window === 'undefined') {
        resolve();
        return;
      }

      try {
        const ctx = this.getAudioContext();
        this.updateState({
          isSpeaking: true,
          isSynthesizing: false,
          activeProvider: 'offline-formant',
          activeVoice: 'Ghanaian Formant Synth'
        });
        this.activeFormantResolve = resolve;

        let baseFreq = 170;
        if (config.voiceGender === 'male') baseFreq = 115;
        if (config.voiceGender === 'child') baseFreq = 250;
        baseFreq *= Math.max(0.6, Math.min(1.6, config.pitch));

        const words = sanitizeSpokenText(text).split(/\s+/).filter(Boolean);
        const syllableDuration = 0.22 / Math.max(0.5, Math.min(1.5, config.speed));
        let cursorTime = ctx.currentTime + 0.03;

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(
          Math.max(0.05, Math.min(1.0, config.volume)) * 0.45,
          cursorTime
        );
        masterGain.connect(ctx.destination);
        this.activeFormantNodes.push(masterGain);

        for (let w = 0; w < words.length; w++) {
          const cleanWord = words[w].toLowerCase().replace(/[^a-zɛɔãẽĩõũàáèéìíòóùú]/g, '');
          if (!cleanWord) continue;

          const vowels = cleanWord.match(/[aeiouɛɔãẽĩõũàáèéìíòóùú]/g) || ['a'];
          for (const rawVowel of vowels) {
            const lookupKey = rawVowel
              .replace(/[àá]/g, 'a')
              .replace(/[èé]/g, 'e')
              .replace(/[ìí]/g, 'i')
              .replace(/[òó]/g, 'o')
              .replace(/[ùú]/g, 'u');

            const [f1, f2, f3] = GHANAIAN_VOWEL_FORMANTS[lookupKey] || GHANAIAN_VOWEL_FORMANTS.a;
            const downdrift = 1 - (w / Math.max(1, words.length)) * 0.12;
            const toneBoost = /[áéíóú]/.test(rawVowel) ? 1.15 : /[àèìòù]/.test(rawVowel) ? 0.92 : 1.0;
            const syllFreq = baseFreq * downdrift * toneBoost;

            const osc = ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(syllFreq, cursorTime);
            osc.frequency.linearRampToValueAtTime(syllFreq * 0.94, cursorTime + syllableDuration * 0.9);

            const env = ctx.createGain();
            env.gain.setValueAtTime(0.001, cursorTime);
            env.gain.linearRampToValueAtTime(1.0, cursorTime + 0.025);
            env.gain.setValueAtTime(0.85, cursorTime + syllableDuration * 0.65);
            env.gain.exponentialRampToValueAtTime(0.001, cursorTime + syllableDuration * 0.95);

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
          cursorTime += syllableDuration * 0.35;
        }

        const totalMs = Math.max(120, Math.round((cursorTime - ctx.currentTime) * 1000) + 50);
        this.activeFormantTimer = window.setTimeout(() => {
          this.activeFormantTimer = null;
          this.activeFormantNodes = [];
          this.activeFormantResolve = null;
          if (this.speakGeneration === generation) {
            this.updateState({ isSpeaking: false, isSynthesizing: false });
          }
          resolve();
        }, totalMs);
      } catch {
        if (this.speakGeneration === generation) {
          this.updateState({ isSpeaking: false, isSynthesizing: false });
        }
        resolve();
      }
    });
  }

  /**
   * Master speak method: defaults to Native Ghanaian Neural TTS (with IndexedDB offline cache),
   * gracefully falling back to browser/formant speech only when completely offline & uncached.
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
      if (config.engineMode === 'offline-formant') {
        await this.speakFormantOffline(text, language, config, generation);
        return;
      }

      if (config.engineMode === 'ghana-neural') {
        const controller = new AbortController();
        this.activeFetchController = controller;
        this.updateState({ isSynthesizing: true });

        const nativeResult = await this.fetchOrGetCachedNeuralAudio(
          text,
          language,
          config,
          controller.signal
        );

        if (this.speakGeneration !== generation) return;

        if (nativeResult) {
          await this.playBlob(
            nativeResult.blob,
            config.volume,
            config.speed,
            generation,
            nativeResult.provider,
            nativeResult.voice
          );

          // If user explicitly enabled English translation subtitle, speak it in Ghanaian-accented English!
          if (
            this.speakGeneration === generation &&
            config.speakEnglishSubtitle &&
            englishMeaning &&
            englishMeaning.trim().toLowerCase() !== sanitizeSpokenText(text).toLowerCase()
          ) {
            const engResult = await this.fetchOrGetCachedNeuralAudio(
              englishMeaning,
              'en-gh',
              config,
              controller.signal
            );
            if (this.speakGeneration === generation && engResult) {
              await this.playBlob(
                engResult.blob,
                config.volume,
                config.speed,
                generation,
                engResult.provider,
                engResult.voice
              );
            }
          }
          return;
        }

        // Offline & uncached fallback so the user is never left mute
        this.updateState({ isSynthesizing: false });
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        await this.speakWithBrowserAPI(
          text,
          language,
          config,
          generation,
          englishMeaning,
          phoneticOverride
        );
      } else {
        await this.speakFormantOffline(text, language, config, generation);
      }
    };

    await runSinglePass();

    if (config.repeatPhrase && this.speakGeneration === generation) {
      await new Promise(r => setTimeout(r, 420));
      if (this.speakGeneration === generation) {
        await runSinglePass();
      }
    }
  }

  /**
   * Quietly pre-warm critical Emergency SOS + top greetings into IndexedDB so they play in <15ms.
   */
  public prewarmCriticalPhrases(language: GhanaianLanguage, config: TTSConfig): void {
    if (config.engineMode !== 'ghana-neural') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    if (this.prewarmAbortController) {
      this.prewarmAbortController.abort();
    }
    const controller = new AbortController();
    this.prewarmAbortController = controller;

    const priorityIds = ['emg-help-now', 'emg-fall', 'emg-choke', 'emg-stop', 'greet-morning', 'greet-thank-you'];
    const phrases = priorityIds
      .map(id => INITIAL_AAC_VOCABULARY.find(t => t.id === id))
      .filter(Boolean)
      .map(tile => tile!.translations[language] || tile!.translations['twi-asante']);

    void (async () => {
      for (const phrase of phrases) {
        if (controller.signal.aborted) return;
        const clean = sanitizeSpokenText(phrase);
        const key = neuralAudioCache.makeKey(
          language,
          config.nativeVoice || 'auto',
          config.voiceQuality || 'fast',
          config.voiceGender || 'female',
          clean
        );
        if (await neuralAudioCache.has(key)) continue;
        await this.fetchOrGetCachedNeuralAudio(phrase, language, config, controller.signal);
      }
    })();
  }

  /**
   * Download and cache all 37 built-in AAC tiles for the active dialect into IndexedDB for 0ms offline use.
   */
  public async downloadLanguagePack(
    language: GhanaianLanguage,
    config: TTSConfig,
    onProgress: (progress: PackDownloadProgress) => void
  ): Promise<{ completed: number; total: number; cancelled: boolean }> {
    this.cancelLanguagePackDownload();
    const controller = new AbortController();
    this.packAbortController = controller;

    const tiles = INITIAL_AAC_VOCABULARY;
    let completed = 0;

    for (const tile of tiles) {
      if (controller.signal.aborted) {
        return { completed, total: tiles.length, cancelled: true };
      }

      const phrase = tile.translations[language] || tile.translations['twi-asante'];
      onProgress({ completed, total: tiles.length, currentPhrase: phrase });

      await this.fetchOrGetCachedNeuralAudio(phrase, language, config, controller.signal);
      completed++;
      onProgress({ completed, total: tiles.length, currentPhrase: phrase });
    }

    this.packAbortController = null;
    return { completed, total: tiles.length, cancelled: false };
  }

  public cancelLanguagePackDownload(): void {
    if (this.packAbortController) {
      this.packAbortController.abort();
      this.packAbortController = null;
    }
  }

  public stop(): void {
    this.speakGeneration++;

    if (this.activeFetchController) {
      this.activeFetchController.abort();
      this.activeFetchController = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (this.activeAudioElement) {
      this.activeAudioElement.pause();
      this.activeAudioElement.currentTime = 0;
      this.activeAudioElement = null;
    }

    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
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
        // Already stopped
      }
    }
    this.activeFormantNodes = [];

    if (this.activeFormantResolve) {
      const res = this.activeFormantResolve;
      this.activeFormantResolve = null;
      res();
    }

    this.updateState({ isSpeaking: false, isSynthesizing: false });
  }

  public getSpeakingState(): boolean {
    return this.state.isSpeaking;
  }
}

export const audioEngine = new GhanaianAudioEngine();
