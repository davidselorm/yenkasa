import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Volume2,
  Trash2,
  Delete,
  Copy,
  Check,
  Plus,
  Mic,
  Maximize2,
  X
} from 'lucide-react';
import { StandardIcon } from './StandardIcon';
import {
  AACTile,
  GhanaianLanguage,
  AACCategory,
  AccessibilitySettings,
  TTSConfig,
  FitzgeraldKeyColor
} from '../types';
import { AAC_CATEGORIES, SUPPORTED_LANGUAGES } from '../data/languages';
import { audioEngine } from '../services/audioEngine';

interface AACBoardProps {
  filteredTiles: AACTile[];
  selectedCategory: AACCategory;
  onCategoryChange: (cat: AACCategory) => void;
  sentenceTiles: AACTile[];
  onActivateTile: (tile: AACTile) => void;
  onRemoveSentenceTile: (index: number) => void;
  onBackspace: () => void;
  onClear: () => void;
  currentLanguage: GhanaianLanguage;
  ttsConfig: TTSConfig;
  accessibility: AccessibilitySettings;
  activeScanIndex: number;
  onOpenVoiceBanking: () => void;
}

const MEDALLION_STYLES: Record<FitzgeraldKeyColor, string> = {
  red: 'bg-rose-500/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300',
  pink: 'bg-pink-500/15 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300',
  orange: 'bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  blue: 'bg-sky-500/15 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  green: 'bg-emerald-600/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  yellow: 'bg-yellow-500/20 text-amber-700 dark:bg-yellow-500/20 dark:text-yellow-300'
};

const DOT_STYLES: Record<FitzgeraldKeyColor, string> = {
  red: 'bg-rose-500',
  pink: 'bg-pink-500',
  orange: 'bg-amber-500',
  blue: 'bg-sky-500',
  green: 'bg-emerald-600',
  yellow: 'bg-yellow-500'
};

