import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Header } from './components/Header';
import { AACBoard } from './components/AACBoard';
import { SpeechClarifierModal } from './components/SpeechClarifierModal';
import { TTSStudioModal } from './components/TTSStudioModal';
import { TwoWayBridgeModal } from './components/TwoWayBridgeModal';
import { VoiceBankingModal } from './components/VoiceBankingModal';
import { AccessibilitySettingsModal } from './components/AccessibilitySettings';
import {
  AACCategory,
  AACTile,
  AccessibilitySettings,
  GhanaianLanguage,
  TTSConfig
} from './types';
import { INITIAL_AAC_VOCABULARY } from './data/aacVocabulary';
import { SUPPORTED_LANGUAGES } from './data/languages';
import { voiceBankingService } from './services/voiceBanking';
import { audioEngine } from './services/audioEngine';
import {
  AlertTriangle,
  AlertCircle,
  Activity,
  Compass,
  Volume2,
  Code2,
  ShieldCheck
} from 'lucide-react';

const PREFERENCES_STORAGE_KEY = 'yenkasa_preferences_v1';

const DEFAULT_TTS_CONFIG: TTSConfig = {
  speed: 1.0,
  pitch: 1.0,
  volume: 1.0,
  voiceGender: 'female',
  engineMode: 'browser-speech',
  repeatPhrase: false,
  speakEnglishSubtitle: true
};

const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  switchScanningEnabled: false,
  scanSpeedMs: 1800,
  dwellClickEnabled: false,
  dwellTimeMs: 1200,
  theme: 'light',
  largeText: false,
  hapticFeedback: true,
  auditoryPrompt: true
};

interface StoredPreferences {
  currentLanguage: GhanaianLanguage;
  ttsConfig: TTSConfig;
  accessibility: AccessibilitySettings;
}

const VALID_LANGUAGES = new Set<GhanaianLanguage>(SUPPORTED_LANGUAGES.map(l => l.id));

function loadStoredPreferences(): StoredPreferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const lang: GhanaianLanguage = VALID_LANGUAGES.has(parsed?.currentLanguage)
        ? parsed.currentLanguage
        : 'twi-asante';

      const rawMode = parsed?.ttsConfig?.engineMode;
      const engineMode: TTSConfig['engineMode'] =
        rawMode === 'offline-formant' ? 'offline-formant' : 'browser-speech';

      const rawTheme = parsed?.accessibility?.theme;
      const theme: AccessibilitySettings['theme'] =
        rawTheme === 'dark' || rawTheme === 'high-contrast-yellow' ? rawTheme : 'light';

      return {
        currentLanguage: lang,
        ttsConfig: {
          ...DEFAULT_TTS_CONFIG,
          ...(parsed?.ttsConfig || {}),
          engineMode
        },
        accessibility: {
          ...DEFAULT_ACCESSIBILITY,
          ...(parsed?.accessibility || {}),
          theme
        }
      };
    }
  } catch {
    // Ignore storage read errors and fall back to defaults
  }

  return {
    currentLanguage: 'twi-asante',
    ttsConfig: DEFAULT_TTS_CONFIG,
    accessibility: DEFAULT_ACCESSIBILITY
  };
}

const EMERGENCY_SOS_IDS = ['emg-help-now', 'emg-fall', 'emg-choke'] as const;
const EMERGENCY_SOS_TILES = EMERGENCY_SOS_IDS.map(
  id => INITIAL_AAC_VOCABULARY.find(t => t.id === id)!
);

