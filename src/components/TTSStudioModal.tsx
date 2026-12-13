import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Volume2,
  Square,
  SlidersHorizontal,
  Play,
  ChevronDown
} from 'lucide-react';
import { AccessibilitySettings, GhanaianLanguage, TTSConfig } from '../types';
import { SUPPORTED_LANGUAGES } from '../data/languages';
import { audioEngine } from '../services/audioEngine';

interface TTSStudioViewProps {
  currentLanguage: GhanaianLanguage;
  onLanguageChange: (lang: GhanaianLanguage) => void;
  ttsConfig: TTSConfig;
  onTTSConfigChange: (newConfig: TTSConfig) => void;
  theme: AccessibilitySettings['theme'];
}

const SAMPLE_PRESETS: Record<GhanaianLanguage, string[]> = {
  'twi-asante': [
    'Akwaaba, me ma wo akye!',
    'Medase pa ara, me ho yɛ',
    'Waakye ne shito ne kosua',
    'Mepaakyɛw bue ɛpono no ma me'
  ],
  'twi-akuapem': [
    'Maakye, asomdwee nka wo',
    'Ɔkɔm de me, mepɛ nsu a mɛnom',
    'Bere aso sɛ menom aduru',
    'Meda wo ase paa, me ho yɛ'
  ],
  'fante': [
    'Me kyea wo, wo ho tse dɛn?',
    'Medaase pii, mepawkyɛw bra fie',
    'Ghana Jollof na nam yɛ dɛ papaapa'
  ],
  'ga': [
    'Minge Oyiwala donn, baa jogbaŋŋ!',
    'Nu fɛɔɔ ni manu, hejɔlɛ',
    'Awula nyoŋmɔ, teŋ tɛŋ oyɔɔ?'
  ],
  'ewe': [
    'Woezɔ! Ŋdi na wò nyuie',
    'Akpe na wò ŋutɔ, fafa le eme',
    'Tsi faafĩ mano, dɔ le wuyem'
  ],
  'dagbani': [
    'Desiba, alaafee bɛni suhudoo',
    'M-pua pam, n-bɔri kom ni n-nyu',
    'Marhaba, zaayuma viɛnyɛla'
  ]
};

const ALL_PRESET_PHRASES = new Set(Object.values(SAMPLE_PRESETS).flat());
const SPECIAL_CHARS = ['ɛ', 'ɔ', 'Ɛ', 'Ɔ', 'ŋ', 'ɣ', 'ɖ', 'ƒ', 'ʋ', 'ã', 'ẽ', 'õ'];

