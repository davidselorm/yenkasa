import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import { Header } from './components/Header';
import { NavigationDock } from './components/NavigationDock';
import { AACBoard } from './components/AACBoard';
import { SpeechClarifierModal } from './components/SpeechClarifierModal';
import { TTSStudioModal } from './components/TTSStudioModal';
import { TwoWayBridgeModal } from './components/TwoWayBridgeModal';
import { VoiceBankingModal } from './components/VoiceBankingModal';
import { EmergencyOverlay } from './components/EmergencyOverlay';
import { AccessibilitySettingsModal } from './components/AccessibilitySettings';
import {
  AACCategory,
  AACTile,
  AccessibilitySettings,
  AudioEngineState,
  GhanaianLanguage,
  TTSConfig,
  WorkspaceView
} from './types';
import { INITIAL_AAC_VOCABULARY } from './data/aacVocabulary';
import { SUPPORTED_LANGUAGES } from './data/languages';
import { voiceBankingService } from './services/voiceBanking';
import { audioEngine } from './services/audioEngine';

const PREFERENCES_STORAGE_KEY = 'yenkasa_preferences_v2';
const LEGACY_PREFERENCES_KEY = 'yenkasa_preferences_v1';

const DEFAULT_TTS_CONFIG: TTSConfig = {
  speed: 1.0,
  pitch: 1.0,
  volume: 1.0,
  voiceGender: 'female',
  nativeVoice: 'auto',
  voiceQuality: 'fast',
  engineMode: 'ghana-neural',
  repeatPhrase: false,
  speakEnglishSubtitle: false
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
    const rawV2 = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      const lang: GhanaianLanguage = VALID_LANGUAGES.has(parsed?.currentLanguage)
        ? parsed.currentLanguage
        : 'twi-asante';

      const rawMode = parsed?.ttsConfig?.engineMode;
      const engineMode: TTSConfig['engineMode'] =
        rawMode === 'browser-speech' || rawMode === 'offline-formant'
          ? rawMode
          : 'ghana-neural';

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

    // Migrate language & accessibility settings cleanly from v1 while upgrading to native neural TTS
    const rawV1 = localStorage.getItem(LEGACY_PREFERENCES_KEY);
    if (rawV1) {
      const parsed = JSON.parse(rawV1);
      const lang: GhanaianLanguage = VALID_LANGUAGES.has(parsed?.currentLanguage)
        ? parsed.currentLanguage
        : 'twi-asante';
      const rawTheme = parsed?.accessibility?.theme;
      const theme: AccessibilitySettings['theme'] =
        rawTheme === 'dark' || rawTheme === 'high-contrast-yellow' ? rawTheme : 'light';

      return {
        currentLanguage: lang,
        ttsConfig: DEFAULT_TTS_CONFIG,
        accessibility: {
          ...DEFAULT_ACCESSIBILITY,
          ...(parsed?.accessibility || {}),
          theme
        }
      };
    }
  } catch {
    // Fall back safely to defaults
  }

  return {
    currentLanguage: 'twi-asante',
    ttsConfig: DEFAULT_TTS_CONFIG,
    accessibility: DEFAULT_ACCESSIBILITY
  };
}

const VIEW_TRANSITION = {
  initial: { opacity: 0, y: 12, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -8, filter: 'blur(4px)' },
  transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const }
};

