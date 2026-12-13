import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  Mic,
  Square,
  Volume2,
  Activity,
  CheckCircle2,
  AlertCircle,
  RotateCcw
} from 'lucide-react';
import { GhanaianLanguage, TTSConfig } from '../types';
import { INITIAL_AAC_VOCABULARY } from '../data/aacVocabulary';
import { speechRepairASR, RepairResult, AcousticFrame } from '../services/speechRepairASR';
import { audioEngine } from '../services/audioEngine';

interface SpeechClarifierModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLanguage: GhanaianLanguage;
  ttsConfig: TTSConfig;
}

const CALIBRATION_TARGET_IDS = ['greet-yes', 'greet-no', 'greet-thank-you', 'food-water'] as const;

export const SpeechClarifierModal: React.FC<SpeechClarifierModalProps> = ({
  isOpen,
  onClose,
  currentLanguage,
  ttsConfig
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [repairResult, setRepairResult] = useState<RepairResult | null>(null);
  const [calibrationStep, setCalibrationStep] = useState<number>(0);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'info' | 'error' | 'success'; text: string } | null>(null);
  const [calibratedCount, setCalibratedCount] = useState<number>(
    () => speechRepairASR.getProfile().calibratedSamples.length
  );
  const [liveAcoustics, setLiveAcoustics] = useState({
    energy: 0,
    spectralCentroid: 0,
    zeroCrossingRate: 0
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const recordingStartTimeRef = useRef<number>(0);
  const capturedFramesRef = useRef<AcousticFrame[]>([]);

  // Dynamically localized calibration target phrases
  const calibrationTargets = useMemo(() => {
    return CALIBRATION_TARGET_IDS.map(id => {
      const tile = INITIAL_AAC_VOCABULARY.find(t => t.id === id);
      const local = tile?.translations[currentLanguage] || tile?.translations['twi-asante'] || id;
      const english = tile?.english || id;
      return {
        id,
        label: `${local} (${english})`
      };
    });
  }, [currentLanguage]);

  const stopRecordingResources = useCallback(() => {
    speechRepairASR.stopListening();
    analyserRef.current = null;
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setIsRecording(false);
  }, []);

  // Stop microphone & animation loop immediately whenever modal closes or unmounts
  useEffect(() => {
    if (!isOpen) {
      stopRecordingResources();
    }
    return () => {
      stopRecordingResources();
    };
  }, [isOpen, stopRecordingResources]);

  // Visualizer & frame accumulation loop
  const updateVisualizer = useCallback(() => {
    if (!analyserRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    const timeArray = new Float32Array(bufferLength);

    analyserRef.current.getByteFrequencyData(dataArray);
    analyserRef.current.getFloatTimeDomainData(timeArray);

    const frame = speechRepairASR.extractAcousticFeatures(timeArray, dataArray, 16);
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

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const barWidth = (canvas.width / bufferLength) * 3.5;
    let x = 0;

    for (let i = 0; i < bufferLength; i += 2) {
      const barHeight = (dataArray[i] / 255) * canvas.height;
      const hue = (i / bufferLength) * 120 + 340;
      ctx.fillStyle = `hsl(${hue}, 85%, 55%)`;
      ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);

      x += barWidth + 1;
      if (x > canvas.width) break;
    }

    animationFrameRef.current = requestAnimationFrame(updateVisualizer);
  }, []);

  const handleStartCapture = async () => {
    setStatusMessage(null);
    try {
      const analyser = await speechRepairASR.startListening();
      analyserRef.current = analyser;
      capturedFramesRef.current = [];
      recordingStartTimeRef.current = Date.now();
      setIsRecording(true);
      setRepairResult(null);
      animationFrameRef.current = requestAnimationFrame(updateVisualizer);
    } catch (err) {
      console.error('Microphone access denied or error:', err);
      setStatusMessage({
        type: 'error',
        text: 'Microphone access was denied or unavailable. Please allow microphone permission in your browser.'
      });
    }
  };

  const handleStopCapture = () => {
    if (!isRecording) return;
    const durationMs = Math.max(100, Date.now() - recordingStartTimeRef.current);

    // Ensure at least one final frame is captured if stop happened immediately
    if (capturedFramesRef.current.length === 0 && analyserRef.current) {
      const bufferLength = analyserRef.current.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      const timeArray = new Float32Array(bufferLength);
      analyserRef.current.getByteFrequencyData(dataArray);
      analyserRef.current.getFloatTimeDomainData(timeArray);
      const fallbackFrame = speechRepairASR.extractAcousticFeatures(timeArray, dataArray, durationMs);
      capturedFramesRef.current.push(fallbackFrame);
    }

    const aggregatedFeatures = speechRepairASR.aggregateFeatures(capturedFramesRef.current, durationMs);
    stopRecordingResources();

    if (aggregatedFeatures.energy < 0.015) {
      setStatusMessage({
        type: 'info',
        text: 'Very quiet audio detected. Speak closer to the microphone and try again.'
      });
      return;
    }

    if (isCalibrating) {
      const currentTarget = calibrationTargets[calibrationStep];
      speechRepairASR.addCalibrationSample(currentTarget.id, currentTarget.label, aggregatedFeatures);
      setCalibratedCount(speechRepairASR.getProfile().calibratedSamples.length);

      if (calibrationStep < calibrationTargets.length - 1) {
        setCalibrationStep(prev => prev + 1);
        setStatusMessage({
          type: 'success',
          text: `Saved sample for "${currentTarget.label}". Proceed to step ${calibrationStep + 2}.`
        });
      } else {
        setIsCalibrating(false);
        setCalibrationStep(0);
        setStatusMessage({
          type: 'success',
          text: 'Calibration complete! Your personal vocal profile has been saved.'
        });
      }
    } else {
      const result = speechRepairASR.repairSpeech(aggregatedFeatures, currentLanguage);
      setRepairResult(result);

      void audioEngine.speak(
        result.matchedText,
        currentLanguage,
        ttsConfig,
        result.english,
        result.phonetic
      );
    }
  };

  const handleResetCalibration = () => {
    speechRepairASR.clearCalibration();
    setCalibratedCount(0);
    setIsCalibrating(false);
    setCalibrationStep(0);
    setStatusMessage({
      type: 'info',
      text: 'Personal calibration profile cleared.'
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div className="hc-modal relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="hc-surface flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-white">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>Kasa-Clarifier (Speech Repair ASR)</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                  Assistive AI
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Transforms slurred or dysarthric vocalizations into clear, fluent Ghanaian speech
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close Speech Repair"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Status Banner */}
          {statusMessage && (
            <div
              className={`flex items-start gap-2 p-3 rounded-xl text-xs font-semibold border ${
                statusMessage.type === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800'
                  : statusMessage.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-800'
              }`}
            >
              {statusMessage.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Audio Visualizer Canvas */}
          <div className="relative w-full h-32 bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={600}
              height={128}
              className="w-full h-full object-cover"
            />
            {!isRecording && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/70 text-slate-400 text-xs gap-1.5 pointer-events-none">
                <Activity className="w-6 h-6 text-amber-500 animate-pulse" />
                <span>Microphone inactive. Press Start below to capture your vocal attempt.</span>
              </div>
            )}
          </div>

          {/* Real-time Acoustic Feature Metrics */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="hc-surface p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                RMS Energy
              </span>
              <div className="text-base font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
                {(liveAcoustics.energy * 100).toFixed(0)}%
              </div>
            </div>

            <div className="hc-surface p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Spectral Centroid
              </span>
              <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {liveAcoustics.spectralCentroid} Hz
              </div>
            </div>

            <div className="hc-surface p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Zero Crossing
              </span>
              <div className="text-base font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">
                {liveAcoustics.zeroCrossingRate}
              </div>
            </div>
          </div>

          {/* Primary Action Button */}
          <div className="flex flex-col items-center gap-2">
            {!isRecording ? (
              <button
                onClick={() => void handleStartCapture()}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-rose-600 via-amber-600 to-emerald-600 hover:from-rose-700 hover:to-emerald-700 text-white font-black text-base sm:text-lg shadow-lg flex items-center justify-center gap-2.5 transition active:scale-98"
              >
                <Mic className="w-6 h-6" />
                <span>
                  {isCalibrating
                    ? `Record Sample: ${calibrationTargets[calibrationStep].label}`
                    : 'Start Dysarthric Speech Capture'}
                </span>
              </button>
            ) : (
              <button
                onClick={handleStopCapture}
                className="w-full py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-base sm:text-lg shadow-lg flex items-center justify-center gap-2.5 transition active:scale-98 animate-pulse"
              >
                <Square className="w-6 h-6 fill-white" />
                <span>Stop &amp; Run Speech Repair</span>
              </button>
            )}
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Speak or make your vocal attempt. Full-utterance vocal energy and formant profile are analyzed.
            </span>
          </div>

          {/* Speech Repair Result Box */}
          {repairResult && (
            <div className="hc-surface p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-400 dark:border-emerald-600 space-y-3 animate-fade-in">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="flex items-center gap-1.5 text-xs font-black uppercase text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  {repairResult.isCalibratedMatch
                    ? 'Personal Calibration Match'
                    : 'Acoustic Heuristic Match'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100">
                  {(repairResult.confidence * 100).toFixed(0)}% Match Score
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white">
                    {repairResult.matchedText}
                  </div>
                  <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    Meaning: {repairResult.english}
                  </div>
                </div>

                <button
                  onClick={() =>
                    void audioEngine.speak(
                      repairResult.matchedText,
                      currentLanguage,
                      ttsConfig,
                      repairResult.english,
                      repairResult.phonetic
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow transition active:scale-95"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Replay</span>
                </button>
              </div>

              {!repairResult.isCalibratedMatch && (
                <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                  Tip: Calibrate your voice below for accurate matching to your personal vocal patterns.
                </p>
              )}
            </div>
          )}

          {/* Calibration Profile Section */}
          <div className="hc-surface p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Personal Dysarthria Calibration
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {calibratedCount} of {calibrationTargets.length} target sound samples saved
                </p>
              </div>

              <div className="flex items-center gap-2">
                {calibratedCount > 0 && !isCalibrating && (
                  <button
                    onClick={handleResetCalibration}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                    title="Clear saved calibration samples"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setIsCalibrating(!isCalibrating);
                    setCalibrationStep(0);
                    setStatusMessage(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 transition"
                >
                  {isCalibrating ? 'Cancel Calibration' : 'Calibrate Voice'}
                </button>
              </div>
            </div>

            {isCalibrating && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-300 dark:border-amber-700 text-xs space-y-1">
                <span className="font-bold text-amber-800 dark:text-amber-200">
                  Step {calibrationStep + 1} of {calibrationTargets.length}:
                </span>
                <p className="text-amber-700 dark:text-amber-300">
                  Click the button above and speak your best vocal approximation for:{' '}
                  <strong>{calibrationTargets[calibrationStep].label}</strong>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
