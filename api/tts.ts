import { metric } from '@vercel/functions';

type SupportedTTSLang =
  | 'twi-asante'
  | 'twi-akuapem'
  | 'fante'
  | 'ga'
  | 'ewe'
  | 'dagbani'
  | 'en-gh';

const KHAYA_LANG_MAP: Record<Exclude<SupportedTTSLang, 'en-gh'>, string> = {
  'twi-asante': 'twi',
  'twi-akuapem': 'atw',
  'fante': 'fat',
  'ga': 'gaa',
  'ewe': 'ewe',
  'dagbani': 'dag'
};

const ALLOWED_ABENA_VOICES = new Set([
  'abena_twi_lite',
  'abena_twi_medium',
  'abena_twi_high',
  'ama_twi_medium',
  'ama_twi_high',
  'yaa_twi_medium',
  'yaa_twi_high',
  'kofi_twi_medium',
  'kofi_twi_high',
  'maame_fante_medium',
  'maame_fante_high',
  'mawuli_ewe',
  'akua_eng',
  'akua_eng_medium',
  'kwabena_eng',
  'kwabena_eng_medium'
]);

const VALID_LANGS = new Set<SupportedTTSLang>([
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

const EDGE_CACHE_HEADER =
  'public, max-age=604800, s-maxage=31536000, stale-while-revalidate=86400';

function normalizeSpokenText(rawText: string, lang: SupportedTTSLang): string {
  let clean = rawText
    .normalize('NFC')
    .replace(/\s*\/\s*[^,!?.]+/g, '') // speak primary form rather than reading alternatives
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (lang === 'dagbani') {
    // Normalize voiced velar fricative for voices trained on standard Ghana orthography
    clean = clean.replace(/ɣ/g, 'gh').replace(/Ɣ/g, 'Gh');
  }

  return clean.slice(0, 480);
}

function resolveAbenaVoice(
  lang: SupportedTTSLang,
  gender: string,
  quality: string,
  requestedVoice: string
): { voiceId: string; providerTag: string } {
  if (requestedVoice && requestedVoice !== 'auto' && ALLOWED_ABENA_VOICES.has(requestedVoice)) {
    // Ensure English subtitle requests still use Ghanaian English rather than Twi voice
    if (lang === 'en-gh') {
      return {
        voiceId: gender === 'male' ? 'kwabena_eng' : 'akua_eng',
        providerTag: 'abena-native'
      };
    }
    return { voiceId: requestedVoice, providerTag: 'abena-native' };
  }

  const isStudio = quality === 'studio';

  switch (lang) {
    case 'en-gh':
      return {
        voiceId:
          gender === 'male'
            ? isStudio
              ? 'kwabena_eng_medium'
              : 'kwabena_eng'
            : isStudio
            ? 'akua_eng_medium'
            : 'akua_eng',
        providerTag: 'abena-native'
      };

    case 'twi-asante':
      if (gender === 'male') {
        return {
          voiceId: isStudio ? 'kofi_twi_high' : 'kofi_twi_medium',
          providerTag: 'abena-native'
        };
      }
      if (gender === 'child') {
        return { voiceId: 'yaa_twi_medium', providerTag: 'abena-native' };
      }
      return {
        voiceId: isStudio ? 'abena_twi_medium' : 'abena_twi_lite',
        providerTag: 'abena-native'
      };

    case 'twi-akuapem':
      if (gender === 'male') {
        return { voiceId: 'kofi_twi_medium', providerTag: 'abena-native' };
      }
      if (gender === 'child') {
        return { voiceId: 'yaa_twi_medium', providerTag: 'abena-native' };
      }
      return {
        voiceId: isStudio ? 'ama_twi_medium' : 'abena_twi_lite',
        providerTag: 'abena-native'
      };

    case 'fante':
      return {
        voiceId: isStudio ? 'maame_fante_high' : 'maame_fante_medium',
        providerTag: 'abena-native'
      };

    case 'ewe':
      return {
        voiceId: 'mawuli_ewe',
        providerTag: 'abena-native'
      };

    case 'ga':
      return {
        voiceId: gender === 'male' ? 'kofi_twi_medium' : 'abena_twi_lite',
        providerTag: 'abena-kwa-proxy'
      };

    case 'dagbani':
      return {
        voiceId: gender === 'male' ? 'kofi_twi_medium' : 'abena_twi_lite',
        providerTag: 'abena-ghana-proxy'
      };
  }
}

async function synthesizeWithKhaya(
  text: string,
  lang: Exclude<SupportedTTSLang, 'en-gh'>,
  gender: string,
  apiKey: string
): Promise<{ audio: ArrayBuffer; contentType: string; voice: string } | null> {
  const khayaLang = KHAYA_LANG_MAP[lang];
  const speakerId = gender === 'male' ? 'male_low' : 'female';

  const res = await fetch('https://api.khaya.ai/tts/v1/synthesize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      text,
      language: khayaLang,
      speaker_id: speakerId,
      format: 'mp3',
      stream: false
    }),
    signal: AbortSignal.timeout(25000)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error(`Khaya TTS error (${res.status}) for ${khayaLang}:`, errText.slice(0, 200));
    return null;
  }

  const audio = await res.arrayBuffer();
  if (audio.byteLength < 256) {
    console.error(`Khaya TTS returned empty audio for ${khayaLang}`);
    return null;
  }

  return {
    audio,
    contentType: res.headers.get('content-type') || 'audio/mpeg',
    voice: `khaya-${khayaLang}-${speakerId}`
  };
}

