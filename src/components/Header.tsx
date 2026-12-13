import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  Volume2,
  Square,
  SlidersHorizontal,
  ShieldAlert,
  Check,
  Loader2
} from 'lucide-react';
import { AccessibilitySettings, GhanaianLanguage, TTSConfig } from '../types';
import { SUPPORTED_LANGUAGES } from '../data/languages';
import { audioEngine } from '../services/audioEngine';

interface HeaderProps {
  currentLanguage: GhanaianLanguage;
  onLanguageChange: (lang: GhanaianLanguage) => void;
  ttsConfig: TTSConfig;
  onOpenEmergency: () => void;
  onOpenSettings: () => void;
  onStopSpeaking: () => void;
  isSwitchScanningActive: boolean;
  isSpeaking: boolean;
  isSynthesizing: boolean;
  theme: AccessibilitySettings['theme'];
}

export const Header: React.FC<HeaderProps> = ({
  currentLanguage,
  onLanguageChange,
  ttsConfig,
  onOpenEmergency,
  onOpenSettings,
  onStopSpeaking,
  isSwitchScanningActive,
  isSpeaking,
  isSynthesizing,
  theme
}) => {
  const [isDialectMenuOpen, setIsDialectMenuOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const currentLang =
    SUPPORTED_LANGUAGES.find(l => l.id === currentLanguage) || SUPPORTED_LANGUAGES[0];

  const isYellow = theme === 'high-contrast-yellow';

  useEffect(() => {
    if (!isDialectMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsDialectMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsDialectMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isDialectMenuOpen]);

  return (
    <header className="sticky top-0 z-40">
      {/* Subtle 2.5px woven Ghana Kente hairline */}
      <div className="h-[2.5px] w-full kente-hairline opacity-90" />

      <div
        className={`backdrop-blur-xl border-b transition-colors ${
          isYellow
            ? 'bg-black/95 border-yellow-400 text-yellow-300'
            : 'bg-[#FAF8F4]/80 dark:bg-[#0A0B0A]/80 border-stone-200/70 dark:border-white/[0.07]'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: Minimal Brand Mark + Live Synthesizing / Speaking Pill */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5 select-none">
              <div
                className={`w-9 h-9 rounded-2xl flex items-center justify-center font-display font-extrabold text-base tracking-tight shadow-sm ${
                  isYellow
                    ? 'bg-yellow-400 text-black'
                    : 'bg-[#171512] dark:bg-stone-100 text-[#FAF8F4] dark:text-[#141210]'
                }`}
              >
                Yɛ
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-display font-extrabold text-lg sm:text-xl tracking-tight">
                  Yenkasa
                </span>
                <span
                  className={`hidden sm:inline text-[11px] font-semibold tracking-wide ${
                    isYellow ? 'text-yellow-200' : 'text-stone-400 dark:text-stone-500'
                  }`}
                >
                  Let&rsquo;s talk
                </span>
              </div>
            </div>

            {isSwitchScanningActive && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                Scanning
              </span>
            )}

            {/* Live Native Voice Status Pill (Synthesizing -> Equalizer -> Stop) */}
            <AnimatePresence mode="wait">
              {isSynthesizing && !isSpeaking ? (
                <motion.button
                  key="synthesizing"
                  initial={{ opacity: 0, scale: 0.85, x: -6 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.85, x: -6 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  onClick={onStopSpeaking}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition shadow-sm ${
                    isYellow
                      ? 'bg-yellow-400 text-black'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                  }`}
                  title="Synthesizing native Ghanaian voice — tap to cancel"
                >
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span className="hidden sm:inline">Voicing…</span>
                </motion.button>
              ) : isSpeaking ? (
                <motion.button
                  key="speaking"
                  initial={{ opacity: 0, scale: 0.85, x: -6 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.85, x: -6 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  onClick={onStopSpeaking}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition shadow-sm ${
                    isYellow
                      ? 'bg-yellow-400 text-black'
                      : 'bg-emerald-900 dark:bg-emerald-500 text-white dark:text-stone-950 hover:bg-rose-700 dark:hover:bg-rose-400'
                  }`}
                  title="Tap to stop speaking"
                  aria-label="Stop speaking"
                >
                  <span className="flex items-end gap-[2px] h-3">
                    {[0, 1, 2, 3].map(bar => (
                      <motion.span
                        key={bar}
                        className="w-[2.5px] rounded-full bg-current"
                        animate={{ height: ['35%', '100%', '45%', '85%', '35%'] }}
                        transition={{
                          duration: 0.75,
                          repeat: Infinity,
                          delay: bar * 0.12,
                          ease: 'easeInOut'
                        }}
                      />
                    ))}
                  </span>
                  <span className="hidden sm:inline">Stop</span>
                  <Square className="w-2.5 h-2.5 fill-current" />
                </motion.button>
              ) : null}
            </AnimatePresence>
          </div>

          {/* Right: 3 Calm Precision Controls — Dialect, SOS, Settings */}
          <div className="flex items-center gap-2">
            {/* Dialect Switcher Pill + Animated Popover */}
            <div className="relative" ref={popoverRef}>
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => setIsDialectMenuOpen(prev => !prev)}
                aria-expanded={isDialectMenuOpen}
                aria-haspopup="listbox"
                className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold border transition ${
                  isYellow
                    ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                    : 'bg-white/90 dark:bg-white/[0.06] border-stone-200/90 dark:border-white/[0.1] hover:border-stone-300 dark:hover:border-white/20 text-stone-800 dark:text-stone-100 shadow-sm'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
                <span className="max-w-[110px] sm:max-w-none truncate">{currentLang.name}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                    isDialectMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </motion.button>

              <AnimatePresence>
                {isDialectMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className={`hc-panel absolute right-0 mt-2.5 w-80 sm:w-96 rounded-3xl border shadow-2xl overflow-hidden p-2 z-50 ${
                      isYellow
                        ? 'bg-black border-yellow-400'
                        : 'bg-white/95 dark:bg-[#161715]/95 backdrop-blur-xl border-stone-200/80 dark:border-white/10'
                    }`}
                  >
                    <div className="px-3 py-2 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-stone-400 hc-muted">
                        Ghanaian Dialect
                      </span>
                      <button
                        onClick={() =>
                          void audioEngine.speak(
                            currentLang.spokenSample,
                            currentLanguage,
                            ttsConfig,
                            currentLang.sampleGreetingEnglish
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Preview voice</span>
                      </button>
                    </div>

                    <div className="space-y-1 max-h-[65vh] overflow-y-auto">
                      {SUPPORTED_LANGUAGES.map(lang => {
                        const isSelected = lang.id === currentLanguage;
                        return (
                          <button
                            key={lang.id}
                            onClick={() => {
                              onLanguageChange(lang.id);
                              setIsDialectMenuOpen(false);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 rounded-2xl transition flex items-start justify-between gap-3 ${
                              isSelected
                                ? isYellow
                                  ? 'bg-yellow-400 text-black'
                                  : 'bg-emerald-900/10 dark:bg-emerald-400/15 text-emerald-950 dark:text-emerald-200'
                                : isYellow
                                ? 'hover:bg-yellow-950 text-yellow-300'
                                : 'hover:bg-stone-100/80 dark:hover:bg-white/[0.05] text-stone-800 dark:text-stone-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm">{lang.name}</span>
                                <span className="text-[11px] opacity-65 truncate">
                                  {lang.dialect}
                                </span>
                              </div>
                              <div className="text-[11px] opacity-70 truncate mt-0.5">
                                &ldquo;{lang.sampleGreeting}&rdquo; · {lang.region}
                              </div>
                            </div>
                            {isSelected && <Check className="w-4 h-4 shrink-0 mt-1" />}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Compact Instant SOS Trigger */}
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={onOpenEmergency}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-extrabold tracking-wide border transition ${
                isYellow
                  ? 'bg-yellow-400 text-black border-yellow-200'
                  : 'bg-rose-600/10 hover:bg-rose-600 text-rose-700 hover:text-white dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-600 dark:hover:text-white border-rose-600/20'
              }`}
              title="Open instant emergency cues"
              aria-label="Open Emergency SOS cues"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>SOS</span>
            </motion.button>

            {/* Minimal Accessibility Drawer Button */}
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={onOpenSettings}
              className={`w-9 h-9 rounded-full flex items-center justify-center border transition ${
                isYellow
                  ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                  : 'bg-white/90 dark:bg-white/[0.06] border-stone-200/90 dark:border-white/[0.1] hover:border-stone-300 dark:hover:border-white/20 text-stone-700 dark:text-stone-200 shadow-sm'
              }`}
              title="Accessibility & Display Settings"
              aria-label="Open Accessibility Settings"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </div>
    </header>
  );
};
