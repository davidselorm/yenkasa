import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Volume2,
  Square,
  SlidersHorizontal,
  Play,
  ChevronDown,
  DownloadCloud,
  Trash2,
  Loader2,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { AccessibilitySettings, GhanaianLanguage, NativeVoiceId, TTSConfig } from '../types';
import { SUPPORTED_LANGUAGES } from '../data/languages';
import {
  audioEngine,
  NATIVE_VOICE_OPTIONS,
  PackDownloadProgress,
  ServerTTSStatus
} from '../services/audioEngine';
import { neuralAudioCache } from '../services/audioCache';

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
  const [serverStatus, setServerStatus] = useState<ServerTTSStatus | null>(null);
  const [cacheStats, setCacheStats] = useState<{ count: number; totalBytes: number }>({
    count: 0,
    totalBytes: 0
  });
  const [packProgress, setPackProgress] = useState<PackDownloadProgress | null>(null);
  const [packDone, setPackDone] = useState(false);

  const isYellow = theme === 'high-contrast-yellow';
  const langInfo =
    SUPPORTED_LANGUAGES.find(l => l.id === currentLanguage) || SUPPORTED_LANGUAGES[0];

  const matchingVoices = useMemo(
    () => NATIVE_VOICE_OPTIONS.filter(v => v.languages.includes(currentLanguage)),
    [currentLanguage]
  );

  const refreshCacheStats = async () => {
    const stats = await neuralAudioCache.getStats();
    setCacheStats(stats);
  };

  useEffect(() => {
    void audioEngine.getServerStatus().then(setServerStatus);
    void refreshCacheStats();
  }, []);

  useEffect(() => {
    setInputText(prev =>
      ALL_PRESET_PHRASES.has(prev) ? SAMPLE_PRESETS[currentLanguage][0] : prev
    );
    setPackDone(false);
  }, [currentLanguage]);

  useEffect(() => {
    return () => {
      audioEngine.stop();
      audioEngine.cancelLanguagePackDownload();
    };
  }, []);

  const handleSpeak = async () => {
    setIsPlaying(true);
    await audioEngine.speak(inputText, currentLanguage, ttsConfig);
    setIsPlaying(false);
    void refreshCacheStats();
  };

  const handleStop = () => {
    audioEngine.stop();
    setIsPlaying(false);
  };

  const handleDownloadOfflinePack = async () => {
    setPackDone(false);
    setPackProgress({ completed: 0, total: 37, currentPhrase: 'Preparing...' });
    const res = await audioEngine.downloadLanguagePack(currentLanguage, ttsConfig, p => {
      setPackProgress(p);
    });
    setPackProgress(null);
    if (!res.cancelled) {
      setPackDone(true);
    }
    void refreshCacheStats();
  };

  const handleClearCache = async () => {
    await neuralAudioCache.clear();
    setPackDone(false);
    void refreshCacheStats();
  };

  const engineBadge =
    ttsConfig.engineMode === 'ghana-neural'
      ? serverStatus?.khayaConfigured
        ? 'Khaya Native Studio (6 Dialects)'
        : 'Native Ghanaian Neural'
      : ttsConfig.engineMode === 'offline-formant'
      ? 'Offline Formant Synth'
      : 'Browser Speech Fallback';

  const needsKhayaForDedicatedVoice =
    ttsConfig.engineMode === 'ghana-neural' &&
    !serverStatus?.khayaConfigured &&
    (currentLanguage === 'ga' || currentLanguage === 'dagbani');

  return (
    <div className="max-w-3xl mx-auto space-y-6 py-2">
      {/* Minimal Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400 hc-muted">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Voice Studio · {langInfo.name}</span>
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight mt-1">
            Type anything to speak.
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-emerald-600/10 text-emerald-800 dark:text-emerald-300 self-start sm:self-auto">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>{engineBadge}</span>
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
            <span>Voice &amp; Offline Pack</span>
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
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              <span>{isPlaying ? 'Voicing...' : 'Speak Aloud'}</span>
            </motion.button>
          </div>
        </div>

        {/* Progressive Disclosure: Native Speaker, Quality, & Offline Pack */}
        <AnimatePresence initial={false}>
          {showControls && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-stone-200/70 dark:border-white/[0.08]"
            >
              <div className="pt-5 space-y-5">
                {/* Engine & Native Speaker */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="text-xs font-bold text-stone-500 hc-muted block mb-1.5">
                      Voice Engine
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
                      <option value="ghana-neural">Native Ghanaian Neural (Recommended)</option>
                      <option value="browser-speech">Instant Browser Speech (Fallback)</option>
                      <option value="offline-formant">Offline Formant Synth (No OS Voices)</option>
                    </select>
                  </div>

                  {ttsConfig.engineMode === 'ghana-neural' ? (
                    <div>
                      <span className="text-xs font-bold text-stone-500 hc-muted block mb-1.5">
                        Native Ghanaian Speaker
                      </span>
                      <select
                        value={ttsConfig.nativeVoice}
                        onChange={e =>
                          onTTSConfigChange({
                            ...ttsConfig,
                            nativeVoice: e.target.value as NativeVoiceId
                          })
                        }
                        className="hc-input w-full text-xs font-bold bg-stone-100 dark:bg-white/[0.06] rounded-2xl px-3.5 py-2.5 outline-none"
                      >
                        {matchingVoices.map(v => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <span className="text-xs font-bold text-stone-500 hc-muted block mb-1.5">
                        Voice Register
                      </span>
                      <div className="flex items-center gap-1 p-1 rounded-2xl bg-stone-100 dark:bg-white/[0.06]">
                        {(['female', 'male', 'child'] as const).map(gender => (
                          <button
                            key={gender}
                            onClick={() =>
                              onTTSConfigChange({ ...ttsConfig, voiceGender: gender })
                            }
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
                  )}
                </div>

                {/* Quality & Speed */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span>Speaking Speed</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {ttsConfig.speed.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.7"
                      max="1.4"
                      step="0.05"
                      value={ttsConfig.speed}
                      onChange={e =>
                        onTTSConfigChange({ ...ttsConfig, speed: parseFloat(e.target.value) })
                      }
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>

                  {ttsConfig.engineMode === 'ghana-neural' && (
                    <div>
                      <span className="text-xs font-bold text-stone-500 hc-muted block mb-1.5">
                        Neural Quality Profile
                      </span>
                      <div className="flex items-center gap-1 p-1 rounded-2xl bg-stone-100 dark:bg-white/[0.06]">
                        {(
                          [
                            { id: 'fast', label: 'Fast Response' },
                            { id: 'studio', label: 'Studio 24kHz HD' }
                          ] as const
                        ).map(opt => (
                          <button
                            key={opt.id}
                            onClick={() =>
                              onTTSConfigChange({ ...ttsConfig, voiceQuality: opt.id })
                            }
                            className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition ${
                              ttsConfig.voiceQuality === opt.id
                                ? isYellow
                                  ? 'bg-yellow-400 text-black'
                                  : 'bg-white dark:bg-[#141513] text-stone-900 dark:text-white shadow-sm'
                                : 'text-stone-500 dark:text-stone-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Transparent note for Ga / Dagbani Khaya Studio upgrade */}
                {needsKhayaForDedicatedVoice && (
                  <p className="text-xs px-3.5 py-2.5 rounded-2xl bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20 leading-relaxed">
                    <strong>{langInfo.name}</strong> is currently using a Ghanaian Kwa neural voice. Add a{' '}
                    <code className="font-mono font-bold">KHAYA_API_KEY</code> environment variable in Vercel to activate Khaya AI&rsquo;s dedicated native {langInfo.name} studio model automatically.
                  </p>
                )}

                {/* Toggles */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1 text-xs font-medium">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ttsConfig.speakEnglishSubtitle ?? false}
                      onChange={e =>
                        onTTSConfigChange({
                          ...ttsConfig,
                          speakEnglishSubtitle: e.target.checked
                        })
                      }
                      className="w-4 h-4 rounded accent-emerald-700"
                    />
                    <span>Follow with Ghanaian-accented English meaning</span>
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
                    <span>Repeat twice</span>
                  </label>
                </div>

                {/* Offline Native Voice Pack Downloader */}
                {ttsConfig.engineMode === 'ghana-neural' && (
                  <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold">
                          Instant Offline Voice Cache ({cacheStats.count} clips ·{' '}
                          {(cacheStats.totalBytes / (1024 * 1024)).toFixed(1)} MB)
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 hc-muted">
                          Pre-download all 37 {langInfo.name} board cards for instant 0ms offline playback
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {packProgress ? (
                          <button
                            onClick={() => audioEngine.cancelLanguagePackDownload()}
                            className="px-3.5 py-2 rounded-full bg-rose-600 text-white text-xs font-bold"
                          >
                            Cancel
                          </button>
                        ) : (
                          <button
                            onClick={() => void handleDownloadOfflinePack()}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition ${
                              isYellow
                                ? 'bg-yellow-400 text-black'
                                : 'bg-[#171512] dark:bg-stone-100 text-white dark:text-stone-950'
                            }`}
                          >
                            <DownloadCloud className="w-3.5 h-3.5" />
                            <span>Cache {langInfo.name}</span>
                          </button>
                        )}
                        {cacheStats.count > 0 && !packProgress && (
                          <button
                            onClick={() => void handleClearCache()}
                            className="p-2 rounded-full text-stone-400 hover:text-rose-600 transition"
                            title="Clear cached audio clips"
                            aria-label="Clear cached audio clips"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {packProgress && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[11px] font-semibold">
                          <span className="truncate max-w-[240px]">
                            Caching: {packProgress.currentPhrase}
                          </span>
                          <span className="font-mono">
                            {packProgress.completed}/{packProgress.total}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
                          <motion.div
                            className="h-full bg-emerald-600 dark:bg-emerald-400"
                            animate={{
                              width: `${Math.round(
                                (packProgress.completed / Math.max(1, packProgress.total)) * 100
                              )}%`
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {packDone && (
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>All {langInfo.name} board phrases cached for instant offline speech!</span>
                      </div>
                    )}
                  </div>
                )}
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
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition ${
                isYellow
                  ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                  : 'bg-white/80 dark:bg-white/[0.04] border-stone-200/80 dark:border-white/[0.08] hover:border-emerald-600/40 text-stone-700 dark:text-stone-200'
              }`}
            >
              <Volume2 className="w-3 h-3 opacity-50" />
              <span>{phrase}</span>
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
};
