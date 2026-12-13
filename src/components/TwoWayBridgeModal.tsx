import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  Mic,
  MicOff,
  Volume2,
  Send,
  HeartHandshake,
  AlertCircle,
  RotateCcw
} from 'lucide-react';
import { GhanaianLanguage, TTSConfig, DialogueMessage } from '../types';
import { speechRepairASR } from '../services/speechRepairASR';
import { audioEngine } from '../services/audioEngine';

interface TwoWayBridgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLanguage: GhanaianLanguage;
  ttsConfig: TTSConfig;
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
      senderName: 'Caregiver / Doctor',
      textGhanaian: partnerText,
      textEnglish: 'How are you feeling today? Do you want food or water?',
      language: lang,
      timestamp: 'Sample'
    },
    {
      id: `starter-2-${lang}`,
      sender: 'impaired-user',
      senderName: 'You (Assistive Voice)',
      textGhanaian: userText,
      textEnglish: 'I have a slight headache, I need cold water',
      language: lang,
      timestamp: 'Sample',
      audioGenerated: true
    }
  ];
}

export const TwoWayBridgeModal: React.FC<TwoWayBridgeModalProps> = ({
  isOpen,
  onClose,
  currentLanguage,
  ttsConfig
}) => {
  const [messages, setMessages] = useState<DialogueMessage[]>(() =>
    createStarterMessages(currentLanguage)
  );
  const [partnerInput, setPartnerInput] = useState('');
  const [userInput, setUserInput] = useState('');
  const [isPartnerListening, setIsPartnerListening] = useState(false);
  const [partnerError, setPartnerError] = useState<string | null>(null);

  const stopPartnerListeningRef = useRef<(() => void) | null>(null);
  const streamEndRef = useRef<HTMLDivElement | null>(null);

  const quickUserReplies = useMemo(
    () => LOCALIZED_QUICK_REPLIES[currentLanguage] || LOCALIZED_QUICK_REPLIES['twi-asante'],
    [currentLanguage]
  );

  const stopPartnerMic = useCallback(() => {
    if (stopPartnerListeningRef.current) {
      stopPartnerListeningRef.current();
      stopPartnerListeningRef.current = null;
    }
    setIsPartnerListening(false);
  }, []);

  // Stop partner SpeechRecognition whenever modal closes or unmounts
  useEffect(() => {
    if (!isOpen) {
      stopPartnerMic();
    }
    return () => {
      stopPartnerMic();
    };
  }, [isOpen, stopPartnerMic]);

  // Keep starter sample synced to selected language if user hasn't sent real messages yet
  useEffect(() => {
    setMessages(prev => {
      const onlyStarters = prev.every(m => m.id.startsWith('starter-'));
      return onlyStarters ? createStarterMessages(currentLanguage) : prev;
    });
  }, [currentLanguage]);

  // Scroll to newest message
  useEffect(() => {
    if (isOpen) {
      streamEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isOpen]);

  // Send message from Impaired User
  const handleSendUserMessage = (text: string, english = '') => {
    if (!text.trim()) return;

    const newMsg: DialogueMessage = {
      id: `${Date.now()}`,
      sender: 'impaired-user',
      senderName: 'You (Assistive Voice)',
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

  // Send message from Conversation Partner
  const handleSendPartnerMessage = (text: string) => {
    if (!text.trim()) return;

    const newMsg: DialogueMessage = {
      id: `${Date.now()}`,
      sender: 'partner',
      senderName: 'Partner / Caregiver',
      textGhanaian: text.trim(),
      textEnglish: text.trim(),
      language: currentLanguage,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, newMsg]);
    setPartnerInput('');
    setPartnerError(null);
  };

  // Listen to Partner via microphone ASR with real stop/cleanup
  const handleTogglePartnerListen = () => {
    if (isPartnerListening) {
      stopPartnerMic();
      return;
    }

    setPartnerError(null);
    setIsPartnerListening(true);
    stopPartnerListeningRef.current = speechRepairASR.listenPartnerSpeech(
      transcript => {
        handleSendPartnerMessage(transcript);
        stopPartnerListeningRef.current = null;
        setIsPartnerListening(false);
      },
      err => {
        setPartnerError(err);
        stopPartnerListeningRef.current = null;
        setIsPartnerListening(false);
      },
      () => {
        stopPartnerListeningRef.current = null;
        setIsPartnerListening(false);
      }
    );
  };

  const handleResetConversation = () => {
    setMessages(createStarterMessages(currentLanguage));
    setPartnerError(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div className="hc-modal relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="hc-surface flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>Two-Way Ghanaian Dialogue Bridge</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                  Real-time
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Connects speech-impaired individuals with nurses, family, market sellers, and doctors
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={handleResetConversation}
              title="Reset dialogue"
              aria-label="Reset dialogue"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              aria-label="Close Two-Way Bridge"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Dialogue Stream */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-slate-50/50 dark:bg-slate-950/30">
          {messages.map(msg => {
            const isUser = msg.sender === 'impaired-user';

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div className="text-[11px] font-bold text-slate-400 mb-1 px-1 flex items-center gap-1.5">
                  <span>{msg.senderName}</span>
                  <span>•</span>
                  <span>{msg.timestamp}</span>
                </div>

                <div
                  className={`max-w-[85%] sm:max-w-[75%] p-4 rounded-2xl shadow-sm ${
                    isUser
                      ? 'bg-gradient-to-tr from-emerald-600 to-teal-600 text-white rounded-br-none'
                      : 'hc-surface bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-none'
                  }`}
                >
                  <div className="text-base sm:text-lg font-black leading-snug">
                    {msg.textGhanaian}
                  </div>
                  {msg.textEnglish && msg.textEnglish !== msg.textGhanaian && (
                    <div
                      className={`text-xs mt-1 font-medium ${
                        isUser ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {msg.textEnglish}
                    </div>
                  )}

                  {/* Audio Replay Button */}
                  <div className="mt-2 flex items-center justify-end">
                    <button
                      onClick={() =>
                        void audioEngine.speak(
                          msg.textGhanaian,
                          msg.language || currentLanguage,
                          ttsConfig,
                          msg.textEnglish !== msg.textGhanaian ? msg.textEnglish : undefined
                        )
                      }
                      className={`p-1.5 rounded-lg flex items-center gap-1 text-xs font-bold transition ${
                        isUser
                          ? 'bg-emerald-700/60 hover:bg-emerald-700 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200'
                      }`}
                      title="Speak phrase aloud"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Hear</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={streamEndRef} />
        </div>

        {/* User Quick Tap Response Section (Localized) */}
        <div className="hc-surface p-3 bg-slate-100 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            Quick User Responses (Tap to Speak):
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {quickUserReplies.map((reply, i) => (
              <button
                key={i}
                onClick={() => handleSendUserMessage(reply.text, reply.eng)}
                title={reply.eng}
                className="hc-surface px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold whitespace-nowrap shadow-sm transition active:scale-95"
              >
                {reply.text}
              </button>
            ))}
          </div>
        </div>

        {/* Inline error notice for Partner ASR if unsupported/denied */}
        {partnerError && (
          <div className="px-4 pt-3 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{partnerError}</span>
            </div>
          </div>
        )}

        {/* Dual Input Panels: User Typing vs Partner Mic + Text Fallback */}
        <div className="hc-surface p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Left: Speech Impaired User Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              Your Message (Speaks Aloud):
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={userInput}
                onChange={e => setUserInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSendUserMessage(userInput)}
                placeholder="Type response in Ghanaian language..."
                className="hc-input flex-1 p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                onClick={() => handleSendUserMessage(userInput)}
                disabled={!userInput.trim()}
                aria-label="Send and speak your message"
                className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right: Caregiver / Partner Input (Mic + Text Fallback) */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              Partner / Caregiver (Speak or Type):
            </label>
            <div className="flex items-center gap-2">
              <button
                onClick={handleTogglePartnerListen}
                title={isPartnerListening ? 'Stop listening' : 'Listen via microphone'}
                aria-label={isPartnerListening ? 'Stop listening to partner' : 'Listen to partner'}
                className={`p-2.5 rounded-xl font-bold text-white shadow transition active:scale-95 shrink-0 ${
                  isPartnerListening
                    ? 'bg-rose-600 animate-pulse'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {isPartnerListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <input
                type="text"
                value={partnerInput}
                onChange={e => setPartnerInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSendPartnerMessage(partnerInput)}
                placeholder={
                  isPartnerListening
                    ? 'Listening to partner...'
                    : 'Or type partner message...'
                }
                className="hc-input flex-1 p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                onClick={() => handleSendPartnerMessage(partnerInput)}
                disabled={!partnerInput.trim()}
                aria-label="Send partner message"
                className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