async function synthesizeWithAbena(
  text: string,
  lang: SupportedTTSLang,
  gender: string,
  quality: string,
  requestedVoice: string,
  speed: number
): Promise<{ audio: ArrayBuffer; contentType: string; voice: string; provider: string } | null> {
  const { voiceId, providerTag } = resolveAbenaVoice(lang, gender, quality, requestedVoice);
  const clampedSpeed = Math.max(0.7, Math.min(1.4, speed || 1.0));

  const res = await fetch('https://abena.mobobi.com/playground/api/v1/tts/synthesize/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      text,
      voice: voiceId,
      speed: clampedSpeed
    }),
    signal: AbortSignal.timeout(45000)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error(`Abena TTS error (${res.status}) for ${voiceId}:`, errText.slice(0, 200));
    return null;
  }

  const data = (await res.json()) as {
    status?: string;
    audio_base64?: string;
    mime_type?: string;
  };

  if (data.status !== 'success' || !data.audio_base64) {
    console.error(`Abena TTS malformed response for ${voiceId}`);
    return null;
  }

  const binary = Buffer.from(data.audio_base64, 'base64');
  const audioBuffer = binary.buffer.slice(
    binary.byteOffset,
    binary.byteOffset + binary.byteLength
  );
  return {
    audio: audioBuffer,
    contentType: data.mime_type || 'audio/wav',
    voice: voiceId,
    provider: providerTag
  };
}

