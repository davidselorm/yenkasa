import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  Square,
  Volume2,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Sparkles,
  ChevronDown,
  Loader2
} from 'lucide-react';
import { StandardIcon } from './StandardIcon';
import { AACTile, AccessibilitySettings, GhanaianLanguage, TTSConfig } from '../types';
import { INITIAL_AAC_VOCABULARY } from '../data/aacVocabulary';
import { SUPPORTED_LANGUAGES } from '../data/languages';
import {
  speechRepairASR,
  RepairResult,
  RepairCandidate,
  AcousticFrame,
  ASRServerStatus
} from '../services/speechRepairASR';
import { startWavCaptureSession, MicRecordingSession } from '../services/wavRecorder';
import { audioEngine } from '../services/audioEngine';

interface SpeechClarifierViewProps {
  currentLanguage: GhanaianLanguage;
  ttsConfig: TTSConfig;
  allTiles: AACTile[];
  theme: AccessibilitySettings['theme'];
}

const CALIBRATION_TARGET_IDS = ['greet-yes', 'greet-no', 'greet-thank-you', 'food-water'] as const;

export const SpeechClarifierModal: React.FC<SpeechClarifierViewProps> = ({
  currentLanguage,
  ttsConfig,
  allTiles,
  theme
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [repairResult, setRepairResult] = useState<RepairResult | null>(null);
  const [calibrationStep, setCalibrationStep] = useState<number>(0);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [isCalibrationTrayOpen, setIsCalibrationTrayOpen] = useState(false);
  const [asrStatus, setAsrStatus] = useState<ASRServerStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);
  const [calibratedCount, setCalibratedCount] = useState<number>(
    () => speechRepairASR.getProfile().calibratedSamples.length
  );
  const [liveAcoustics, setLiveAcoustics] = useState({
    energy: 0,
    spectralCentroid: 0,
    zeroCrossingRate: 0
  });

  const sessionRef = useRef<MicRecordingSession | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const recordingStartTimeRef = useRef<number>(0);
  const capturedFramesRef = useRef<AcousticFrame[]>([]);
  const asrAbortRef = useRef<AbortController | null>(null);

  const isYellow = theme === 'high-contrast-yellow';
  const langName =
    SUPPORTED_LANGUAGES.find(l => l.id === currentLanguage)?.name || 'Asante Twi';

  const calibrationTargets = useMemo(() => {
    return CALIBRATION_TARGET_IDS.map(id => {
      const tile = INITIAL_AAC_VOCABULARY.find(t => t.id === id);
      const local = tile?.translations[currentLanguage] || tile?.translations['twi-asante'] || id;
      const english = tile?.english || id;
      return { id, label: `${local} (${english})` };
    });
  }, [currentLanguage]);

  useEffect(() => {
    void speechRepairASR.getServerStatus().then(setAsrStatus);
  }, []);

  const stopAnimLoop = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAnimLoop();
      sessionRef.current?.abort();
      sessionRef.current = null;
      asrAbortRef.current?.abort();
      asrAbortRef.current = null;
    };
  }, [stopAnimLoop]);

  const sampleLoop = useCallback(() => {
    const analyser = sessionRef.current?.analyser;
    if (!analyser) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    const timeArray = new Float32Array(bufferLength);

    analyser.getByteFrequencyData(dataArray);
    analyser.getFloatTimeDomainData(timeArray);

    const frame = speechRepairASR.extractAcousticFeatures(
      timeArray,
      dataArray,
      16,
      analyser.context.sampleRate
    );
    capturedFramesRef.current.push({
      energy: frame.energy,
      spectralCentroid: frame.spectralCentroid,
      zeroCrossingRate: frame.zeroCrossingRate,
      pitchEstimate: frame.pitchEstimate
    });

    setLiveAcoustics({
      energy: frame.energy,
      spectralCentroid: frame.spectralCentroid,
      zeroCrossingRate: frame.zeroCrossingRate
    });

    animationFrameRef.current = requestAnimationFrame(sampleLoop);
  }, []);

  const speakClarifiedSelection = useCallback(
    (text: string, english: string, phonetic?: string, recordedAudioDataUrl?: string) => {
      if (recordedAudioDataUrl) {
        void audioEngine.playAudioUrl(recordedAudioDataUrl, ttsConfig.volume);
      } else {
        void audioEngine.speak(text, currentLanguage, ttsConfig, english, phonetic);
      }
    },
    [currentLanguage, ttsConfig]
  );

  const handleStartCapture = async () => {
    if (isTranscribing) return;
    setStatusMessage(null);
    asrAbortRef.current?.abort();

    try {
      const session = await startWavCaptureSession();
      sessionRef.current = session;
      capturedFramesRef.current = [];
      recordingStartTimeRef.current = Date.now();
      setIsRecording(true);
      setRepairResult(null);
      animationFrameRef.current = requestAnimationFrame(sampleLoop);
    } catch (err) {
      console.error('Microphone access denied or error:', err);
      setStatusMessage({
        type: 'error',
        text: 'Microphone access was denied or unavailable. Please allow microphone permission.'
      });
    }
  };

  const handleStopCapture = async () => {
    if (!isRecording || !sessionRef.current) return;
    const durationMs = Math.max(120, Date.now() - recordingStartTimeRef.current);

    stopAnimLoop();
    const activeSession = sessionRef.current;
    sessionRef.current = null;
    setIsRecording(false);

    const wavBlob = await activeSession.stop();
    const aggregated = speechRepairASR.aggregateFeatures(capturedFramesRef.current, durationMs);

    if (aggregated.energy < 0.012 && wavBlob.size < 4000) {
      setStatusMessage({
        type: 'info',
        text: 'Audio was very quiet. Try speaking a bit closer to the microphone.'
      });
      return;
    }

    if (isCalibrating) {
      const currentTarget = calibrationTargets[calibrationStep];
      speechRepairASR.addCalibrationSample(currentTarget.id, currentTarget.label, aggregated);
      setCalibratedCount(speechRepairASR.getProfile().calibratedSamples.length);

      if (calibrationStep < calibrationTargets.length - 1) {
        setCalibrationStep(prev => prev + 1);
        setStatusMessage({
          type: 'success',
          text: `Saved "${currentTarget.label}". Next: step ${calibrationStep + 2} of 4.`
        });
      } else {
        setIsCalibrating(false);
        setCalibrationStep(0);
        setStatusMessage({
          type: 'success',
          text: 'Calibration complete — your personal vocal profile is active.'
        });
      }
      return;
    }

    setIsTranscribing(true);
    const controller = new AbortController();
    asrAbortRef.current = controller;

    try {
      const result = await speechRepairASR.repairFromAudioAndFeatures(
        wavBlob,
        aggregated,
        currentLanguage,
        allTiles,
        controller.signal
      );

      if (controller.signal.aborted) return;

      setRepairResult(result);
      speakClarifiedSelection(
        result.matchedText,
        result.english,
        result.phonetic,
        result.recordedAudioDataUrl
      );
    } finally {
      if (asrAbortRef.current === controller) {
        asrAbortRef.current = null;
      }
      setIsTranscribing(false);
    }
  };

  const handlePickCandidate = (candidate: RepairCandidate) => {
    setRepairResult(prev =>
      prev
        ? {
            ...prev,
            matchedId: candidate.tileId,
            matchedText: candidate.text,
            english: candidate.english,
            phonetic: candidate.phonetic,
            recordedAudioDataUrl: candidate.recordedAudioDataUrl,
            confidence: candidate.score
          }
        : prev
    );
    speakClarifiedSelection(
      candidate.text,
      candidate.english,
      candidate.phonetic,
      candidate.recordedAudioDataUrl
    );
  };

  const handleResetCalibration = () => {
    speechRepairASR.clearCalibration();
    setCalibratedCount(0);
    setIsCalibrating(false);
    setCalibrationStep(0);
    setStatusMessage({ type: 'info', text: 'Personal calibration profile cleared.' });
  };

  const orbScale = isRecording ? 1 + Math.min(0.45, liveAcoustics.energy * 0.6) : 1;

  const engineLabel = asrStatus?.khayaConfigured
    ? 'Khaya Ghanaian ASR'
    : 'Abena Ghanaian ASR';

  const alternateCandidates = useMemo(() => {
    if (!repairResult) return [];
    return repairResult.candidates.filter(c => c.tileId !== repairResult.matchedId).slice(0, 2);
  }, [repairResult]);

  return (
    <div className="max-w-2xl mx-auto space-y-8 py-2">
      {/* Minimal Editorial Header */}
      <div className="text-center space-y-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700 dark:text-amber-400 hc-muted">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Kasa-Clarifier · {langName} · {engineLabel}</span>
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
          Speak naturally. We&rsquo;ll clarify it.
        </h1>
        <p className="text-sm text-stone-500 dark:text-stone-400 hc-muted max-w-md mx-auto">
          Captures slurred or quiet Ghanaian speech, transcribes with neural ASR, matches your board, and speaks clearly.
        </p>
      </div>

      {/* Status Notice */}
      <AnimatePresence>
        {statusMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-semibold border ${
              statusMessage.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                : statusMessage.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'
            }`}
          >
            {statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Centerpiece: Living Acoustic Orb */}
      <div className="flex flex-col items-center justify-center py-4 space-y-6">
        <div className="relative flex items-center justify-center w-56 h-56">
          <motion.div
            animate={{
              scale: isRecording
                ? orbScale * 1.18
                : isTranscribing
                ? [1.02, 1.15, 1.02]
                : [1, 1.06, 1],
              opacity: isRecording
                ? 0.35 + liveAcoustics.energy * 0.4
                : isTranscribing
                ? [0.25, 0.5, 0.25]
                : [0.15, 0.28, 0.15]
            }}
            transition={
              isRecording
                ? { type: 'spring', stiffness: 280, damping: 20 }
                : { duration: isTranscribing ? 1.4 : 4, repeat: Infinity, ease: 'easeInOut' }
            }
            className={`absolute inset-0 rounded-full blur-2xl pointer-events-none ${
              isYellow
                ? 'bg-yellow-400'
                : isRecording
                ? 'bg-gradient-to-tr from-rose-500 via-amber-500 to-emerald-500'
                : isTranscribing
                ? 'bg-gradient-to-tr from-amber-500 via-emerald-500 to-indigo-500'
                : 'bg-gradient-to-tr from-emerald-600/50 via-amber-500/40 to-emerald-400/50'
            }`}
          />

          <motion.div
            animate={{
              scale: isRecording ? orbScale * 1.06 : 1,
              opacity: isRecording ? 0.65 : 0.2
            }}
            transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            className={`absolute w-44 h-44 rounded-full border-2 pointer-events-none ${
              isYellow
                ? 'border-yellow-400'
                : isRecording
                ? 'border-rose-500/60'
                : 'border-stone-300 dark:border-white/15'
            }`}
          />

          <motion.button
            whileHover={{ scale: isTranscribing ? 1 : 1.04 }}
            whileTap={{ scale: isTranscribing ? 1 : 0.94 }}
            disabled={isTranscribing}
            onClick={isRecording ? () => void handleStopCapture() : () => void handleStartCapture()}
            aria-label={
              isTranscribing
                ? 'Transcribing speech'
                : isRecording
                ? 'Stop capture and clarify'
                : 'Start speech capture'
            }
            className={`relative z-10 w-36 h-36 rounded-full flex flex-col items-center justify-center gap-2 shadow-2xl transition-colors disabled:opacity-90 ${
              isYellow
                ? 'bg-yellow-400 text-black border-4 border-yellow-200'
                : isRecording
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : isTranscribing
                ? 'bg-emerald-800 text-white'
                : 'bg-[#171512] dark:bg-[#FAF8F4] text-[#FAF8F4] dark:text-[#141210] hover:bg-emerald-900 dark:hover:bg-emerald-300'
            }`}
          >
            {isTranscribing ? (
              <>
                <Loader2 className="w-8 h-8 animate-spin" />
                <span className="text-[11px] font-extrabold uppercase tracking-wider">
                  Clarifying
                </span>
              </>
            ) : isRecording ? (
              <>
                <Square className="w-8 h-8 fill-current" />
                <span className="text-xs font-extrabold uppercase tracking-wider">Stop</span>
              </>
            ) : (
              <>
                <Mic className="w-9 h-9" />
                <span className="text-xs font-extrabold uppercase tracking-wider">
                  {isCalibrating ? `Step ${calibrationStep + 1}/4` : 'Listen'}
                </span>
              </>
            )}
          </motion.button>
        </div>

        {/* Active Prompt or Minimal Live Telemetry */}
        <div className="min-h-[28px] text-center">
          {isCalibrating ? (
            <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
              Speak your sound for:{' '}
              <strong className="font-display text-base">
                {calibrationTargets[calibrationStep].label}
              </strong>
            </p>
          ) : isTranscribing ? (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Recognizing Ghanaian speech &amp; matching across {allTiles.length} cards…
            </span>
          ) : isRecording ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="inline-flex items-center gap-4 text-xs font-mono text-stone-500 dark:text-stone-400 hc-muted"
            >
              <span>Energy {(liveAcoustics.energy * 100).toFixed(0)}%</span>
              <span>·</span>
              <span>{liveAcoustics.spectralCentroid} Hz</span>
              <span>·</span>
              <span>ZCR {liveAcoustics.zeroCrossingRate}</span>
            </motion.div>
          ) : (
            <span className="text-xs font-medium text-stone-400 hc-muted">
              {calibratedCount > 0
                ? `Neural ASR + ${calibratedCount} personal voice samples active`
                : `Ready — matches across all ${allTiles.length} Ghanaian cards`}
            </span>
          )}
        </div>
      </div>

      {/* Spring-Revealed Result Card + Top-3 Tap-to-Confirm Candidates */}
      <AnimatePresence>
        {repairResult && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className={`hc-panel rounded-[2rem] border p-6 shadow-tactile space-y-5 ${
              isYellow
                ? 'bg-black border-2 border-yellow-400'
                : 'bg-white dark:bg-[#141513] border-emerald-500/30'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                {repairResult.matchSource === 'ghana-asr'
                  ? `Ghanaian Neural ASR (${repairResult.asrProvider || 'verified'})`
                  : repairResult.matchSource === 'personal-calibration'
                  ? 'Personal Calibration Match'
                  : 'Offline Acoustic Estimate'}
              </span>
              <span className="font-mono font-bold text-stone-400 hc-muted">
                {(repairResult.confidence * 100).toFixed(0)}% match
              </span>
            </div>

            {repairResult.rawTranscript && (
              <div className="text-xs px-3.5 py-2 rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/[0.07] text-stone-500 dark:text-stone-400 hc-muted">
                Heard: <span className="font-semibold text-stone-800 dark:text-stone-200">&ldquo;{repairResult.rawTranscript}&rdquo;</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                  {repairResult.matchedText}
                </div>
                <div className="text-sm text-stone-500 dark:text-stone-400 hc-muted mt-1">
                  {repairResult.english}
                </div>
              </div>

              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() =>
                  speakClarifiedSelection(
                    repairResult.matchedText,
                    repairResult.english,
                    repairResult.phonetic,
                    repairResult.recordedAudioDataUrl
                  )
                }
                className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold shadow-sm transition ${
                  isYellow
                    ? 'bg-yellow-400 text-black'
                    : 'bg-[#065F46] hover:bg-[#054d39] dark:bg-emerald-400 text-white dark:text-stone-950'
                }`}
              >
                <Volume2 className="w-4 h-4" />
                <span>Replay</span>
              </motion.button>
            </div>

            {/* Tap-to-Confirm Alternate Top Candidates */}
            {alternateCandidates.length > 0 && (
              <div className="pt-4 border-t border-stone-200/70 dark:border-white/[0.08] space-y-2.5">
                <span className="text-[11px] font-bold uppercase tracking-widest text-stone-400 hc-muted block">
                  Or did you mean? (Tap to speak)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {alternateCandidates.map(cand => (
                    <motion.button
                      key={cand.tileId}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handlePickCandidate(cand)}
                      className={`text-left px-4 py-3 rounded-2xl border transition flex items-center gap-3 ${
                        isYellow
                          ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-yellow-400 hover:text-black'
                          : 'bg-[#FAF8F4] dark:bg-white/[0.04] border-stone-200/80 dark:border-white/[0.08] hover:border-emerald-600/50'
                      }`}
                    >
                      <StandardIcon name={cand.icon} className="w-4 h-4 shrink-0 opacity-70" />
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm truncate">{cand.text}</div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 hc-muted truncate">
                          {cand.english}
                        </div>
                      </div>
                    </motion.button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quiet Collapsible Personal Calibration Tray */}
      <div
        className={`hc-panel rounded-3xl border overflow-hidden transition ${
          isYellow
            ? 'bg-black border-yellow-400'
            : 'bg-white/75 dark:bg-[#141513]/80 border-stone-200/80 dark:border-white/[0.08]'
        }`}
      >
        <button
          onClick={() => setIsCalibrationTrayOpen(prev => !prev)}
          className="w-full px-5 py-4 flex items-center justify-between text-left"
        >
          <div>
            <div className="text-sm font-bold">Personal Dysarthria Calibration</div>
            <div className="text-xs text-stone-500 dark:text-stone-400 hc-muted">
              {calibratedCount} of {calibrationTargets.length} offline fallback voice patterns saved
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 opacity-60 transition-transform duration-200 ${
              isCalibrationTrayOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {isCalibrationTrayOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-stone-200/70 dark:border-white/[0.08]"
            >
              <div className="p-5 space-y-4">
                <p className="text-xs text-stone-500 dark:text-stone-400 hc-muted leading-relaxed">
                  Record 4 short vocal approximations ({calibrationTargets.map(t => t.label).join(', ')}). These personalize both online matching and offline speech repair.
                </p>

                <div className="flex items-center flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setIsCalibrating(!isCalibrating);
                      setCalibrationStep(0);
                      setStatusMessage(null);
                    }}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition ${
                      isYellow
                        ? 'bg-yellow-400 text-black'
                        : isCalibrating
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#171512] dark:bg-stone-100 text-white dark:text-stone-950'
                    }`}
                  >
                    {isCalibrating ? 'Cancel Calibration' : 'Start 4-Step Calibration'}
                  </button>

                  {calibratedCount > 0 && !isCalibrating && (
                    <button
                      onClick={handleResetCalibration}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold text-rose-600 hover:bg-rose-500/10 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Profile</span>
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
