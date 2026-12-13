import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  Square,
  Volume2,
  Send,
  AlertCircle,
  RotateCcw,
  Loader2
} from 'lucide-react';
import { AccessibilitySettings, GhanaianLanguage, TTSConfig, DialogueMessage } from '../types';
import { SUPPORTED_LANGUAGES } from '../data/languages';
import { speechRepairASR } from '../services/speechRepairASR';
import { startWavCaptureSession, MicRecordingSession } from '../services/wavRecorder';
import { audioEngine } from '../services/audioEngine';

interface TwoWayBridgeViewProps {
  currentLanguage: GhanaianLanguage;
  ttsConfig: TTSConfig;
  theme: AccessibilitySettings['theme'];
}

const LOCALIZED_QUICK_REPLIES: Record<GhanaianLanguage, Array<{ text: string; eng: string }>> = {
  'twi-asante': [
    { text: 'Aane, medase', eng: 'Yes, thank you' },
    { text: 'Dabi, menpɛ saa', eng: 'No, not that' },
    { text: 'Me ho yɛ pa ara', eng: 'I am doing well' },
    { text: 'Ɛyɛ me ya wɔ ha', eng: 'It hurts right here' },
    { text: 'Mepaakyɛw boa me', eng: 'Please assist me' },
    { text: 'Mepɛ sɛ me kɔda', eng: 'I want to sleep' }
  ],
  'twi-akuapem': [
    { text: 'Yiw, meda wo ase', eng: 'Yes, thank you' },
    { text: 'Daabi, mempɛ saa', eng: 'No, not that' },
    { text: 'Me ho yɛ paa', eng: 'I am doing well' },
    { text: 'Ɛyɛ me yaw wɔ ha', eng: 'It hurts right here' },
    { text: 'Mepa wo kyɛw boa me', eng: 'Please assist me' },
    { text: 'Mepɛ sɛ mekɔda', eng: 'I want to sleep' }
  ],
  'fante': [
    { text: 'Nyew, medaase', eng: 'Yes, thank you' },
    { text: 'Oho, mempɛ dɛm', eng: 'No, not that' },
    { text: 'Me ho yɛ papaapa', eng: 'I am doing well' },
    { text: 'Ɔyɛ me yaw wɔ ha', eng: 'It hurts right here' },
    { text: 'Mepawkyɛw boa me', eng: 'Please assist me' },
    { text: 'Mepɛ dɛ mokɔda', eng: 'I want to sleep' }
  ],
  'ga': [
    { text: 'Hɛɛ, oyiwala donn', eng: 'Yes, thank you' },
    { text: 'Dabi, misumɔɔ nakai', eng: 'No, not that' },
    { text: 'Miyɛ jogbaŋŋ', eng: 'I am doing well' },
    { text: 'Biɛ eedɔmi', eng: 'It hurts right here' },
    { text: 'Ofaine waami', eng: 'Please assist me' },
    { text: 'Miitao mawɔ', eng: 'I want to sleep' }
  ],
  'ewe': [
    { text: 'Ɛ̃ɛ̃, akpe na wò', eng: 'Yes, thank you' },
    { text: 'Ao, nyemedi ema o', eng: 'No, not that' },
    { text: 'Meli nyuie ŋutɔ', eng: 'I am doing well' },
    { text: 'Afisia le veyem', eng: 'It hurts right here' },
    { text: 'Meɖekuku kpe ɖe ŋunye', eng: 'Please assist me' },
    { text: 'Medi be mamlɔ anyi', eng: 'I want to sleep' }
  ],
  'dagbani': [
    { text: 'Iyi, m-pua pam', eng: 'Yes, thank you' },
    { text: 'A-a, n je lala', eng: 'No, not that' },
    { text: 'Alaafee bɛni pam', eng: 'I am doing well' },
    { text: 'Kpe dɔrimi', eng: 'It hurts right here' },
    { text: 'M-bɔri mi, sɔŋ mi', eng: 'Please assist me' },
    { text: 'M-bɔri ni n-gbihim', eng: 'I want to sleep' }
  ]
};