async function handleSynthesis(params: {
  text: string;
  lang: SupportedTTSLang;
  gender: string;
  voice: string;
  quality: string;
  speed: number;
  allowEdgeCache: boolean;
}): Promise<Response> {
  const startedAt = performance.now();
  const cleanText = normalizeSpokenText(params.text, params.lang);

  if (!cleanText) {
    return Response.json(
      { error: 'Text is required for speech synthesis.' },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const khayaApiKey = process.env.KHAYA_API_KEY?.trim();

  // Tier 1: Khaya AI Studio (all 6 Ghanaian languages natively when KHAYA_API_KEY is configured)
  if (khayaApiKey && params.lang !== 'en-gh' && params.voice === 'auto') {
    try {
      const khaya = await synthesizeWithKhaya(cleanText, params.lang, params.gender, khayaApiKey);
      if (khaya) {
        const durationMs = performance.now() - startedAt;
        metric('tts.synthesized', 1, {
          provider: 'khaya',
          language: params.lang,
          outcome: 'success'
        });
        metric('tts.duration_ms', durationMs, { provider: 'khaya', language: params.lang });

        return new Response(khaya.audio, {
          status: 200,
          headers: {
            ...CORS_HEADERS,
            'Content-Type': khaya.contentType,
            'X-TTS-Provider': 'khaya-studio',
            'X-TTS-Voice': khaya.voice,
            'Cache-Control': params.allowEdgeCache ? EDGE_CACHE_HEADER : 'no-store'
          }
        });
      }
    } catch (err) {
      console.error('Khaya TTS unexpected failure, falling back to Abena AI:', err);
    }
  }

  // Tier 2: Abena AI Native Ghanaian Neural Voices (live out-of-the-box, zero API key)
  try {
    const abena = await synthesizeWithAbena(
      cleanText,
      params.lang,
      params.gender,
      params.quality,
      params.voice,
      params.speed
    );

    if (abena) {
      const durationMs = performance.now() - startedAt;
      metric('tts.synthesized', 1, {
        provider: abena.provider,
        language: params.lang,
        outcome: 'success'
      });
      metric('tts.duration_ms', durationMs, { provider: abena.provider, language: params.lang });

      return new Response(abena.audio, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': abena.contentType,
          'X-TTS-Provider': abena.provider,
          'X-TTS-Voice': abena.voice,
          'Cache-Control': params.allowEdgeCache ? EDGE_CACHE_HEADER : 'no-store'
        }
      });
    }
  } catch (err) {
    console.error('Abena TTS synthesis failure:', err);
  }

  const durationMs = performance.now() - startedAt;
  metric('tts.synthesized', 1, { provider: 'none', language: params.lang, outcome: 'error' });
  metric('tts.duration_ms', durationMs, { provider: 'none', language: params.lang });

  return Response.json(
    { error: 'Unable to synthesize speech from upstream Ghanaian neural providers.' },
    { status: 502, headers: CORS_HEADERS }
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  const url = new URL(request.url);

  if (url.searchParams.get('mode') === 'status') {
    const khayaConfigured = Boolean(process.env.KHAYA_API_KEY?.trim());
    return Response.json(
      {
        ok: true,
        khayaConfigured,
        abenaAvailable: true,
        nativeDialectsOutOfBox: ['twi-asante', 'twi-akuapem', 'fante', 'ewe', 'en-gh'],
        khayaNativeDialects: ['twi-asante', 'twi-akuapem', 'fante', 'ga', 'ewe', 'dagbani']
      },
      {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Cache-Control': 'no-store'
        }
      }
    );
  }

  const rawLang = (url.searchParams.get('lang') || 'twi-asante') as SupportedTTSLang;
  const lang: SupportedTTSLang = VALID_LANGS.has(rawLang) ? rawLang : 'twi-asante';
  const text = url.searchParams.get('text') || '';
  const gender = url.searchParams.get('gender') || 'female';
  const voice = url.searchParams.get('voice') || 'auto';
  const quality = url.searchParams.get('quality') || 'fast';
  const speed = parseFloat(url.searchParams.get('speed') || '1.0');

  return handleSynthesis({
    text,
    lang,
    gender,
    voice,
    quality,
    speed: Number.isFinite(speed) ? speed : 1.0,
    allowEdgeCache: true
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      lang?: string;
      gender?: string;
      voice?: string;
      quality?: string;
      speed?: number;
    };

    const rawLang = (body.lang || 'twi-asante') as SupportedTTSLang;
    const lang: SupportedTTSLang = VALID_LANGS.has(rawLang) ? rawLang : 'twi-asante';

    return handleSynthesis({
      text: body.text || '',
      lang,
      gender: body.gender || 'female',
      voice: body.voice || 'auto',
      quality: body.quality || 'fast',
      speed: typeof body.speed === 'number' ? body.speed : 1.0,
      allowEdgeCache: false
    });
  } catch (err) {
    console.error('Invalid POST body to /api/tts:', err);
    return Response.json(
      { error: 'Invalid JSON request payload.' },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
