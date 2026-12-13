import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  Square,
  Plus,
  Trash2,
  Download,
  Upload,
  Volume2,
  AlertCircle,
  CheckCircle2,
  X
} from 'lucide-react';
import { StandardIcon } from './StandardIcon';
import { AACCategory, AccessibilitySettings, GhanaianLanguage, CustomVoiceBankCard } from '../types';
import { AAC_CATEGORIES } from '../data/languages';
import { voiceBankingService } from '../services/voiceBanking';
import { audioEngine } from '../services/audioEngine';

interface VoiceBankingViewProps {
  currentLanguage: GhanaianLanguage;
  onCardAdded: () => void;
  theme: AccessibilitySettings['theme'];
}

const ICON_OPTIONS = [
  'star',
  'home',
  'heart',
  'map-pin',
  'credit-card',
  'utensils',
  'stethoscope',
  'users',
  'bus',
  'phone',
  'help-circle'
];

const ASSIGNABLE_CATEGORIES = AAC_CATEGORIES.filter(c => c.id !== 'all');

export const VoiceBankingModal: React.FC<VoiceBankingViewProps> = ({
  currentLanguage,
  onCardAdded,
  theme
}) => {
  const [cards, setCards] = useState<CustomVoiceBankCard[]>(() => voiceBankingService.getCards());
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [englishText, setEnglishText] = useState('');
  const [ghanaianText, setGhanaianText] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('star');
  const [selectedCategory, setSelectedCategory] = useState<AACCategory>('needs');
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  const isYellow = theme === 'high-contrast-yellow';

  const stopRecorderCleanup = useCallback(() => {
    if (mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      mediaRecorderRef.current = null;
    }
    setIsRecording(false);
  }, []);

  useEffect(() => {
    return () => {
      stopRecorderCleanup();
    };
  }, [stopRecorderCleanup]);

  const handleStartRecording = async () => {
    setFeedback(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        if (audioChunksRef.current.length === 0) return;
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => setRecordedAudioUrl(reader.result as string);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error('Recording error:', err);
      setFeedback({
        type: 'error',
        text: 'Could not access microphone. Please check browser permissions.'
      });
    }
  };

  const handleAddCard = () => {
    if (!ghanaianText.trim() || !englishText.trim()) {
      setFeedback({
        type: 'error',
        text: 'Please enter both a Ghanaian phrase and its English meaning.'
      });
      return;
    }

    const phrase = ghanaianText.trim();
    const translations: Record<GhanaianLanguage, string> = {
      'twi-asante': phrase,
      'twi-akuapem': phrase,
      'fante': phrase,
      'ga': phrase,
      'ewe': phrase,
      'dagbani': phrase
    };

    const result = voiceBankingService.addCard(
      englishText,
      translations,
      selectedIcon,
      recordedAudioUrl || undefined,
      selectedCategory
    );

    setCards(voiceBankingService.getCards());
    setEnglishText('');
    setGhanaianText('');
    setRecordedAudioUrl(null);
    setIsComposerOpen(false);
    onCardAdded();

    if (result.storageWarning) {
      setFeedback({ type: 'error', text: result.storageWarning });
    } else {
      setFeedback({
        type: 'success',
        text: recordedAudioUrl
          ? 'Saved with your recorded voice — tap it on the Board anytime.'
          : 'Custom phrase added to your Board.'
      });
    }
  };

  const handleDeleteCard = (id: string) => {
    voiceBankingService.deleteCard(id);
    setCards(voiceBankingService.getCards());
    onCardAdded();
  };

  const handleExportBackup = () => {
    const dataStr = voiceBankingService.exportBackup();
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yenkasa-voicebank-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ type: 'success', text: 'Backup downloaded.' });
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = voiceBankingService.importBackup(content);
      if (result.success) {
        setCards(voiceBankingService.getCards());
        onCardAdded();
        setFeedback({
          type: result.error ? 'error' : 'success',
          text: result.error || `Imported ${result.count} personal phrases.`
        });
      } else {
        setFeedback({ type: 'error', text: result.error || 'Import failed.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-2">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 px-1">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-purple-600 dark:text-purple-400 hc-muted">
            Personal Voice Archive
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight mt-1">
            Voice Bank
          </h1>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <input
            ref={importFileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFileChange}
            className="hidden"
          />
          <button
            onClick={() => importFileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border border-stone-200 dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/10 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>
          <button
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border border-stone-200 dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/10 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => setIsComposerOpen(prev => !prev)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold shadow-sm transition ${
              isYellow
                ? 'bg-yellow-400 text-black'
                : 'bg-[#171512] dark:bg-[#FAF8F4] text-[#FAF8F4] dark:text-[#141210]'
            }`}
          >
            {isComposerOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{isComposerOpen ? 'Close' : 'New Phrase'}</span>
          </motion.button>
        </div>
      </div>

      {/* Inline Feedback */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-semibold border ${
              feedback.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsible New Phrase Composer (Progressive Disclosure!) */}
      <AnimatePresence initial={false}>
        {isComposerOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -8 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="overflow-hidden"
          >
            <div
              className={`hc-panel rounded-[2rem] border p-6 shadow-tactile space-y-5 ${
                isYellow
                  ? 'bg-black border-2 border-yellow-400'
                  : 'bg-white dark:bg-[#141513] border-stone-200/80 dark:border-white/[0.08]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {ICON_OPTIONS.map(icon => (
                    <button
                      key={icon}
                      onClick={() => setSelectedIcon(icon)}
                      aria-label={`Select ${icon} icon`}
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center border transition shrink-0 ${
                        selectedIcon === icon
                          ? isYellow
                            ? 'bg-yellow-400 text-black border-yellow-200'
                            : 'bg-[#171512] dark:bg-stone-100 text-white dark:text-stone-950 border-transparent'
                          : 'border-stone-200/70 dark:border-white/10 text-stone-500 hover:text-stone-900 dark:hover:text-white'
                      }`}
                    >
                      <StandardIcon name={icon} className="w-4 h-4" />
                    </button>
                  ))}
                </div>

                <select
                  value={selectedCategory}
                  onChange={e => setSelectedCategory(e.target.value as AACCategory)}
                  className="hc-input text-xs font-bold bg-[#FAF8F4] dark:bg-white/[0.06] border border-stone-200 dark:border-white/10 rounded-full px-3.5 py-2 outline-none"
                >
                  {ASSIGNABLE_CATEGORIES.map(cat => (
                    <option key={cat.id} value={cat.id}>
                      {cat.englishName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <input
                  type="text"
                  value={ghanaianText}
                  onChange={e => setGhanaianText(e.target.value)}
                  placeholder="Ghanaian phrase (e.g. Me din de Kwame)"
                  className="hc-input px-4 py-3 rounded-2xl border border-stone-200 dark:border-white/10 bg-[#FAF8F4] dark:bg-white/[0.05] text-sm font-semibold outline-none focus:border-emerald-600"
                />
                <input
                  type="text"
                  value={englishText}
                  onChange={e => setEnglishText(e.target.value)}
                  placeholder="English meaning (e.g. My name is Kwame)"
                  className="hc-input px-4 py-3 rounded-2xl border border-stone-200 dark:border-white/10 bg-[#FAF8F4] dark:bg-white/[0.05] text-sm font-semibold outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex items-center flex-wrap gap-2.5">
                  {!isRecording ? (
                    <button
                      onClick={() => void handleStartRecording()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-purple-600/15 hover:bg-purple-600/20 text-purple-700 dark:text-purple-300 text-xs font-bold transition"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>{recordedAudioUrl ? 'Re-record Voice' : 'Record Own Voice'}</span>
                    </button>
                  ) : (
                    <button
                      onClick={stopRecorderCleanup}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-rose-600 text-white text-xs font-bold animate-pulse"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Stop Recording</span>
                    </button>
                  )}

                  {recordedAudioUrl && (
                    <audio src={recordedAudioUrl} controls className="h-8 w-44" />
                  )}
                </div>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={handleAddCard}
                  className={`inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold shadow-sm transition ${
                    isYellow
                      ? 'bg-yellow-400 text-black'
                      : 'bg-[#065F46] hover:bg-[#054d39] dark:bg-emerald-400 text-white dark:text-stone-950'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Save to Board</span>
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Airy Banked Phrases Gallery */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <AnimatePresence mode="popLayout">
          {cards.map((card, idx) => (
            <motion.div
              key={card.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30, delay: idx * 0.03 }}
              className={`hc-panel rounded-3xl border p-5 shadow-tactile flex items-center justify-between gap-4 ${
                isYellow
                  ? 'bg-black border-2 border-yellow-400'
                  : 'bg-white dark:bg-[#141513] border-stone-200/80 dark:border-white/[0.08]'
              }`}
            >
              <div className="flex items-center gap-4 min-w-0">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    isYellow
                      ? 'bg-yellow-400 text-black'
                      : 'bg-purple-500/15 text-purple-700 dark:text-purple-300'
                  }`}
                >
                  <StandardIcon name={card.icon} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-base sm:text-lg leading-snug truncate">
                    {card.translations[currentLanguage] || card.translations['twi-asante']}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-stone-400 hc-muted truncate mt-0.5">
                    {card.english}
                  </div>
                  {card.recordedAudioDataUrl && (
                    <span className="inline-flex items-center gap-1 mt-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      <Mic className="w-3 h-3" />
                      <span>Recorded voice active on Board</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {card.recordedAudioDataUrl && (
                  <button
                    onClick={() => void audioEngine.playAudioUrl(card.recordedAudioDataUrl!)}
                    className="p-2 rounded-full text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 transition"
                    title="Play voice clip"
                    aria-label={`Play clip for ${card.english}`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => handleDeleteCard(card.id)}
                  className="p-2 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-500/10 transition"
                  title="Delete phrase"
                  aria-label={`Delete ${card.english}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
