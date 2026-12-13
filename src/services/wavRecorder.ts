/**
 * Cross-browser audio encoder that converts any recorded MediaRecorder Blob
 * (WebM/Opus on Chrome/Firefox, MP4/AAC on Safari/iOS) into a clean, compact
 * 16 kHz mono 16-bit PCM WAV Blob for universal Ghanaian ASR compatibility.
 */

const TARGET_SAMPLE_RATE = 16000;

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function encodeMonoPcmWav(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true);  // PCM format
  view.setUint16(22, 1, true);  // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true);  // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++, offset += 2) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function convertBlobTo16kWav(inputBlob: Blob): Promise<Blob> {
  if (typeof window === 'undefined' || inputBlob.size === 0) {
    return inputBlob;
  }

  try {
    const arrayBuffer = await inputBlob.arrayBuffer();
    const AudioCtxClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    const decodeCtx = new AudioCtxClass();
    let decoded: AudioBuffer;
    try {
      decoded = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
    } finally {
      await decodeCtx.close().catch(() => {});
    }

    const durationSec = Math.max(0.1, decoded.duration);
    const targetFrameCount = Math.ceil(durationSec * TARGET_SAMPLE_RATE);

    if (typeof OfflineAudioContext !== 'undefined') {
      const offlineCtx = new OfflineAudioContext(1, targetFrameCount, TARGET_SAMPLE_RATE);
      const source = offlineCtx.createBufferSource();
      source.buffer = decoded;
      source.connect(offlineCtx.destination);
      source.start(0);

      const rendered = await offlineCtx.startRendering();
      return encodeMonoPcmWav(rendered.getChannelData(0), TARGET_SAMPLE_RATE);
    }

    // Fallback: encode original channel 0 directly if OfflineAudioContext is unavailable
    return encodeMonoPcmWav(decoded.getChannelData(0), decoded.sampleRate);
  } catch (err) {
    console.warn('Could not transcode recording to 16kHz WAV, sending original blob:', err);
    return inputBlob;
  }
}

export interface MicRecordingSession {
  analyser: AnalyserNode;
  stop: () => Promise<Blob>;
  abort: () => void;
}

/**
 * Starts a unified microphone capture session that exposes a live AnalyserNode
 * for audio-reactive UI AND produces a clean 16 kHz WAV Blob on stop().
 */
export async function startWavCaptureSession(): Promise<MicRecordingSession> {
  const AudioCtxClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  const audioCtx = new AudioCtxClass();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: false,
      autoGainControl: true
    }
  });

  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.75;
  source.connect(analyser);

  const preferredMimeTypes = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus'
  ];
  const supportedMimeType =
    typeof MediaRecorder !== 'undefined'
      ? preferredMimeTypes.find(type => MediaRecorder.isTypeSupported(type))
      : undefined;

  const chunks: Blob[] = [];
  const recorder = supportedMimeType
    ? new MediaRecorder(stream, { mimeType: supportedMimeType })
    : new MediaRecorder(stream);

  recorder.ondataavailable = event => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  recorder.start(100);

  let stopped = false;

  const cleanupHardware = () => {
    stream.getTracks().forEach(t => t.stop());
    void audioCtx.close().catch(() => {});
  };

  const stop = (): Promise<Blob> => {
    if (stopped) {
      return Promise.resolve(new Blob([], { type: 'audio/wav' }));
    }
    stopped = true;

    return new Promise(resolve => {
      recorder.onstop = async () => {
        cleanupHardware();
        const rawBlob = new Blob(chunks, {
          type: recorder.mimeType || supportedMimeType || 'audio/webm'
        });
        const wavBlob = await convertBlobTo16kWav(rawBlob);
        resolve(wavBlob);
      };

      if (recorder.state !== 'inactive') {
        recorder.stop();
      } else {
        cleanupHardware();
        resolve(new Blob([], { type: 'audio/wav' }));
      }
    });
  };

  const abort = () => {
    if (stopped) return;
    stopped = true;
    try {
      if (recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
    } catch {
      // ignore
    }
    cleanupHardware();
  };

  return { analyser, stop, abort };
}