export const App: React.FC = () => {
  const [initialPrefs] = useState<StoredPreferences>(() => loadStoredPreferences());

  // Persisted state
  const [currentLanguage, setCurrentLanguage] = useState<GhanaianLanguage>(
    initialPrefs.currentLanguage
  );
  const [ttsConfig, setTtsConfig] = useState<TTSConfig>(initialPrefs.ttsConfig);
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(
    initialPrefs.accessibility
  );

  // Workspace view & overlay state
  const [activeView, setActiveView] = useState<WorkspaceView>('board');
  const [isEmergencyOpen, setIsEmergencyOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // AAC board & audio state
  const [customTiles, setCustomTiles] = useState<AACTile[]>(() =>
    voiceBankingService.getAsAACTiles()
  );
  const [selectedCategory, setSelectedCategory] = useState<AACCategory>('all');
  const [sentenceTiles, setSentenceTiles] = useState<AACTile[]>([]);
  const [audioState, setAudioState] = useState<AudioEngineState>(() => audioEngine.getState());
  const [activeScanIndex, setActiveScanIndex] = useState(0);

  const anyOverlayOpen = isEmergencyOpen || isSettingsOpen;

  const allTiles = useMemo<AACTile[]>(
    () => [...customTiles, ...INITIAL_AAC_VOCABULARY],
    [customTiles]
  );

  const filteredTiles = useMemo<AACTile[]>(() => {
    if (selectedCategory === 'all') return allTiles;
    return allTiles.filter(tile => tile.category === selectedCategory);
  }, [allTiles, selectedCategory]);

  // Persist user preferences
  useEffect(() => {
    try {
      const payload: StoredPreferences = {
        currentLanguage,
        ttsConfig,
        accessibility
      };
      localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors
    }
  }, [currentLanguage, ttsConfig, accessibility]);

  // Subscribe to live audio speaking & synthesizing state
  useEffect(() => {
    return audioEngine.subscribeState(setAudioState);
  }, []);

  // Quietly pre-warm Emergency SOS & top greetings into IndexedDB for instant <15ms native playback
  useEffect(() => {
    if (ttsConfig.engineMode !== 'ghana-neural') return;
    const timer = window.setTimeout(() => {
      audioEngine.prewarmCriticalPhrases(currentLanguage, ttsConfig);
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    currentLanguage,
    ttsConfig.engineMode,
    ttsConfig.nativeVoice,
    ttsConfig.voiceQuality,
    ttsConfig.voiceGender
  ]);

  const handleLanguageChange = useCallback((lang: GhanaianLanguage) => {
    setCurrentLanguage(lang);
    // Reset explicit speaker override to Auto when switching dialect so the right native speaker is used
    setTtsConfig(prev => (prev.nativeVoice === 'auto' ? prev : { ...prev, nativeVoice: 'auto' }));
  }, []);

  const handleCustomCardsChanged = useCallback(() => {
    setCustomTiles(voiceBankingService.getAsAACTiles());
  }, []);

  // Unified tile activation: authentic voice clip or Native Ghanaian Neural TTS + sentence bar + haptic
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

      if (
        accessibility.hapticFeedback &&
        typeof navigator !== 'undefined' &&
        'vibrate' in navigator
      ) {
        navigator.vibrate(35);
      }
    },
    [accessibility.hapticFeedback, currentLanguage, ttsConfig]
  );

  const handleRemoveSentenceTile = useCallback((index: number) => {
    setSentenceTiles(prev => prev.filter((_, idx) => idx !== index));
  }, []);

  const handleBackspaceSentence = useCallback(() => {
    setSentenceTiles(prev => prev.slice(0, -1));
  }, []);

  const handleClearSentence = useCallback(() => {
    setSentenceTiles([]);
    audioEngine.stop();
  }, []);

  // Sync root theme class
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'theme-high-contrast');

    if (accessibility.theme === 'dark') {
      root.classList.add('dark');
    } else if (accessibility.theme === 'high-contrast-yellow') {
      root.classList.add('theme-high-contrast');
    }
  }, [accessibility.theme]);

  // Reset scan cursor when filtered grid changes
  useEffect(() => {
    setActiveScanIndex(0);
  }, [selectedCategory, filteredTiles.length, activeView]);

  // Switch-Access Auto Scanning (active only on Board when overlays are closed)
  useEffect(() => {
    if (
      !accessibility.switchScanningEnabled ||
      activeView !== 'board' ||
      anyOverlayOpen ||
      filteredTiles.length === 0
    ) {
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
    activeView,
    anyOverlayOpen,
    filteredTiles.length
  ]);

  // Switch-Access Keyboard Trigger
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (
        !accessibility.switchScanningEnabled ||
        activeView !== 'board' ||
        anyOverlayOpen ||
        filteredTiles.length === 0
      ) {
        return;
      }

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
      activeView,
      anyOverlayOpen,
      activeScanIndex,
      filteredTiles,
      handleActivateTile
    ]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const handleChangeView = useCallback((view: WorkspaceView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const isHighContrast = accessibility.theme === 'high-contrast-yellow';

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`min-h-screen flex flex-col studio-ambient transition-colors duration-300 ${
          isHighContrast
            ? 'bg-black text-yellow-300'
            : accessibility.theme === 'dark'
            ? 'bg-[#0A0B0A] text-[#F4F2ED]'
            : 'bg-[#FAF8F4] text-[#171512]'
        }`}
      >
        {/* Minimal Precision Top Bar */}
        <Header
          currentLanguage={currentLanguage}
          onLanguageChange={handleLanguageChange}
          ttsConfig={ttsConfig}
          onOpenEmergency={() => setIsEmergencyOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onStopSpeaking={() => audioEngine.stop()}
          isSwitchScanningActive={accessibility.switchScanningEnabled}
          isSpeaking={audioState.isSpeaking}
          isSynthesizing={audioState.isSynthesizing}
          theme={accessibility.theme}
        />

        {/* Spacious Animated Main Studio Canvas */}
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-28 sm:pb-32">
          <AnimatePresence mode="wait">
            {activeView === 'board' && (
              <motion.div key="board" {...VIEW_TRANSITION}>
                <AACBoard
                  filteredTiles={filteredTiles}
                  selectedCategory={selectedCategory}
                  onCategoryChange={setSelectedCategory}
                  sentenceTiles={sentenceTiles}
                  onActivateTile={handleActivateTile}
                  onRemoveSentenceTile={handleRemoveSentenceTile}
                  onBackspace={handleBackspaceSentence}
                  onClear={handleClearSentence}
                  currentLanguage={currentLanguage}
                  ttsConfig={ttsConfig}
                  accessibility={accessibility}
                  activeScanIndex={activeScanIndex}
                  onOpenVoiceBanking={() => handleChangeView('voices')}
                />
              </motion.div>
            )}

            {activeView === 'clarify' && (
              <motion.div key="clarify" {...VIEW_TRANSITION}>
                <SpeechClarifierModal
                  currentLanguage={currentLanguage}
                  ttsConfig={ttsConfig}
                  allTiles={allTiles}
                  theme={accessibility.theme}
                />
              </motion.div>
            )}

            {activeView === 'speak' && (
              <motion.div key="speak" {...VIEW_TRANSITION}>
                <TTSStudioModal
                  currentLanguage={currentLanguage}
                  onLanguageChange={handleLanguageChange}
                  ttsConfig={ttsConfig}
                  onTTSConfigChange={setTtsConfig}
                  theme={accessibility.theme}
                />
              </motion.div>
            )}

            {activeView === 'bridge' && (
              <motion.div key="bridge" {...VIEW_TRANSITION}>
                <TwoWayBridgeModal
                  currentLanguage={currentLanguage}
                  ttsConfig={ttsConfig}
                  theme={accessibility.theme}
                />
              </motion.div>
            )}

            {activeView === 'voices' && (
              <motion.div key="voices" {...VIEW_TRANSITION}>
                <VoiceBankingModal
                  currentLanguage={currentLanguage}
                  onCardAdded={handleCustomCardsChanged}
                  theme={accessibility.theme}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Floating Spatial Navigation Dock */}
        <NavigationDock
          activeView={activeView}
          onChangeView={handleChangeView}
          theme={accessibility.theme}
        />

        {/* Dedicated Full-Focus Emergency SOS Overlay */}
        <EmergencyOverlay
          isOpen={isEmergencyOpen}
          onClose={() => setIsEmergencyOpen(false)}
          currentLanguage={currentLanguage}
          ttsConfig={ttsConfig}
          theme={accessibility.theme}
        />

        {/* Slide-Over Accessibility Drawer */}
        <AccessibilitySettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          settings={accessibility}
          onSettingsChange={setAccessibility}
        />
      </div>
    </MotionConfig>
  );
};