export const TTSStudioModal: React.FC<TTSStudioViewProps> = ({
  currentLanguage,
  ttsConfig,
  onTTSConfigChange,
  theme
}) => {
  const [inputText, setInputText] = useState(
    () => SAMPLE_PRESETS[currentLanguage]?.[0] || SAMPLE_PRESETS['twi-asante'][0]
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(false);

  const isYellow = theme === 'high-contrast-yellow';
  const langInfo =
    SUPPORTED_LANGUAGES.find(l => l.id === currentLanguage) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    setInputText(prev =>
      ALL_PRESET_PHRASES.has(prev) ? SAMPLE_PRESETS[currentLanguage][0] : prev
    );
  }, [currentLanguage]);

  useEffect(() => {
    return () => {
      audioEngine.stop();
    };
  }, []);

  const handleSpeak = async () => {
    setIsPlaying(true);
    await audioEngine.speak(inputText, currentLanguage, ttsConfig);
    setIsPlaying(false);
  };

  const handleStop = () => {
    audioEngine.stop();
    setIsPlaying(false);
  };

  const phoneticRepresentation = audioEngine.getPhoneticMapping(inputText, currentLanguage);

  return (
    <div className="max-w-3xl mx-auto space-y-6 py-2">
      {/* Minimal Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400 hc-muted">
            Voice Studio · {langInfo.name}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight mt-1">
            Type anything to speak.
          </h1>
        </div>
        <span className="text-xs font-semibold text-stone-400 hc-muted">
          {ttsConfig.engineMode === 'offline-formant'
            ? 'Offline Formant Synth'
            : 'Phonetic Speech Engine'}
        </span>
      </div>

      {/* Sculptural Typewriter Card */}
      <div
        className={`hc-panel rounded-[2rem] border p-6 sm:p-8 shadow-tactile space-y-6 ${
          isYellow
            ? 'bg-black border-2 border-yellow-400'
            : 'bg-white dark:bg-[#141513] border-stone-200/80 dark:border-white/[0.08]'
        }`}
      >
        <textarea
          rows={3}
          value={inputText}
          onChange={e => setInputText(e.target.value)}
          placeholder={`Write in ${langInfo.name}...`}
          className="w-full bg-transparent resize-none outline-none font-display text-2xl sm:text-3xl font-bold leading-snug tracking-tight placeholder:text-stone-300 dark:placeholder:text-stone-700"
        />

        {/* Whisper-light phonetic preview */}
        {inputText.trim() && (
          <div className="text-xs font-mono text-stone-400 dark:text-stone-500 hc-muted truncate">
            /{phoneticRepresentation}/
          </div>
        )}

        {/* Ghanaian Special Character Chips */}
        <div className="flex items-center flex-wrap gap-1.5 pt-2 border-t border-stone-200/70 dark:border-white/[0.08]">
          {SPECIAL_CHARS.map(ch => (
            <motion.button
              key={ch}
              whileTap={{ scale: 0.9 }}
              onClick={() => setInputText(prev => prev + ch)}
              className={`w-8 h-8 rounded-xl text-sm font-bold transition border ${
                isYellow
                  ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                  : 'bg-[#FAF8F4] dark:bg-white/[0.05] border-stone-200/80 dark:border-white/10 hover:border-emerald-600/50 text-stone-700 dark:text-stone-200'
              }`}
            >
              {ch}
            </motion.button>
          ))}
        </div>

        {/* Clean Action Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <button
            onClick={() => setShowControls(prev => !prev)}
            className={`inline-flex items-center gap-2 text-xs font-bold px-3.5 py-2 rounded-full border transition self-start ${
              isYellow
                ? 'border-yellow-400 text-yellow-300'
                : 'border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.06]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Voice Tuning</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                showControls ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div className="flex items-center gap-2">
            {isPlaying && (
              <motion.button
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleStop}
                className="px-4 py-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold inline-flex items-center gap-2"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Stop</span>
              </motion.button>
            )}
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => void handleSpeak()}
              disabled={isPlaying || !inputText.trim()}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-full font-bold text-sm sm:text-base shadow-md transition disabled:opacity-40 ${
                isYellow
                  ? 'bg-yellow-400 text-black'
                  : 'bg-[#065F46] hover:bg-[#054d39] dark:bg-emerald-400 dark:hover:bg-emerald-300 text-white dark:text-stone-950'
              }`}
            >
              {isPlaying ? (
                <Volume2 className="w-4 h-4 animate-pulse" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              <span>{isPlaying ? 'Speaking...' : 'Speak Aloud'}</span>
            </motion.button>
          </div>
        </div>

        {/* Progressive Disclosure: Voice Tuning Controls */}
        <AnimatePresence initial={false}>
          {showControls && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-stone-200/70 dark:border-white/[0.08]"
            >
              <div className="pt-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span>Speed</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {ttsConfig.speed.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="1.5"
                      step="0.05"
                      value={ttsConfig.speed}
                      onChange={e =>
                        onTTSConfigChange({ ...ttsConfig, speed: parseFloat(e.target.value) })
                      }
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span>Pitch</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {ttsConfig.pitch.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="1.6"
                      step="0.05"
                      value={ttsConfig.pitch}
                      onChange={e =>
                        onTTSConfigChange({ ...ttsConfig, pitch: parseFloat(e.target.value) })
                      }
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="text-xs font-bold text-stone-500 hc-muted block mb-1.5">
                      Voice Register
                    </span>
                    <div className="flex items-center gap-1 p-1 rounded-2xl bg-stone-100 dark:bg-white/[0.06]">
                      {(['female', 'male', 'child'] as const).map(gender => (
                        <button
                          key={gender}
                          onClick={() => onTTSConfigChange({ ...ttsConfig, voiceGender: gender })}
                          className={`flex-1 py-1.5 text-xs font-bold rounded-xl capitalize transition ${
                            ttsConfig.voiceGender === gender
                              ? isYellow
                                ? 'bg-yellow-400 text-black'
                                : 'bg-white dark:bg-[#141513] text-stone-900 dark:text-white shadow-sm'
                              : 'text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          {gender}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-bold text-stone-500 hc-muted block mb-1.5">
                      Synthesis Engine
                    </span>
                    <select
                      value={ttsConfig.engineMode}
                      onChange={e =>
                        onTTSConfigChange({
                          ...ttsConfig,
                          engineMode: e.target.value as TTSConfig['engineMode']
                        })
                      }
                      className="hc-input w-full text-xs font-bold bg-stone-100 dark:bg-white/[0.06] rounded-2xl px-3.5 py-2.5 outline-none"
                    >
                      <option value="browser-speech">Human Speech + Ghanaian Phonetics</option>
                      <option value="offline-formant">Offline Formant Synth (No OS Voices)</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1 text-xs font-medium">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ttsConfig.speakEnglishSubtitle ?? true}
                      onChange={e =>
                        onTTSConfigChange({
                          ...ttsConfig,
                          speakEnglishSubtitle: e.target.checked
                        })
                      }
                      className="w-4 h-4 rounded accent-emerald-700"
                    />
                    <span>Speak English translation alongside dialect</span>
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ttsConfig.repeatPhrase}
                      onChange={e =>
                        onTTSConfigChange({ ...ttsConfig, repeatPhrase: e.target.checked })
                      }
                      className="w-4 h-4 rounded accent-emerald-700"
                    />
                    <span>Repeat twice (noisy environments)</span>
                  </label>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Gentle Preset Suggestions */}
      <div className="space-y-2 px-1">
        <span className="text-[11px] font-bold uppercase tracking-widest text-stone-400 hc-muted">
          Quick Phrases in {langInfo.name}
        </span>
        <div className="flex items-center flex-wrap gap-2">
          {(SAMPLE_PRESETS[currentLanguage] || SAMPLE_PRESETS['twi-asante']).map((phrase, idx) => (
            <motion.button
              key={idx}
              whileTap={{ scale: 0.96 }}
              onClick={() => setInputText(phrase)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition ${
                isYellow
                  ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                  : 'bg-white/80 dark:bg-white/[0.04] border-stone-200/80 dark:border-white/[0.08] hover:border-emerald-600/40 text-stone-700 dark:text-stone-200'
              }`}
            >
              {phrase}
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
};
