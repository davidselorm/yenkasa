import { metric } from '@vercel/functions';

type SupportedASRLang =
  | 'twi-asante'
  | 'twi-akuapem'
  | 'fante'
  | 'ga'
  | 'ewe'
  | 'dagbani'
  | 'en-gh';

const KHAYA_ASR_LANG_MAP: Record<Exclude<SupportedASRLang, 'en-gh'>, string> = {
  'twi-asante': 'twi',
  'twi-akuapem': 'atw',
  'fante': 'fat',
  'ga': 'gaa',
  'ewe': 'ewe',
  'dagbani': 'dag'
};

const VALID_LANGS = new Set<SupportedASRLang>([
  'twi-asante',
  'twi-akuapem',
  'fante',
  'ga',
  'ewe',
  'dagbani',
  'en-gh'
]);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

interface TranscriptionOutput {
  text: string;
  provider: string;
  language: string;
  durationSeconds?: number;
}

async function transcribeWithKhaya(
  audioBytes: ArrayBuffer,
  mimeType: string,
  lang: Exclude<SupportedASRLang, 'en-gh'>,
  apiKey: string
): Promise<TranscriptionOutput | null> {
  const khayaLang = KHAYA_ASR_LANG_MAP[lang];

  const res = await fetch(
    `https://api.khaya.ai/asr/v1/transcribe?language=${encodeURIComponent(khayaLang)}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': mimeType || 'audio/wav'
      },
      body: audioBytes,
      signal: AbortSignal.timeout(25000)
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error(`Khaya ASR error (${res.status}) for ${khayaLang}:`, errText.slice(0, 200));
    return null;
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = (await res.json()) as {
      text?: string;
      transcription?: string;
      transcript?: string;
    };
    const transcript = (data.text || data.transcription || data.transcript || '').trim();
    if (!transcript) return null;
    return { text: transcript, provider: 'khaya-asr', language: khayaLang };
  }

  const rawText = (await res.text()).replace(/^"|"$/g, '').trim();
  if (!rawText) return null;
  return { text: rawText, provider: 'khaya-asr', language: khayaLang };
}

async function transcribeWithAbena(
  audioBytes: ArrayBuffer,
  fileName: string,
  mimeType: string,
  lang: SupportedASRLang
): Promise<TranscriptionOutput | null> {
  const abenaLang = lang === 'en-gh' ? 'en' : 'twi-en';

  const formData = new FormData();
  formData.append(
    'audio_file',
    new Blob([audioBytes], { type: mimeType || 'audio/wav' }),
    fileName || 'recording.wav'
  );
  formData.append('language', abenaLang);

  const res = await fetch('https://abena.mobobi.com/playground/api/v1/asr/transcribe/', {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error(`Abena ASR error (${res.status}) for ${abenaLang}:`, errText.slice(0, 200));
    return null;
  }

  const data = (await res.json()) as {
    text?: string;
    transcription?: string;
    duration_seconds?: number;
    language?: string;
  };

  const transcript = (data.text || data.transcription || '').trim();
  if (!transcript) return null;

  return {
    text: transcript,
    provider: 'abena-asr',
    language: data.language || abenaLang,
    durationSeconds: data.duration_seconds
  };
}

async function transcribeWithGroqWhisper(
  audioBytes: ArrayBuffer,
  fileName: string,
  mimeType: string,
  lang: SupportedASRLang,
  apiKey: string
): Promise<TranscriptionOutput | null> {
  const formData = new FormData();
  formData.append(
    'file',
    new Blob([audioBytes], { type: mimeType || 'audio/wav' }),
    fileName || 'recording.wav'
  );
  formData.append('model', 'whisper-large-v3-turbo');
  formData.append('response_format', 'json');
  formData.append(
    'prompt',
    'Ghanaian speech in Asante Twi, Akuapem Twi, Fante, Ga, Ewe, Dagbani, and Ghanaian English: Akwaaba, Mema wo akye, Medase, Mepaakyɛw, Waakye, Fufu, Banku, Trotro, MoMo, Nsuo, Boa me ntɛm ara.'
  );

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`
    },
    body: formData,
    signal: AbortSignal.timeout(25000)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error(`Groq Whisper ASR error (${res.status}):`, errText.slice(0, 200));
    return null;
  }

  const data = (await res.json()) as { text?: string };
  const transcript = (data.text || '').trim();
  if (!transcript) return null;

  return {
    text: transcript,
    provider: 'groq-whisper',
    language: lang
  };
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get('mode') === 'status') {
    return Response.json(
      {
        ok: true,
        khayaConfigured: Boolean(process.env.KHAYA_API_KEY?.trim()),
        groqConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
        abenaAvailable: true
      },
      { status: 200, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } }
    );
  }

  return Response.json(
    { error: 'Send POST multipart/form-data with audio_file and lang to transcribe.' },
    { status: 405, headers: CORS_HEADERS }
  );
}

