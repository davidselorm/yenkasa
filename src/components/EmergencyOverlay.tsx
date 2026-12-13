import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertTriangle, Volume2 } from 'lucide-react';
import { StandardIcon } from './StandardIcon';
import { AACTile, AccessibilitySettings, GhanaianLanguage, TTSConfig } from '../types';
import { INITIAL_AAC_VOCABULARY } from '../data/aacVocabulary';
import { SUPPORTED_LANGUAGES } from '../data/languages';
import { audioEngine } from '../services/audioEngine';

interface EmergencyOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  currentLanguage: GhanaianLanguage;
  ttsConfig: TTSConfig;
  theme: AccessibilitySettings['theme'];
}

const EMERGENCY_TILES: AACTile[] = INITIAL_AAC_VOCABULARY.filter(t => t.category === 'emergency');

export const EmergencyOverlay: React.FC<EmergencyOverlayProps> = ({
  isOpen,
  onClose,
  currentLanguage,
  ttsConfig,
  theme
}) => {
  const isYellow = theme === 'high-contrast-yellow';
  const langName =
    SUPPORTED_LANGUAGES.find(l => l.id === currentLanguage)?.name || 'Asante Twi';

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  const triggerEmergency = (tile: AACTile) => {
    const phrase = tile.translations[currentLanguage] || tile.translations['twi-asante'];
    void audioEngine.speak(
      phrase,
      currentLanguage,
      { ...ttsConfig, volume: 1.0, repeatPhrase: true },
      tile.english,
      tile.phonetics?.[currentLanguage]
    );
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([80, 50, 80]);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-stone-950/75 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={e => e.stopPropagation()}
            className={`hc-panel w-full max-w-2xl rounded-[2rem] border p-6 sm:p-8 shadow-2xl space-y-6 ${
              isYellow
                ? 'bg-black border-2 border-yellow-400 text-yellow-300'
                : 'bg-[#FAF8F4] dark:bg-[#141513] border-rose-500/30 text-stone-900 dark:text-stone-100'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className={`relative w-12 h-12 rounded-2xl flex items-center justify-center ${
                    isYellow ? 'bg-yellow-400 text-black' : 'bg-rose-600 text-white'
                  }`}
                >
                  <AlertTriangle className="w-6 h-6" />
                  <span className="absolute inset-0 rounded-2xl bg-rose-500/40 animate-ping pointer-events-none" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-extrabold tracking-tight">
                    Urgent Alerts
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 hc-muted">
                    Tap any card to broadcast aloud twice in <strong>{langName}</strong>
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                aria-label="Close emergency panel"
                className="p-2.5 rounded-full hover:bg-stone-200/70 dark:hover:bg-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {EMERGENCY_TILES.map((tile, idx) => {
                const phrase = tile.translations[currentLanguage] || tile.translations['twi-asante'];
                return (
                  <motion.button
                    key={tile.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04, type: 'spring', stiffness: 400, damping: 28 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => triggerEmergency(tile)}
                    className={`group text-left p-5 rounded-3xl border-2 transition flex flex-col justify-between gap-4 ${
                      isYellow
                        ? 'bg-black border-yellow-400 hover:bg-yellow-400 hover:text-black'
                        : idx === 0
                        ? 'bg-rose-600 hover:bg-rose-700 border-rose-500 text-white shadow-lg shadow-rose-600/20'
                        : 'bg-white dark:bg-[#1B1A19] hover:border-rose-500 border-rose-200/80 dark:border-rose-500/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                          isYellow
                            ? 'bg-yellow-400 text-black'
                            : idx === 0
                            ? 'bg-white/20 text-white'
                            : 'bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        <StandardIcon name={tile.icon} className="w-5 h-5" />
                      </div>
                      <Volume2 className="w-4 h-4 opacity-50 group-hover:opacity-100 transition" />
                    </div>

                    <div>
                      <div className="font-display text-lg sm:text-xl font-extrabold leading-snug">
                        {phrase}
                      </div>
                      <div
                        className={`text-xs font-medium mt-1 ${
                          idx === 0 && !isYellow ? 'text-rose-100' : 'opacity-70'
                        }`}
                      >
                        {tile.english}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