const STARTER_DIALOGUES: Record<GhanaianLanguage, [string, string]> = {
  'twi-asante': [
    'Wo ho te sɛn nnɛ? Wopɛ aduane anaa nsuo?',
    'Me ti pae me kakra, mepɛ nsuo nwunu'
  ],
  'twi-akuapem': [
    'Wo ho te dɛn nnɛ? Wopɛ aduan anaa nsu?',
    'Me ti yɛ me yaw kakra, mepɛ nsu nwunu'
  ],
  'fante': [
    'Wo ho tse dɛn ndɛ? Wopɛ edziban anaa nsu?',
    'Me tsir pae me kakra, mepɛ nsu nwun'
  ],
  'ga': [
    'Teŋ tɛŋ oyɔɔ ŋmɛnɛ? Ootao niyenii loo nu?',
    'Miyiitso eegbami fioo, miitao nu fɛɔɔ'
  ],
  'ewe': [
    'Aleke nte le wò me egbe? Èdi nuɖuɖu alo tsi?',
    'Ta le veyem vie, medi tsi faafĩ'
  ],
  'dagbani': [
    'Wula nyiri zuŋɔ? A bɔri bindirigu bee kom?',
    'N-zuɣu dɔrimi biɛla, m-bɔri kom maasim'
  ]
};

function createStarterMessages(lang: GhanaianLanguage): DialogueMessage[] {
  const [partnerText, userText] = STARTER_DIALOGUES[lang] || STARTER_DIALOGUES['twi-asante'];
  return [
    {
      id: `starter-1-${lang}`,
      sender: 'partner',
      senderName: 'Caregiver / Partner',
      textGhanaian: partnerText,
      textEnglish: 'How are you feeling today? Do you want food or water?',
      language: lang,
      timestamp: 'Sample'
    },
    {
      id: `starter-2-${lang}`,
      sender: 'impaired-user',
      senderName: 'You',
      textGhanaian: userText,
      textEnglish: 'I have a slight headache, I need cold water',
      language: lang,
      timestamp: 'Sample',
      audioGenerated: true
    }
  ];
}

