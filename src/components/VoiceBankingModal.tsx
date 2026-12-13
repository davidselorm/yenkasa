import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Mic,
  Square,
  Plus,
  Trash2,
  BookmarkCheck,
  Download,
  Upload,
  Sparkles,
  Volume2,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { StandardIcon } from './StandardIcon';
import { AACCategory, GhanaianLanguage, CustomVoiceBankCard } from '../types';
import { AAC_CATEGORIES } from '../data/languages';
import { voiceBankingService } from '../services/voiceBanking';
import { audioEngine } from '../services/audioEngine';

interface VoiceBankingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLanguage: GhanaianLanguage;
  onCardAdded: () => void;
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

export const VoiceBankingModal: React.FC<VoiceBankingModalProps> = ({
  isOpen,
  onClose,
  currentLanguage,
  onCardAdded
}) => {
  const [cards, setCards] = useState<CustomVoiceBankCard[]>(() => voiceBankingService.getCards());
  const [englishText, setEnglishText] = useState('');
  const [ghanaianText, setGhanaianText] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('star');
  const [selectedCategory, setSelectedCategory] = useState<AACCategory>('needs');
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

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

  // Stop microphone recording cleanly if modal closes or unmounts
  useEffect(() => {
    if (!isOpen) {
      stopRecorderCleanup();
    }
    return () => {
      stopRecorderCleanup();
    };
  }, [isOpen, stopRecorderCleanup]);

  // Start voice banking recording
  const handleStartRecording = async () => {
    setFeedback(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        if (audioChunksRef.current.length === 0) return;
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          setRecordedAudioUrl(reader.result as string);
        };
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error('Recording error:', err);
      setFeedback({
        type: 'error',
        text: 'Could not access microphone for voice banking. Please check browser permissions.'
      });
    }
  };

  const handleStopRecording = () => {
    stopRecorderCleanup();
  };

  const handleAddCard = () => {
    if (!ghanaianText.trim() || !englishText.trim()) {
      setFeedback({
        type: 'error',
        text: 'Please enter both the Ghanaian phrase and its English meaning.'
      });
      return;
    }

    const trimmedGhanaian = ghanaianText.trim();
    const translations: Record<GhanaianLanguage, string> = {
      'twi-asante': trimmedGhanaian,
      'twi-akuapem': trimmedGhanaian,
      'fante': trimmedGhanaian,
      'ga': trimmedGhanaian,
      'ewe': trimmedGhanaian,
      'dagbani': trimmedGhanaian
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
    onCardAdded();

    if (result.storageWarning) {
      setFeedback({ type: 'error', text: result.storageWarning });
    } else {
      setFeedback({
        type: 'success',
        text: recordedAudioUrl
          ? 'Saved to AAC board! Tapping this card will play your recorded voice clip.'
          : 'Custom phrase saved to your AAC board.'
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
    setFeedback({ type: 'success', text: 'Voice Bank JSON backup downloaded.' });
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
          text: result.error || `Imported ${result.count} custom cards successfully.`
        });
      } else {
        setFeedback({
          type: 'error',
          text: result.error || 'Failed to import backup file.'
        });
      }
    };
    reader.onerror = () => {
      setFeedback({ type: 'error', text: 'Could not read the selected file.' });
    };
    reader.readAsText(file);
    // Reset file input so selecting the same file again still triggers onChange
    e.target.value = '';
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div className="hc-modal relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="hc-surface flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-600 flex items-center justify-center text-white">
              <BookmarkCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>Ghanaian Voice Banking &amp; Custom AAC</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                  Preservation
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bank personal phrases or family voices — recorded clips play directly from your AAC board
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close Voice Banking"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Inline Feedback Banner */}
          {feedback && (
            <div
              className={`flex items-start gap-2 p-3 rounded-xl text-xs font-semibold border ${
                feedback.type === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Add New Phrase Form */}
          <div className="hc-surface p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <span>Record &amp; Add Custom Ghanaian AAC Phrase</span>
            </h3>

            {/* Icon & Category Picker */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 shrink-0">Icon:</span>
                <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
                  {ICON_OPTIONS.map(icon => (
                    <button
                      key={icon}
                      onClick={() => setSelectedIcon(icon)}
                      aria-label={`Select ${icon} icon`}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center border transition shrink-0 ${
                        selectedIcon === icon
                          ? 'border-purple-600 bg-white dark:bg-slate-800 scale-110 shadow-sm text-purple-600'
                          : 'border-transparent text-slate-500 hover:bg-purple-100 dark:hover:bg-purple-900/40'
                      }`}
                    >
                      <StandardIcon name={icon} className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <label className="text-xs font-semibold text-slate-500">Category:</label>
                <select
                  value={selectedCategory}
                  onChange={e => setSelectedCategory(e.target.value as AACCategory)}
                  className="hc-input text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5"
                >
                  {ASSIGNABLE_CATEGORIES.map(cat => (
                    <option key={cat.id} value={cat.id}>
                      {cat.englishName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500 block mb-1">
                  Ghanaian Phrase (e.g. Twi/Ga/Ewe/Dagbani):
                </label>
                <input
                  type="text"
                  value={ghanaianText}
                  onChange={e => setGhanaianText(e.target.value)}
                  placeholder="e.g. Me din de Kwame"
                  className="hc-input w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 block mb-1">
                  English Meaning / Translation:
                </label>
                <input
                  type="text"
                  value={englishText}
                  onChange={e => setEnglishText(e.target.value)}
                  placeholder="e.g. My name is Kwame"
                  className="hc-input w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>

            {/* Optional Voice Banking Audio Recording */}
            <div className="flex items-center justify-between flex-wrap gap-3 pt-1">
              <div className="flex items-center flex-wrap gap-2">
                {!isRecording ? (
                  <button
                    onClick={() => void handleStartRecording()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm transition"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>{recordedAudioUrl ? 'Re-record Voice Clip' : 'Record Authentic Voice Clip'}</span>
                  </button>
                ) : (
                  <button
                    onClick={handleStopRecording}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold animate-pulse shadow-sm transition"
                  >
                    <Square className="w-3.5 h-3.5 fill-white" />
                    <span>Stop Recording</span>
                  </button>
                )}

                {recordedAudioUrl && (
                  <audio src={recordedAudioUrl} controls className="h-8 w-44" />
                )}
              </div>

              <button
                onClick={handleAddCard}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-extrabold shadow transition active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Save to Board</span>
              </button>
            </div>
          </div>

          {/* List of Custom Voice Bank Cards */}
          <div className="space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Your Saved Custom Cards ({cards.length}):
              </span>

              <div className="flex items-center gap-3">
                <input
                  ref={importFileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFileChange}
                  className="hidden"
                />
                <button
                  onClick={() => importFileInputRef.current?.click()}
                  className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import JSON</span>
                </button>
                <button
                  onClick={handleExportBackup}
                  className="flex items-center gap-1 text-xs font-semibold text-purple-600 hover:text-purple-700 dark:text-purple-400"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {cards.map(c => (
                <div
                  key={c.id}
                  className="hc-surface flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <StandardIcon
                      name={c.icon}
                      className="w-6 h-6 text-purple-600 dark:text-purple-300 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {c.translations[currentLanguage] || c.translations['twi-asante']}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {c.english}
                      </div>
                      {c.recordedAudioDataUrl && (
                        <span className="inline-flex items-center gap-1 mt-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          <Mic className="w-2.5 h-2.5" />
                          <span>Voice clip active on board</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {c.recordedAudioDataUrl && (
                      <button
                        onClick={() => void audioEngine.playAudioUrl(c.recordedAudioDataUrl!)}
                        className="p-1.5 rounded-lg text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950 transition"
                        title="Play recorded clip"
                        aria-label={`Play recorded clip for ${c.english}`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteCard(c.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 transition"
                      title="Delete card"
                      aria-label={`Delete ${c.english}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