export const AACBoard: React.FC<AACBoardProps> = ({
  filteredTiles,
  selectedCategory,
  onCategoryChange,
  sentenceTiles,
  onActivateTile,
  onRemoveSentenceTile,
  onBackspace,
  onClear,
  currentLanguage,
  ttsConfig,
  accessibility,
  activeScanIndex,
  onOpenVoiceBanking
}) => {
  const [isCopied, setIsCopied] = useState(false);
  const [isPartnerDisplayOpen, setIsPartnerDisplayOpen] = useState(false);
  const [recentTileId, setRecentTileId] = useState<string | null>(null);
  const [dwellProgressTileId, setDwellProgressTileId] = useState<string | null>(null);

  const dwellTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  const isHighContrast = accessibility.theme === 'high-contrast-yellow';
  const isLargeText = accessibility.largeText;

  const activeCategoryInfo =
    AAC_CATEGORIES.find(c => c.id === selectedCategory) || AAC_CATEGORIES[0];
  const activeLanguageInfo =
    SUPPORTED_LANGUAGES.find(l => l.id === currentLanguage) || SUPPORTED_LANGUAGES[0];

  const clearDwellTimer = () => {
    if (dwellTimerRef.current !== null) {
      clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
    setDwellProgressTileId(null);
  };

  useEffect(() => {
    if (!accessibility.dwellClickEnabled) {
      clearDwellTimer();
    }
    return () => {
      if (dwellTimerRef.current !== null) clearTimeout(dwellTimerRef.current);
      if (pulseTimerRef.current !== null) clearTimeout(pulseTimerRef.current);
    };
  }, [accessibility.dwellClickEnabled]);

  const triggerTile = (tile: AACTile) => {
    onActivateTile(tile);
    setRecentTileId(tile.id);
    if (pulseTimerRef.current !== null) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setRecentTileId(null), 650);
  };

  const handleMouseEnter = (tile: AACTile) => {
    if (!accessibility.dwellClickEnabled) return;
    clearDwellTimer();
    setDwellProgressTileId(tile.id);

    dwellTimerRef.current = window.setTimeout(() => {
      triggerTile(tile);
      setDwellProgressTileId(null);
      dwellTimerRef.current = null;
    }, accessibility.dwellTimeMs || 1200);
  };

  const handleMouseLeave = () => {
    clearDwellTimer();
  };

  const fullGhanaianSentence = sentenceTiles
    .map(t => t.translations[currentLanguage] || t.translations['twi-asante'])
    .join(' ');
  const fullEnglishSentence = sentenceTiles.map(t => t.english).join(' ');

  const handleSpeakSentence = () => {
    if (sentenceTiles.length === 0) return;

    if (sentenceTiles.length === 1 && sentenceTiles[0].recordedAudioDataUrl) {
      void audioEngine.playAudioUrl(sentenceTiles[0].recordedAudioDataUrl, ttsConfig.volume);
      return;
    }

    void audioEngine.speak(
      fullGhanaianSentence,
      currentLanguage,
      ttsConfig,
      fullEnglishSentence
    );
  };

  const handleCopySentence = async () => {
    if (sentenceTiles.length === 0) return;
    try {
      await navigator.clipboard.writeText(fullGhanaianSentence);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), 2000);
    } catch {
      console.warn('Clipboard copy unavailable.');
    }
  };

  return (
    <div className="space-y-7">
      {/* 1. Calm Utterance Stage (Progressive Disclosure — Zero Clutter When Empty) */}
      <motion.section
        layout
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        className={`hc-panel rounded-[2rem] border p-5 sm:p-6 transition-colors shadow-tactile ${
          isHighContrast
            ? 'bg-black border-2 border-yellow-400 text-yellow-300'
            : 'bg-white/95 dark:bg-[#141513]/95 border-stone-200/80 dark:border-white/[0.08]'
        }`}
      >
        {sentenceTiles.length === 0 ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-1">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
                <span className="text-[11px] font-bold uppercase tracking-widest text-stone-400 hc-muted">
                  {activeLanguageInfo.name} · Ready to speak
                </span>
              </div>
              <p
                className={`font-display font-bold tracking-tight ${
                  isLargeText ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                } ${isHighContrast ? 'text-yellow-300' : 'text-stone-800 dark:text-stone-100'}`}
              >
                Tap any card below to speak aloud
              </p>
            </div>

            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() =>
                void audioEngine.speak(
                  activeLanguageInfo.spokenSample,
                  currentLanguage,
                  ttsConfig,
                  activeLanguageInfo.sampleGreetingEnglish
                )
              }
              className={`self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold border transition ${
                isHighContrast
                  ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                  : 'bg-[#FAF8F4] dark:bg-white/[0.05] border-stone-200/90 dark:border-white/10 hover:border-emerald-600/40 text-stone-700 dark:text-stone-200'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>&ldquo;{activeLanguageInfo.sampleGreeting}&rdquo;</span>
            </motion.button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Composed Phrase Chips */}
            <div className="flex items-center flex-wrap gap-2">
              <AnimatePresence mode="popLayout">
                {sentenceTiles.map((tile, idx) => (
                  <motion.button
                    key={`${tile.id}-${idx}`}
                    layout
                    initial={{ opacity: 0, scale: 0.85, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.14 } }}
                    transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                    onClick={() => onRemoveSentenceTile(idx)}
                    title="Tap to remove word"
                    className={`group inline-flex items-center gap-2 pl-3 pr-2.5 py-2 rounded-2xl border transition ${
                      isHighContrast
                        ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                        : 'bg-[#FAF8F4] dark:bg-white/[0.06] border-stone-200/90 dark:border-white/10 hover:border-rose-300 dark:hover:border-rose-500/40 text-stone-900 dark:text-stone-100'
                    }`}
                  >
                    <StandardIcon name={tile.icon} className="w-4 h-4 opacity-70" />
                    <span
                      className={`font-display font-bold ${
                        isLargeText ? 'text-lg sm:text-xl' : 'text-sm sm:text-base'
                      }`}
                    >
                      {tile.translations[currentLanguage] || tile.translations['twi-asante']}
                    </span>
                    <X className="w-3.5 h-3.5 opacity-35 group-hover:opacity-100 transition" />
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>

            {/* Subtitle & Clean Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-stone-200/70 dark:border-white/[0.08]">
              <p
                className={`font-medium truncate ${
                  isLargeText ? 'text-sm' : 'text-xs'
                } text-stone-500 dark:text-stone-400 hc-muted`}
              >
                {fullEnglishSentence}
              </p>

              <div className="flex items-center justify-between sm:justify-end gap-2">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setIsPartnerDisplayOpen(true)}
                    className="p-2 rounded-full text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-white transition"
                    title="Show full-screen for partner to read"
                    aria-label="Show phrase fullscreen"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => void handleCopySentence()}
                    className="p-2 rounded-full text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-white transition"
                    title="Copy phrase"
                    aria-label="Copy phrase"
                  >
                    {isCopied ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    onClick={onBackspace}
                    className="p-2 rounded-full text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-white transition"
                    title="Remove last phrase"
                    aria-label="Backspace"
                  >
                    <Delete className="w-4 h-4" />
                  </button>
                  <button
                    onClick={onClear}
                    className="p-2 rounded-full text-stone-500 dark:text-stone-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 transition"
                    title="Clear sentence"
                    aria-label="Clear sentence"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={handleSpeakSentence}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-bold text-sm shadow-md transition ${
                    isHighContrast
                      ? 'bg-yellow-400 text-black'
                      : 'bg-[#065F46] hover:bg-[#054d39] dark:bg-emerald-400 dark:hover:bg-emerald-300 text-white dark:text-stone-950'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Speak</span>
                </motion.button>
              </div>
            </div>
          </div>
        )}
      </motion.section>

      {/* 2. Whisper-Clean Category Ribbon with Sliding Active Pill */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {AAC_CATEGORIES.map(cat => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => onCategoryChange(cat.id)}
                className={`relative px-4 py-2 rounded-full whitespace-nowrap transition-colors font-semibold ${
                  isLargeText ? 'text-sm' : 'text-xs sm:text-[13px]'
                } ${
                  isSelected
                    ? isHighContrast
                      ? 'text-black'
                      : 'text-[#FAF8F4] dark:text-[#141210]'
                    : isHighContrast
                    ? 'text-yellow-300 hover:text-yellow-100'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="activeCategoryPill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className={`absolute inset-0 rounded-full -z-10 ${
                      isHighContrast
                        ? 'bg-yellow-400'
                        : 'bg-[#171512] dark:bg-[#FAF8F4] shadow-sm'
                    }`}
                  />
                )}
                {cat.englishName}
              </button>
            );
          })}
        </div>

        {/* Calm Localized Category Eyebrow */}
        <div className="flex items-baseline justify-between px-1">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight">
              {activeCategoryInfo.name[currentLanguage] || activeCategoryInfo.name['twi-asante']}
            </h2>
            <span className="text-xs font-medium text-stone-400 dark:text-stone-500 hc-muted">
              {activeCategoryInfo.englishName} · {filteredTiles.length}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Spacious Sculpted AAC Card Grid */}
      <motion.div
        layout
        className={`grid gap-3.5 sm:gap-4 ${
          isLargeText
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
        }`}
      >
        <AnimatePresence mode="popLayout">
          {filteredTiles.map((tile, index) => {
            const isCurrentScanTarget =
              accessibility.switchScanningEnabled && activeScanIndex === index;
            const localizedPhrase =
              tile.translations[currentLanguage] || tile.translations['twi-asante'];
            const isDwellActive = dwellProgressTileId === tile.id;
            const isRecentlySpoken = recentTileId === tile.id;

            return (
              <motion.button
                key={tile.id}
                layout="position"
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.14 } }}
                transition={{
                  type: 'spring',
                  stiffness: 400,
                  damping: 30,
                  delay: Math.min(index * 0.015, 0.18)
                }}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => triggerTile(tile)}
                onMouseEnter={() => handleMouseEnter(tile)}
                onMouseLeave={handleMouseLeave}
                title={
                  tile.phonetics?.[currentLanguage]
                    ? `${localizedPhrase} — /${tile.phonetics[currentLanguage]}/`
                    : `${localizedPhrase} (${tile.english})`
                }
                className={`hc-panel group relative text-left flex flex-col justify-between rounded-[1.75rem] border p-4 sm:p-5 transition-shadow cursor-pointer overflow-hidden ${
                  isLargeText ? 'min-h-[175px]' : 'min-h-[146px] sm:min-h-[160px]'
                } ${
                  isHighContrast
                    ? 'bg-black border-2 border-yellow-400 text-yellow-300 hover:bg-yellow-950/60'
                    : isRecentlySpoken
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500/60 shadow-tactile-hover'
                    : 'bg-white dark:bg-[#141513] border-stone-200/80 dark:border-white/[0.08] hover:border-stone-300 dark:hover:border-white/20 shadow-tactile hover:shadow-tactile-hover'
                } ${isCurrentScanTarget ? 'switch-highlight' : ''}`}
              >
                {/* Top Row: Fitzgerald Medallion + Minimal Status Signal */}
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="relative">
                    <div
                      className={`rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
                        isLargeText ? 'w-12 h-12' : 'w-10 h-10 sm:w-11 sm:h-11'
                      } ${
                        isHighContrast
                          ? 'bg-yellow-400 text-black'
                          : MEDALLION_STYLES[tile.colorKey]
                      }`}
                    >
                      <StandardIcon
                        name={tile.icon}
                        className={isLargeText ? 'w-6 h-6' : 'w-5 h-5'}
                      />
                    </div>

                    {/* Smooth Animated SVG Dwell Ring */}
                    {isDwellActive && (
                      <svg
                        className="absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] -rotate-90 pointer-events-none"
                        viewBox="0 0 48 48"
                      >
                        <circle
                          cx="24"
                          cy="24"
                          r="21"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          className="text-amber-500/20"
                        />
                        <motion.circle
                          cx="24"
                          cy="24"
                          r="21"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          className="text-amber-500"
                          strokeDasharray={132}
                          initial={{ strokeDashoffset: 132 }}
                          animate={{ strokeDashoffset: 0 }}
                          transition={{
                            duration: (accessibility.dwellTimeMs || 1200) / 1000,
                            ease: 'linear'
                          }}
                        />
                      </svg>
                    )}
                  </div>

                  {/* Minimalist Top-Right Signal */}
                  <div className="flex items-center gap-1.5 pt-1">
                    {tile.recordedAudioDataUrl ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isHighContrast
                            ? 'bg-yellow-400 text-black'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        }`}
                        title="Plays your recorded voice"
                      >
                        <Mic className="w-2.5 h-2.5" />
                        <span>Voice</span>
                      </span>
                    ) : tile.quickCode ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide ${
                          isHighContrast
                            ? 'bg-yellow-400 text-black'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        }`}
                      >
                        {tile.quickCode}
                      </span>
                    ) : (
                      <span
                        className={`w-2 h-2 rounded-full opacity-55 group-hover:opacity-100 transition ${
                          isHighContrast ? 'bg-yellow-400' : DOT_STYLES[tile.colorKey]
                        }`}
                      />
                    )}
                  </div>
                </div>

                {/* Bottom Row: Clean Two-Line Typographic Hierarchy */}
                <div className="mt-4 space-y-1">
                  <div
                    className={`font-display font-bold leading-snug tracking-tight line-clamp-2 ${
                      isLargeText ? 'text-xl sm:text-2xl' : 'text-[15px] sm:text-lg'
                    }`}
                  >
                    {localizedPhrase}
                  </div>
                  <div
                    className={`font-medium line-clamp-1 ${
                      isLargeText ? 'text-sm' : 'text-xs'
                    } ${
                      isHighContrast
                        ? 'text-yellow-200/85'
                        : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    {tile.english}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </AnimatePresence>

        {/* Minimal Add Custom Phrase Tile */}
        <motion.button
          layout="position"
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.96 }}
          onClick={onOpenVoiceBanking}
          className={`flex flex-col items-center justify-center text-center gap-2 rounded-[1.75rem] border border-dashed p-5 transition ${
            isLargeText ? 'min-h-[175px]' : 'min-h-[146px] sm:min-h-[160px]'
          } ${
            isHighContrast
              ? 'border-yellow-400 text-yellow-300 hover:bg-yellow-950/60'
              : 'border-stone-300 dark:border-white/15 hover:border-emerald-600/50 dark:hover:border-emerald-400/50 text-stone-400 hover:text-emerald-800 dark:hover:text-emerald-300 bg-transparent hover:bg-white/60 dark:hover:bg-white/[0.03]'
          }`}
        >
          <div className="w-10 h-10 rounded-2xl border border-current/20 flex items-center justify-center">
            <Plus className="w-5 h-5" />
          </div>
          <span className="font-display font-bold text-sm">Add Custom Phrase</span>
        </motion.button>
      </motion.div>

      {/* Fullscreen "Show Partner" Reading Display */}
      <AnimatePresence>
        {isPartnerDisplayOpen && sentenceTiles.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 sm:p-12 bg-[#141210] text-[#FAF8F4] text-center"
          >
            <button
              onClick={() => setIsPartnerDisplayOpen(false)}
              aria-label="Close fullscreen display"
              className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
            >
              <X className="w-6 h-6" />
            </button>

            <motion.div
              initial={{ scale: 0.92, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="max-w-4xl space-y-6"
            >
              <span className="inline-block text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
                {activeLanguageInfo.name}
              </span>
              <p className="font-display text-4xl sm:text-6xl md:text-7xl font-extrabold leading-tight tracking-tight">
                {fullGhanaianSentence}
              </p>
              <p className="text-lg sm:text-2xl text-stone-400 font-medium">
                {fullEnglishSentence}
              </p>

              <div className="pt-4">
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={handleSpeakSentence}
                  className="inline-flex items-center gap-3 px-8 py-4 rounded-full bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-extrabold text-base sm:text-lg shadow-xl transition"
                >
                  <Volume2 className="w-5 h-5" />
                  <span>Speak Aloud</span>
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