export const TwoWayBridgeModal: React.FC<TwoWayBridgeViewProps> = ({
  currentLanguage,
  ttsConfig,
  theme
}) => {
  const [messages, setMessages] = useState<DialogueMessage[]>(() =>
    createStarterMessages(currentLanguage)
  );
  const [partnerInput, setPartnerInput] = useState('');
  const [userInput, setUserInput] = useState('');
  const [partnerListenLang, setPartnerListenLang] = useState<'local' | 'en-gh'>('local');
  const [isPartnerRecording, setIsPartnerRecording] = useState(false);
  const [isTranscribingPartner, setIsTranscribingPartner] = useState(false);
  const [partnerError, setPartnerError] = useState<string | null>(null);

  const partnerSessionRef = useRef<MicRecordingSession | null>(null);
  const browserFallbackStopRef = useRef<(() => void) | null>(null);
  const asrAbortRef = useRef<AbortController | null>(null);
  const streamEndRef = useRef<HTMLDivElement | null>(null);

  const isYellow = theme === 'high-contrast-yellow';
  const langName =
    SUPPORTED_LANGUAGES.find(l => l.id === currentLanguage)?.name || 'Asante Twi';

  const quickUserReplies = useMemo(
    () => LOCALIZED_QUICK_REPLIES[currentLanguage] || LOCALIZED_QUICK_REPLIES['twi-asante'],
    [currentLanguage]
  );

  const abortPartnerCapture = useCallback(() => {
    partnerSessionRef.current?.abort();
    partnerSessionRef.current = null;
    browserFallbackStopRef.current?.();
    browserFallbackStopRef.current = null;
    asrAbortRef.current?.abort();
    asrAbortRef.current = null;
    setIsPartnerRecording(false);
    setIsTranscribingPartner(false);
  }, []);

  useEffect(() => {
    return () => {
      abortPartnerCapture();
    };
  }, [abortPartnerCapture]);

  useEffect(() => {
    setMessages(prev => {
      const onlyStarters = prev.every(m => m.id.startsWith('starter-'));
      return onlyStarters ? createStarterMessages(currentLanguage) : prev;
    });
  }, [currentLanguage]);

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSendUserMessage = (text: string, english = '') => {
    if (!text.trim()) return;

    const newMsg: DialogueMessage = {
      id: `${Date.now()}`,
      sender: 'impaired-user',
      senderName: 'You',
      textGhanaian: text.trim(),
      textEnglish: english || text.trim(),
      language: currentLanguage,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      audioGenerated: true
    };

    setMessages(prev => [...prev, newMsg]);
    setUserInput('');
    void audioEngine.speak(text.trim(), currentLanguage, ttsConfig, english || undefined);
  };

  const handleSendPartnerMessage = useCallback(
    (text: string, labelSuffix = '') => {
      if (!text.trim()) return;

      const newMsg: DialogueMessage = {
        id: `${Date.now()}`,
        sender: 'partner',
        senderName: labelSuffix ? `Partner (${labelSuffix})` : 'Partner',
        textGhanaian: text.trim(),
        textEnglish: text.trim(),
        language: currentLanguage,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, newMsg]);
      setPartnerInput('');
      setPartnerError(null);
    },
    [currentLanguage]
  );

  /**
   * Toggle Partner Mic:
   * - Tap 1: starts clean cross-browser 16 kHz WAV recording (works on Chrome, Safari, Firefox, mobile)
   * - Tap 2: sends WAV to /api/asr for native Ghanaian / English transcription (with offline fallback!)
   */
  const handleTogglePartnerListen = async () => {
    if (isTranscribingPartner) return;

    // If browser fallback STT is active, stop it cleanly
    if (browserFallbackStopRef.current) {
      browserFallbackStopRef.current();
      browserFallbackStopRef.current = null;
      setIsPartnerRecording(false);
      return;
    }

    // If currently recording WAV, stop & transcribe via /api/asr
    if (isPartnerRecording && partnerSessionRef.current) {
      const session = partnerSessionRef.current;
      partnerSessionRef.current = null;
      setIsPartnerRecording(false);
      setIsTranscribingPartner(true);

      try {
        const wavBlob = await session.stop();
        const controller = new AbortController();
        asrAbortRef.current = controller;

        const targetLang = partnerListenLang === 'en-gh' ? 'en-gh' : currentLanguage;
        const result = await speechRepairASR.transcribeAudio(
          wavBlob,
          targetLang,
          controller.signal
        );

        if (controller.signal.aborted) return;

        if (result && result.text) {
          const badge =
            result.provider === 'khaya-asr'
              ? 'Khaya ASR'
              : result.provider === 'abena-asr'
              ? 'Ghanaian ASR'
              : 'Whisper ASR';
          handleSendPartnerMessage(result.text, badge);
        } else {
          setPartnerError(
            'Could not transcribe audio online. You can type the partner message or tap Mic again for offline browser dictation.'
          );
        }
      } catch (err) {
        console.error('Partner transcription failed:', err);
        setPartnerError('Could not process partner recording. Please try again or type.');
      } finally {
        asrAbortRef.current = null;
        setIsTranscribingPartner(false);
      }
      return;
    }

    setPartnerError(null);

    // If offline, fall back straight to browser SpeechRecognition if available
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsPartnerRecording(true);
      browserFallbackStopRef.current = speechRepairASR.listenPartnerSpeechFallback(
        transcript => {
          handleSendPartnerMessage(transcript, 'Offline STT');
          browserFallbackStopRef.current = null;
          setIsPartnerRecording(false);
        },
        err => {
          setPartnerError(err);
          browserFallbackStopRef.current = null;
          setIsPartnerRecording(false);
        },
        () => {
          browserFallbackStopRef.current = null;
          setIsPartnerRecording(false);
        }
      );
      return;
    }

    // Online: start universal 16 kHz WAV capture for native Ghanaian ASR
    try {
      const session = await startWavCaptureSession();
      partnerSessionRef.current = session;
      setIsPartnerRecording(true);
    } catch (err) {
      console.error('Partner mic access failed:', err);
      setPartnerError('Microphone permission denied or unavailable. Type partner messages instead.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 py-2">
      {/* Calm Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400 hc-muted">
            Two-Way Bridge · {langName} ASR
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight mt-1">
            Live conversation.
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {/* Partner ASR language switcher (Ghanaian Dialect vs Ghanaian English) */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-stone-200/70 dark:bg-white/[0.06] text-[11px] font-bold">
            <button
              onClick={() => setPartnerListenLang('local')}
              className={`px-3 py-1 rounded-full transition ${
                partnerListenLang === 'local'
                  ? isYellow
                    ? 'bg-yellow-400 text-black'
                    : 'bg-white dark:bg-[#141513] text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              {langName}
            </button>
            <button
              onClick={() => setPartnerListenLang('en-gh')}
              className={`px-3 py-1 rounded-full transition ${
                partnerListenLang === 'en-gh'
                  ? isYellow
                    ? 'bg-yellow-400 text-black'
                    : 'bg-white dark:bg-[#141513] text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              English
            </button>
          </div>

          <button
            onClick={() => {
              setMessages(createStarterMessages(currentLanguage));
              setPartnerError(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-stone-900 dark:hover:text-white px-3 py-1.5 rounded-full hover:bg-stone-200/60 dark:hover:bg-white/10 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main Conversation Container */}
      <div
        className={`hc-panel rounded-[2rem] border shadow-tactile overflow-hidden flex flex-col ${
          isYellow
            ? 'bg-black border-2 border-yellow-400'
            : 'bg-white dark:bg-[#141513] border-stone-200/80 dark:border-white/[0.08]'
        }`}
      >
        {/* Oversized Readable Stream */}
        <div className="p-5 sm:p-7 space-y-5 min-h-[300px] max-h-[48vh] overflow-y-auto">
          <AnimatePresence initial={false}>
            {messages.map(msg => {
              const isUser = msg.sender === 'impaired-user';
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[11px] font-semibold text-stone-400 hc-muted mb-1.5 px-1">
                    {msg.senderName} · {msg.timestamp}
                  </span>

                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-3xl px-5 py-4 ${
                      isUser
                        ? isYellow
                          ? 'bg-yellow-400 text-black rounded-br-md'
                          : 'bg-[#065F46] dark:bg-emerald-500 text-white dark:text-stone-950 rounded-br-md'
                        : isYellow
                        ? 'bg-black border-2 border-yellow-400 text-yellow-300 rounded-bl-md'
                        : 'bg-[#FAF8F4] dark:bg-white/[0.06] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] rounded-bl-md'
                    }`}
                  >
                    <div className="font-display text-lg sm:text-xl font-bold leading-snug">
                      {msg.textGhanaian}
                    </div>
                    {msg.textEnglish && msg.textEnglish !== msg.textGhanaian && (
                      <div className="text-xs opacity-75 mt-1 font-medium">{msg.textEnglish}</div>
                    )}
                    <div className="mt-2.5 flex justify-end">
                      <button
                        onClick={() =>
                          void audioEngine.speak(
                            msg.textGhanaian,
                            msg.language || currentLanguage,
                            ttsConfig,
                            msg.textEnglish !== msg.textGhanaian ? msg.textEnglish : undefined
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-bold opacity-80 hover:opacity-100 transition"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Hear</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
          <div ref={streamEndRef} />
        </div>

        {/* Localized Quick Replies */}
        <div className="px-5 py-3 border-t border-stone-200/70 dark:border-white/[0.08] bg-[#FAF8F4]/70 dark:bg-white/[0.02]">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {quickUserReplies.map((reply, idx) => (
              <motion.button
                key={idx}
                whileTap={{ scale: 0.95 }}
                onClick={() => handleSendUserMessage(reply.text, reply.eng)}
                title={reply.eng}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                  isYellow
                    ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                    : 'bg-white dark:bg-[#1A1B19] border-stone-200/90 dark:border-white/10 hover:border-emerald-600/50 text-stone-800 dark:text-stone-200'
                }`}
              >
                {reply.text}
              </motion.button>
            ))}
          </div>
        </div>

        {/* Partner ASR Inline Error */}
        {partnerError && (
          <div className="px-5 pt-3">
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{partnerError}</span>
            </div>
          </div>
        )}

        {/* Unified Dual Input Bar */}
        <div className="p-4 sm:p-5 border-t border-stone-200/70 dark:border-white/[0.08] grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* User Speak Input */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={userInput}
              onChange={e => setUserInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSendUserMessage(userInput)}
              placeholder="Your reply (speaks aloud)..."
              className="hc-input flex-1 px-4 py-2.5 rounded-full border border-stone-200 dark:border-white/10 bg-[#FAF8F4] dark:bg-white/[0.05] text-sm font-medium outline-none focus:border-emerald-600"
            />
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={() => handleSendUserMessage(userInput)}
              disabled={!userInput.trim()}
              aria-label="Send and speak your reply"
              className={`p-2.5 rounded-full transition disabled:opacity-35 ${
                isYellow
                  ? 'bg-yellow-400 text-black'
                  : 'bg-[#065F46] dark:bg-emerald-400 text-white dark:text-stone-950'
              }`}
            >
              <Send className="w-4 h-4" />
            </motion.button>
          </div>

          {/* Partner Mic (Ghanaian Neural ASR) + Text Fallback */}
          <div className="flex items-center gap-2">
            <motion.button
              whileTap={{ scale: 0.92 }}
              disabled={isTranscribingPartner}
              onClick={() => void handleTogglePartnerListen()}
              title={
                isTranscribingPartner
                  ? 'Transcribing partner speech...'
                  : isPartnerRecording
                  ? 'Stop recording and transcribe'
                  : `Record partner speaking ${partnerListenLang === 'en-gh' ? 'English' : langName}`
              }
              aria-label={isPartnerRecording ? 'Stop partner recording' : 'Record partner speech'}
              className={`p-2.5 rounded-full text-white transition shrink-0 ${
                isTranscribingPartner
                  ? 'bg-amber-600'
                  : isPartnerRecording
                  ? 'bg-rose-600 animate-pulse'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {isTranscribingPartner ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPartnerRecording ? (
                <Square className="w-4 h-4 fill-current" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </motion.button>
            <input
              type="text"
              value={partnerInput}
              onChange={e => setPartnerInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSendPartnerMessage(partnerInput)}
              placeholder={
                isTranscribingPartner
                  ? 'Transcribing Ghanaian speech…'
                  : isPartnerRecording
                  ? 'Recording — tap Stop to transcribe…'
                  : `Partner speaks ${partnerListenLang === 'en-gh' ? 'English' : langName} or types...`
              }
              className="hc-input flex-1 px-4 py-2.5 rounded-full border border-stone-200 dark:border-white/10 bg-[#FAF8F4] dark:bg-white/[0.05] text-sm font-medium outline-none focus:border-indigo-500"
            />
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={() => handleSendPartnerMessage(partnerInput)}
              disabled={!partnerInput.trim()}
              aria-label="Send partner message"
              className="p-2.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-35"
            >
              <Send className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
};
