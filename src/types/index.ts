export type WorkspaceView = 'board' | 'clarify' | 'speak' | 'bridge' | 'voices';

export type GhanaianLanguage =
  | 'twi-asante'
  | 'twi-akuapem'
  | 'fante'
  | 'ga'
  | 'ewe'
  | 'dagbani';

export interface LanguageInfo {
  id: GhanaianLanguage;
  name: string;
  localName: string;
  dialect: string;
  region: string;
  sampleGreeting: string;
  spokenSample: string;
  sampleGreetingEnglish: string;
}

export type AACCategory =
  | 'all'
  | 'greetings'
  | 'food'
  | 'health'
  | 'needs'
  | 'transit'
  | 'market'
  | 'family'
  | 'emergency';

export interface CategoryInfo {
  id: AACCategory;
  name: Record<GhanaianLanguage, string>;
  englishName: string;
  icon: string;
  color: string;
}

export type FitzgeraldKeyColor =
  | 'yellow'  // People / Pronouns
  | 'green'   // Actions / Verbs
  | 'blue'    // Adjectives / Feelings / Needs
  | 'orange'  // Nouns / Things / Places
  | 'pink'    // Social / Greetings
  | 'red';    // Emergency / Critical

export interface AACTile {
  id: string;
  icon: string;
  category: AACCategory;
  colorKey: FitzgeraldKeyColor;
  translations: Record<GhanaianLanguage, string>;
  english: string;
  phonetics?: Partial<Record<GhanaianLanguage, string>>;
  quickCode?: string;
  isCustom?: boolean;
  recordedAudioDataUrl?: string;
}

export interface AcousticFeatures {
  energy: number;
  spectralCentroid: number;
  zeroCrossingRate: number;
  pitchEstimate: number;
  durationMs: number;
}

export interface DysarthricSample {
  phraseId: string;
  targetPhrase: string;
  timestamp: number;
  acousticFeatures: AcousticFeatures;
}

export interface DysarthriaProfile {
  id: string;
  userName: string;
  conditionType: 'dysarthria' | 'stroke' | 'als' | 'cerebral-palsy' | 'stuttering' | 'general';
  sensitivity: number; // 0.1 to 1.0
  calibratedSamples: DysarthricSample[];
  updatedAt: string;
}

export type NativeVoiceId =
  | 'auto'
  | 'abena_twi_lite'
  | 'abena_twi_medium'
  | 'abena_twi_high'
  | 'ama_twi_medium'
  | 'yaa_twi_medium'
  | 'kofi_twi_medium'
  | 'kofi_twi_high'
  | 'maame_fante_medium'
  | 'maame_fante_high'
  | 'mawuli_ewe';

export interface TTSConfig {
  speed: number;       // 0.6 - 1.4
  pitch: number;       // 0.7 - 1.5
  volume: number;      // 0 - 1
  voiceGender: 'female' | 'male' | 'child';
  nativeVoice: NativeVoiceId;
  voiceQuality: 'fast' | 'studio';
  engineMode: 'ghana-neural' | 'browser-speech' | 'offline-formant';
  repeatPhrase: boolean;
  speakEnglishSubtitle?: boolean;
}

export interface AudioEngineState {
  isSpeaking: boolean;
  isSynthesizing: boolean;
  activeProvider: string | null;
  activeVoice: string | null;
}

export interface AccessibilitySettings {
  switchScanningEnabled: boolean;
  scanSpeedMs: number;
  dwellClickEnabled: boolean;
  dwellTimeMs: number;
  theme: 'light' | 'dark' | 'high-contrast-yellow';
  largeText: boolean;
  hapticFeedback: boolean;
  auditoryPrompt: boolean;
}

export interface DialogueMessage {
  id: string;
  sender: 'impaired-user' | 'partner';
  senderName: string;
  textGhanaian: string;
  textEnglish: string;
  language: GhanaianLanguage;
  timestamp: string;
  audioGenerated?: boolean;
}

export interface CustomVoiceBankCard {
  id: string;
  icon: string;
  category: AACCategory;
  translations: Record<GhanaianLanguage, string>;
  english: string;
  recordedAudioDataUrl?: string;
  createdAt: string;
}