export async function POST(request: Request) {
  const startedAt = performance.now();

  try {
    const formData = await request.formData();
    const audioEntry = formData.get('audio_file');
    const rawLang = String(formData.get('lang') || 'twi-asante') as SupportedASRLang;
    const lang: SupportedASRLang = VALID_LANGS.has(rawLang) ? rawLang : 'twi-asante';

    if (!audioEntry || !(audioEntry instanceof Blob)) {
      return Response.json(
        { error: 'Missing audio_file in multipart form data.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (audioEntry.size < 256) {
      return Response.json(
        { error: 'Audio recording is too short to transcribe.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (audioEntry.size > 4_200_000) {
      return Response.json(
        { error: 'Audio recording exceeds the 4 MB upload limit.' },
        { status: 413, headers: CORS_HEADERS }
      );
    }

    const audioBytes = await audioEntry.arrayBuffer();
    const mimeType = audioEntry.type || 'audio/wav';
    const fileName = 'name' in audioEntry && typeof audioEntry.name === 'string'
      ? audioEntry.name
      : 'recording.wav';

    const khayaKey = process.env.KHAYA_API_KEY?.trim();
    const groqKey = process.env.GROQ_API_KEY?.trim();

    // Tier 1: Khaya AI Studio ASR (native across all 6 Ghanaian dialects)
    if (khayaKey && lang !== 'en-gh') {
      try {
        const khaya = await transcribeWithKhaya(audioBytes, mimeType, lang, khayaKey);
        if (khaya) {
          metric('asr.transcribed', 1, { provider: 'khaya', language: lang, outcome: 'success' });
          metric('asr.duration_ms', performance.now() - startedAt, {
            provider: 'khaya',
            language: lang
          });
          return Response.json(
            { ok: true, ...khaya },
            { status: 200, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } }
          );
        }
      } catch (err) {
        console.error('Khaya ASR unexpected error:', err);
      }
    }

    // Tier 2: Abena AI Ghanaian ASR (Twi + English code-switching, free out-of-the-box)
    try {
      const abena = await transcribeWithAbena(audioBytes, fileName, mimeType, lang);
      if (abena) {
        metric('asr.transcribed', 1, { provider: 'abena', language: lang, outcome: 'success' });
        metric('asr.duration_ms', performance.now() - startedAt, {
          provider: 'abena',
          language: lang
        });
        return Response.json(
          { ok: true, ...abena },
          { status: 200, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } }
        );
      }
    } catch (err) {
      console.error('Abena ASR unexpected error:', err);
    }

    // Tier 3: Optional Groq Whisper Large v3 Turbo fallback
    if (groqKey) {
      try {
        const groq = await transcribeWithGroqWhisper(audioBytes, fileName, mimeType, lang, groqKey);
        if (groq) {
          metric('asr.transcribed', 1, { provider: 'groq', language: lang, outcome: 'success' });
          metric('asr.duration_ms', performance.now() - startedAt, {
            provider: 'groq',
            language: lang
          });
          return Response.json(
            { ok: true, ...groq },
            { status: 200, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } }
          );
        }
      } catch (err) {
        console.error('Groq Whisper ASR unexpected error:', err);
      }
    }

    metric('asr.transcribed', 1, { provider: 'none', language: lang, outcome: 'fallback' });
    metric('asr.duration_ms', performance.now() - startedAt, { provider: 'none', language: lang });

    return Response.json(
      {
        ok: false,
        fallbackRequired: true,
        error: 'Cloud Ghanaian ASR is temporarily unavailable or quota reached.'
      },
      { status: 503, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Fatal /api/asr request failure:', err);
    metric('asr.transcribed', 1, { provider: 'none', language: 'unknown', outcome: 'error' });
    return Response.json(
      { ok: false, error: 'Failed to process audio transcription request.' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
