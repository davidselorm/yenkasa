import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Eye,
  Keyboard,
  Smartphone,
  Volume2,
  Contrast,
  Type
} from 'lucide-react';
import { AccessibilitySettings } from '../types';

interface AccessibilitySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AccessibilitySettings;
  onSettingsChange: (newSettings: AccessibilitySettings) => void;
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
      checked ? 'bg-emerald-700 dark:bg-emerald-500' : 'bg-stone-300 dark:bg-stone-700'
    }`}
  >
    <motion.span
      layout
      transition={{ type: 'spring', stiffness: 520, damping: 32 }}
      className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm ${
        checked ? 'translate-x-6' : 'translate-x-1'
      }`}
    />
  </button>
);

export const AccessibilitySettingsModal: React.FC<AccessibilitySettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSettingsChange
}) => {
  const isYellow = settings.theme === 'high-contrast-yellow';

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex justify-end bg-stone-950/50 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            onClick={e => e.stopPropagation()}
            className={`hc-panel w-full max-w-md h-full border-l shadow-2xl flex flex-col ${
              isYellow
                ? 'bg-black border-yellow-400 text-yellow-300'
                : 'bg-[#FAF8F4] dark:bg-[#121311] border-stone-200 dark:border-white/10 text-stone-900 dark:text-stone-100'
            }`}
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-stone-200/80 dark:border-white/[0.08] flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-extrabold tracking-tight">
                  Accessibility
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 hc-muted mt-0.5">
                  Display, switch scanning, eye-gaze dwell, and touch
                </p>
              </div>

              <button
                onClick={onClose}
                aria-label="Close accessibility drawer"
                className="p-2 rounded-full hover:bg-stone-200/70 dark:hover:bg-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Settings Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* 1. Theme & Contrast */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-widest text-stone-400 hc-muted flex items-center gap-1.5">
                  <Contrast className="w-3.5 h-3.5" />
                  <span>Surface Theme</span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'light', label: 'Warm Ivory', swatch: 'bg-[#FAF8F4] border-stone-300' },
                      { id: 'dark', label: 'Obsidian', swatch: 'bg-[#141513] border-stone-600' },
                      {
                        id: 'high-contrast-yellow',
                        label: 'AAA Yellow',
                        swatch: 'bg-yellow-400 border-black'
                      }
                    ] as const
                  ).map(opt => {
                    const active = settings.theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => onSettingsChange({ ...settings, theme: opt.id })}
                        className={`p-3.5 rounded-2xl border-2 text-xs font-bold flex flex-col items-center gap-2 transition ${
                          active
                            ? isYellow
                              ? 'border-yellow-300 bg-yellow-400 text-black'
                              : 'border-emerald-700 dark:border-emerald-400 bg-white dark:bg-white/[0.08] shadow-sm'
                            : isYellow
                            ? 'border-yellow-600 bg-black text-yellow-300'
                            : 'border-stone-200/80 dark:border-white/[0.08] bg-white/50 dark:bg-white/[0.03] opacity-75 hover:opacity-100'
                        }`}
                      >
                        <span className={`w-6 h-6 rounded-full border ${opt.swatch}`} />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Large Text */}
              <div className="hc-surface p-4 rounded-3xl bg-white dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Type className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Large Text &amp; Bigger Cards</div>
                    <div className="text-xs text-stone-500 dark:text-stone-400 hc-muted mt-0.5">
                      Increases card dimensions and label typography
                    </div>
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.largeText}
                  onChange={largeText => onSettingsChange({ ...settings, largeText })}
                  label="Enable large text mode"
                />
              </div>

              {/* 3. Switch Access */}
              <div className="hc-surface p-4 rounded-3xl bg-white dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Keyboard className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold">Switch Auto-Scanning</div>
                      <div className="text-xs text-stone-500 dark:text-stone-400 hc-muted mt-0.5">
                        Steps through visible cards; press Space or Enter to speak
                      </div>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.switchScanningEnabled}
                    onChange={switchScanningEnabled =>
                      onSettingsChange({ ...settings, switchScanningEnabled })
                    }
                    label="Enable switch auto-scanning"
                  />
                </div>

                <AnimatePresence initial={false}>
                  {settings.switchScanningEnabled && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden pt-3 border-t border-stone-200/70 dark:border-white/[0.08] space-y-3"
                    >
                      <div>
                        <div className="flex justify-between text-xs font-semibold mb-1.5">
                          <span>Scan Interval</span>
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            {(settings.scanSpeedMs / 1000).toFixed(1)}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min="800"
                          max="4000"
                          step="200"
                          value={settings.scanSpeedMs}
                          onChange={e =>
                            onSettingsChange({
                              ...settings,
                              scanSpeedMs: parseInt(e.target.value, 10)
                            })
                          }
                          className="w-full accent-amber-600 cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <Volume2 className="w-3.5 h-3.5 text-amber-500" />
                          <span>Auditory Scan Tick</span>
                        </div>
                        <ToggleSwitch
                          checked={settings.auditoryPrompt}
                          onChange={auditoryPrompt =>
                            onSettingsChange({ ...settings, auditoryPrompt })
                          }
                          label="Enable auditory scan tick"
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 4. Eye-Gaze Dwell Clicking */}
              <div className="hc-surface p-4 rounded-3xl bg-white dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Eye className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold">Dwell Clicking</div>
                      <div className="text-xs text-stone-500 dark:text-stone-400 hc-muted mt-0.5">
                        Hovering smoothly fills a progress ring and triggers speech
                      </div>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.dwellClickEnabled}
                    onChange={dwellClickEnabled =>
                      onSettingsChange({ ...settings, dwellClickEnabled })
                    }
                    label="Enable dwell clicking"
                  />
                </div>

                <AnimatePresence initial={false}>
                  {settings.dwellClickEnabled && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden pt-3 border-t border-stone-200/70 dark:border-white/[0.08]"
                    >
                      <div className="flex justify-between text-xs font-semibold mb-1.5">
                        <span>Dwell Duration</span>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          {(settings.dwellTimeMs / 1000).toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min="600"
                        max="2500"
                        step="100"
                        value={settings.dwellTimeMs}
                        onChange={e =>
                          onSettingsChange({
                            ...settings,
                            dwellTimeMs: parseInt(e.target.value, 10)
                          })
                        }
                        className="w-full accent-emerald-700 cursor-pointer"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 5. Haptic Feedback */}
              <div className="hc-surface p-4 rounded-3xl bg-white dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Tactile Haptics</div>
                    <div className="text-xs text-stone-500 dark:text-stone-400 hc-muted mt-0.5">
                      Gentle vibration feedback when selecting a card
                    </div>
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.hapticFeedback}
                  onChange={hapticFeedback => onSettingsChange({ ...settings, hapticFeedback })}
                  label="Enable tactile haptics"
                />
              </div>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