export const App: React.FC = () => {
  const [initialPrefs] = useState<StoredPreferences>(() => loadStoredPreferences());

  // Primary application state (persisted)
  const [currentLanguage, setCurrentLanguage] = useState<GhanaianLanguage>(initialPrefs.currentLanguage);
  const [ttsConfig, setTtsConfig] = useState<TTSConfig>(initialPrefs.ttsConfig);
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(initialPrefs.accessibility);

  // AAC board & audio state
  const [customTiles, setCustomTiles] = useState<AACTile[]>(() => voiceBankingService.getAsAACTiles());
  const [selectedCategory, setSelectedCategory] = useState<AACCategory>('all');
  const [sentenceTiles, setSentenceTiles] = useState<AACTile[]>([]);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(() => audioEngine.getSpeakingState());

  // Modals state
  const [isSpeechRepairOpen, setIsSpeechRepairOpen] = useState(false);
  const [isTTSStudioOpen, setIsTTSStudioOpen] = useState(false);
  const [isTwoWayBridgeOpen, setIsTwoWayBridgeOpen] = useState(false);
  const [isVoiceBankingOpen, setIsVoiceBankingOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Switch scanning index (tracks filteredTiles directly)
  const [activeScanIndex, setActiveScanIndex] = useState(0);

  const anyModalOpen =
    isSpeechRepairOpen ||
    isTTSStudioOpen ||
    isTwoWayBridgeOpen ||
    isVoiceBankingOpen ||
    isSettingsOpen;

  // Combined vocabulary (Custom Banked + Preset)
  const allTiles = useMemo<AACTile[]>(
    () => [...customTiles, ...INITIAL_AAC_VOCABULARY],
    [customTiles]
  );

  // Filtered tiles currently visible on the AAC grid
  const filteredTiles = useMemo<AACTile[]>(() => {
    if (selectedCategory === 'all') return allTiles;
    return allTiles.filter(tile => tile.category === selectedCategory);
  }, [allTiles, selectedCategory]);

  // Persist user preferences cleanly
  useEffect(() => {
    try {
      const payload: StoredPreferences = {
        currentLanguage,
        ttsConfig,
        accessibility
      };
      localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors (e.g. private browsing restrictions)
    }
  }, [currentLanguage, ttsConfig, accessibility]);

  // Subscribe to live speaking state from audioEngine
  useEffect(() => {
    return audioEngine.subscribe(setIsSpeaking);
  }, []);

  // Refresh custom cards when modified
  const handleCustomCardsChanged = useCallback(() => {
    setCustomTiles(voiceBankingService.getAsAACTiles());
  }, []);

  // Unified tile activation: adds to sentence bar, plays authentic voice clip or Ghanaian TTS, haptics
  const handleActivateTile = useCallback(
    (tile: AACTile) => {
      setSentenceTiles(prev => [...prev, tile]);

      if (tile.recordedAudioDataUrl) {
        void audioEngine.playAudioUrl(tile.recordedAudioDataUrl, ttsConfig.volume);
      } else {
        const textToSpeak = tile.translations[currentLanguage] || tile.translations['twi-asante'];
        void audioEngine.speak(
          textToSpeak,
          currentLanguage,
          ttsConfig,
          tile.english,
          tile.phonetics?.[currentLanguage]
        );
      }

      if (accessibility.hapticFeedback && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(40);
      }
    },
    [accessibility.hapticFeedback, currentLanguage, ttsConfig]
  );

  const handleBackspaceSentence = useCallback(() => {
    setSentenceTiles(prev => prev.slice(0, -1));
  }, []);

  const handleClearSentence = useCallback(() => {
    setSentenceTiles([]);
    audioEngine.stop();
  }, []);

  // Sync theme with document element
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'theme-high-contrast');

    if (accessibility.theme === 'dark') {
      root.classList.add('dark');
    } else if (accessibility.theme === 'high-contrast-yellow') {
      root.classList.add('theme-high-contrast');
    }
  }, [accessibility.theme]);

  // Reset scan index whenever visible tile list changes
  useEffect(() => {
    setActiveScanIndex(0);
  }, [selectedCategory, filteredTiles.length]);

  // Switch-Access Auto Scanning Timer Loop (synced to visible filteredTiles, paused when modals open)
  useEffect(() => {
    if (!accessibility.switchScanningEnabled || anyModalOpen || filteredTiles.length === 0) {
      return;
    }

    const interval = window.setInterval(() => {
      setActiveScanIndex(prev => {
        const next = (prev + 1) % filteredTiles.length;
        if (accessibility.auditoryPrompt) {
          audioEngine.playScanTick();
        }
        return next;
      });
    }, accessibility.scanSpeedMs);

    return () => clearInterval(interval);
  }, [
    accessibility.switchScanningEnabled,
    accessibility.scanSpeedMs,
    accessibility.auditoryPrompt,
    anyModalOpen,
    filteredTiles.length
  ]);

  // Switch-Access Keyboard Handler (Space / Enter trigger on visible filtered tile)
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!accessibility.switchScanningEnabled || anyModalOpen || filteredTiles.length === 0) {
        return;
      }

      // Never hijack typing inside inputs, textareas, or selects
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        const safeIndex = activeScanIndex % filteredTiles.length;
        const currentTile = filteredTiles[safeIndex];
        if (currentTile) {
          handleActivateTile(currentTile);
        }
      }
    },
    [
      accessibility.switchScanningEnabled,
      anyModalOpen,
      activeScanIndex,
      filteredTiles,
      handleActivateTile
    ]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const currentLangDetails =
    SUPPORTED_LANGUAGES.find(l => l.id === currentLanguage) || SUPPORTED_LANGUAGES[0];

  const isHighContrast = accessibility.theme === 'high-contrast-yellow';

  const speakEmergencyTile = (tile: AACTile, repeat = false) => {
    const phrase = tile.translations[currentLanguage] || tile.translations['twi-asante'];
    void audioEngine.speak(
      phrase,
      currentLanguage,
      { ...ttsConfig, repeatPhrase: repeat || ttsConfig.repeatPhrase },
      tile.english,
      tile.phonetics?.[currentLanguage]
    );
  };

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors ${
        isHighContrast
          ? 'bg-black text-yellow-300'
          : accessibility.theme === 'dark'
          ? 'bg-slate-950 text-slate-100'
          : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* 1. Header with Language Selector & Innovation Links */}
      <Header
        currentLanguage={currentLanguage}
        onLanguageChange={setCurrentLanguage}
        onOpenSpeechRepair={() => setIsSpeechRepairOpen(true)}
        onOpenTTSStudio={() => setIsTTSStudioOpen(true)}
        onOpenTwoWayBridge={() => setIsTwoWayBridgeOpen(true)}
        onOpenVoiceBanking={() => setIsVoiceBankingOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onStopSpeaking={() => audioEngine.stop()}
        isSwitchScanningActive={accessibility.switchScanningEnabled}
        isSpeaking={isSpeaking}
        theme={accessibility.theme}
      />

      {/* 2. Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 space-y-4">
        {/* Region & Cultural Context Banner */}
        <div
          className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-2xl border ${
            isHighContrast
              ? 'bg-black border-yellow-400 text-yellow-300'
              : 'bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-rose-500/10 border-amber-500/20'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                isHighContrast
                  ? 'bg-yellow-400 text-black'
                  : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
              }`}
            >
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <span className="font-extrabold text-sm sm:text-base">
                  Active Dialect: {currentLangDetails.name} ({currentLangDetails.localName})
                </span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    isHighContrast
                      ? 'bg-yellow-400 text-black'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {currentLangDetails.dialect}
                </span>
              </div>
              <p
                className={`text-xs ${
                  isHighContrast ? 'text-yellow-200' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Spoken across {currentLangDetails.region} • Greeting: &ldquo;
                {currentLangDetails.sampleGreeting}&rdquo; ({currentLangDetails.sampleGreetingEnglish})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={() =>
                void audioEngine.speak(
                  currentLangDetails.spokenSample,
                  currentLanguage,
                  ttsConfig,
                  currentLangDetails.sampleGreetingEnglish
                )
              }
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold shadow-sm transition active:scale-95 ${
                isHighContrast
                  ? 'bg-black text-yellow-300 border-yellow-400 hover:bg-yellow-400 hover:text-black'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5 text-amber-500" />
              <span>Listen to Dialect</span>
            </button>
          </div>
        </div>

        {/* 3. Primary AAC Board & Sentence Builder */}
        <AACBoard
          filteredTiles={filteredTiles}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          sentenceTiles={sentenceTiles}
          onActivateTile={handleActivateTile}
          onBackspace={handleBackspaceSentence}
          onClear={handleClearSentence}
          currentLanguage={currentLanguage}
          ttsConfig={ttsConfig}
          accessibility={accessibility}
          activeScanIndex={activeScanIndex}
          onOpenVoiceBanking={() => setIsVoiceBankingOpen(true)}
        />

        {/* 4. Quick Emergency / SOS Bar (Localized to Active Dialect) */}
        <div
          className={`p-3 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-3 ${
            isHighContrast
              ? 'bg-black border-yellow-400 text-yellow-300'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900'
          }`}
        >
          <div
            className={`flex items-center gap-2 font-bold text-xs uppercase tracking-wider ${
              isHighContrast ? 'text-yellow-300' : 'text-rose-700 dark:text-rose-300'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Instant Emergency Cues ({currentLangDetails.name}):</span>
          </div>

          <div className="flex items-center flex-wrap gap-2 w-full sm:w-auto">
            {EMERGENCY_SOS_TILES.map((tile, idx) => {
              const phrase = tile.translations[currentLanguage] || tile.translations['twi-asante'];
              const Icon = idx === 0 ? AlertTriangle : idx === 1 ? AlertCircle : Activity;
              const bgClass = isHighContrast
                ? 'bg-yellow-400 hover:bg-yellow-300 text-black border border-yellow-200'
                : idx === 0
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : idx === 1
                ? 'bg-rose-700 hover:bg-rose-800 text-white'
                : 'bg-rose-800 hover:bg-rose-900 text-white';

              return (
                <button
                  key={tile.id}
                  onClick={() => speakEmergencyTile(tile, idx === 0)}
                  className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold text-xs shadow-sm transition active:scale-95 ${bgClass}`}
                  title={`${phrase} — ${tile.english}`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[200px]">{phrase}</span>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* 5. Footer */}
      <footer
        className={`mt-8 border-t py-6 px-4 text-center text-xs space-y-2 ${
          isHighContrast
            ? 'border-yellow-400 bg-black text-yellow-300'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`font-extrabold ${
                isHighContrast ? 'text-yellow-300' : 'text-slate-800 dark:text-slate-200'
              }`}
            >
              Yenkasa (Yɛnkasa)
            </span>
            <span>•</span>
            <span>Empowering Speech Impaired Individuals in Ghanaian Languages</span>
          </div>

          <div className="flex items-center gap-4">
            <a
              href="https://github.com/davidselorm/yenkasa"
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-1 font-bold transition ${
                isHighContrast
                  ? 'text-yellow-300 hover:underline'
                  : 'text-slate-700 dark:text-slate-300 hover:text-emerald-600'
              }`}
            >
              <Code2 className="w-4 h-4" />
              <span>GitHub Repository</span>
            </a>
            <span
              className={`flex items-center gap-1 font-semibold ${
                isHighContrast ? 'text-yellow-300' : 'text-emerald-600'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Offline-First PWA</span>
            </span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <SpeechClarifierModal
        isOpen={isSpeechRepairOpen}
        onClose={() => setIsSpeechRepairOpen(false)}
        currentLanguage={currentLanguage}
        ttsConfig={ttsConfig}
      />

      <TTSStudioModal
        isOpen={isTTSStudioOpen}
        onClose={() => setIsTTSStudioOpen(false)}
        currentLanguage={currentLanguage}
        onLanguageChange={setCurrentLanguage}
        ttsConfig={ttsConfig}
        onTTSConfigChange={setTtsConfig}
      />

      <TwoWayBridgeModal
        isOpen={isTwoWayBridgeOpen}
        onClose={() => setIsTwoWayBridgeOpen(false)}
        currentLanguage={currentLanguage}
        ttsConfig={ttsConfig}
      />

      <VoiceBankingModal
        isOpen={isVoiceBankingOpen}
        onClose={() => setIsVoiceBankingOpen(false)}
        currentLanguage={currentLanguage}
        onCardAdded={handleCustomCardsChanged}
      />

      <AccessibilitySettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={accessibility}
        onSettingsChange={setAccessibility}
      />
    </div>
  );
};
