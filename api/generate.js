'use strict';

/**
 * Vercel serverless proxy za besplatne AI provajdere.
 *
 * POST /api/generate
 *   { provider, apiKey?, model, system?, prompt, maxTokens?, temperature?, json? }
 *   { action: 'listModels', provider, apiKey? }  →  { ok, provider, models: [...] }
 *
 * Ako korisnik ne pošalje apiKey, koristi se opcionalni ključ iz okruženja
 * (GEMINI_API_KEY, GROQ_API_KEY, ...). Ključevi se nikad ne loguju niti čuvaju.
 */

/*
 * Vercel funkcija ima maxDuration 300 s (Fluid Compute), pa ostavljamo ~15 s
 * rezerve da aplikacija na vrijeme dobije urednu JSON grešku umjesto prekida.
 */
const REQUEST_TIMEOUT_MS = 285000;
const DEFAULT_MAX_TOKENS = 6400;
const MAX_TOKENS_LIMIT = 16000;
/* Kratki pauze prije ponovnog pokušaja kada je model preopterećen (503). */
const OVERLOAD_RETRY_DELAYS = [1200, 3000];

class ProviderError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = 'ProviderError';
    this.status = status;
  }
}

const PROVIDERS = {
  gemini: {
    name: 'Google Gemini',
    env: 'GEMINI_API_KEY',
    call: callGemini,
  },
  groq: {
    name: 'Groq',
    env: 'GROQ_API_KEY',
    call: (opts) =>
      callOpenAiCompatible('https://api.groq.com/openai/v1/chat/completions', opts),
  },
  openrouter: {
    name: 'OpenRouter',
    env: 'OPENROUTER_API_KEY',
    call: (opts) =>
      callOpenAiCompatible('https://openrouter.ai/api/v1/chat/completions', opts, {
        'HTTP-Referer': 'https://priprema.vercel.app',
        'X-Title': 'Priprema',
      }),
  },
  mistral: {
    name: 'Mistral',
    env: 'MISTRAL_API_KEY',
    call: (opts) =>
      callOpenAiCompatible('https://api.mistral.ai/v1/chat/completions', opts),
  },
  cerebras: {
    name: 'Cerebras',
    env: 'CEREBRAS_API_KEY',
    call: (opts) =>
      callOpenAiCompatible('https://api.cerebras.ai/v1/chat/completions', opts),
  },
};

function fetchWithTimeout(url, options, timeoutMs = REQUEST_TIMEOUT_MS) {
  const opts = { ...options };
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    opts.signal = AbortSignal.timeout(timeoutMs);
  }
  return fetch(url, opts);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripKey(text, key) {
  let out = String(text || '');
  if (key && key.length >= 6) out = out.split(key).join('***');
  return out;
}

function extractProviderMessage(data, raw) {
  let msg = '';
  if (data) {
    if (typeof data === 'string') msg = data;
    else if (typeof data.error === 'string') msg = data.error;
    else if (data.error && typeof data.error === 'object') {
      if (typeof data.error.message === 'string') msg = data.error.message;
      else msg = JSON.stringify(data.error);
    } else if (typeof data.message === 'string') msg = data.message;
    else if (typeof data.detail === 'string') msg = data.detail;
    else if (Array.isArray(data) && data[0] && data[0].error) {
      msg = data[0].error.message || JSON.stringify(data[0].error);
    }
  }
  if (!msg && raw) msg = String(raw).replace(/<[^>]*>/g, ' ');
  return msg.replace(/\s+/g, ' ').trim().slice(0, 300);
}

function throwUpstream(status, data, raw, key, model) {
  const detailRaw = extractProviderMessage(data, raw);
  const detail = stripKey(detailRaw, key);
  const low = detail.toLowerCase();
  const suffix = detail ? ` Detalj provajdera: ${detail}` : '';

  if (
    status === 401 ||
    status === 403 ||
    /api key not valid|invalid api key|incorrect api key|invalid_api_key|unauthorized|authentication|unauthenticated/.test(low)
  ) {
    throw new ProviderError(
      `API ključ nije prihvaćen. Provjeri da li si zalijepio kompletan ključ i da li je aktivan.${suffix}`,
      401
    );
  }

  if (
    (status === 413 || status === 429 || /rate limit|request too large/.test(low)) &&
    /tokens per minute|\btpm\b/.test(low)
  ) {
    throw new ProviderError(
      `Prekoračen limit tokena po minuti (TPM) kod provajdera. Sačekaj oko minutu ili izaberi drugi model/provajder.${suffix}`,
      429
    );
  }

  if (
    status === 429 ||
    /rate limit|rate_limit|too many requests|quota|resource_exhausted|insufficient_quota|credits/.test(low)
  ) {
    throw new ProviderError(
      `Prekoračen limit ili kvota besplatnog plana. Sačekaj malo ili izaberi drugi model/provajder.${suffix}`,
      429
    );
  }

  if (
    status === 404 ||
    /model.*(not found|does not exist|not available|not exist|is not supported)|unknown model|not_found|no endpoints found/.test(low)
  ) {
    throw new ProviderError(
      `Izabrani model „${model}“ nije dostupan kod provajdera. Promijeni naziv modela u polju „Model“.${suffix}`,
      404
    );
  }

  if (
    status === 503 ||
    status === 529 ||
    /high demand|overloaded|over capacity|service unavailable/.test(low)
  ) {
    throw new ProviderError(
      `AI provajder je trenutno preopterećen (${status} — velika potražnja za modelom). Sačekaj malo i pokušaj ponovo ili izaberi drugi model/provajder.${suffix}`,
      503
    );
  }

  if (status === 400 || status === 422) {
    throw new ProviderError(
      `Provajder je odbio zahtjev (${status}).${suffix}`,
      400
    );
  }

  throw new ProviderError(
    `AI provajder je trenutno vratio grešku (${status}). Pokušaj ponovo.${suffix}`,
    502
  );
}

async function callOpenAiCompatible(url, opts, extraHeaders = {}) {
  const { key, model, system, prompt, maxTokens, temperature, reasoningEffort } = opts;

  const messages = [];
  if (system && system.trim()) messages.push({ role: 'system', content: system });
  messages.push({ role: 'user', content: prompt });

  const payload = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: false,
  };
  if (reasoningEffort) payload.reasoning_effort = reasoningEffort;

  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
      ...extraHeaders,
    },
    body: JSON.stringify(payload),
  });

  const raw = await res.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch (_) {
    data = null;
  }

  if (!res.ok) throwUpstream(res.status, data, raw, key, model);

  const choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
  if (!choice) {
    if (data && data.error) throwUpstream(502, data, raw, key, model);
    throw new ProviderError('AI provajder je vratio prazan ili neočekivan odgovor.');
  }

  const content = choice.message && choice.message.content;
  let text = '';
  if (typeof content === 'string') text = content;
  else if (Array.isArray(content)) {
    text = content
      .map((part) => (typeof part === 'string' ? part : part && (part.text || part.content) ? part.text || part.content : ''))
      .join('');
  } else if (content && typeof content === 'object' && typeof content.text === 'string') {
    text = content.text;
  }
  text = text.trim();

  if (!text) {
    const refusal = choice.message && choice.message.refusal;
    if (refusal) {
      throw new ProviderError(`Model je odbio zahtjev: ${String(refusal).slice(0, 200)}`);
    }
    throw new ProviderError('Model nije vratio nikakav tekst. Pokušaj ponovo ili promijeni model.');
  }

  const finish = choice.finish_reason || 'stop';
  return {
    content: text,
    finishReason: finish === 'length' ? 'length' : finish === 'stop' ? 'stop' : String(finish),
  };
}

/*
 * Gemini 3/4 modeli podrazumijevano "razmišljaju" (high/medium), što zna biti
 * sporije od minute i troši maxOutputTokens. Za strukturirani JSON je dovoljan
 * najniži nivo, pa generisanje bude višestruko brže. Stariji modeli ne podržavaju
 * thinkingLevel (npr. 2.5 Flash koristi thinkingBudget), pa ih ne diramo.
 */
function geminiThinkingConfig(model) {
  const m = String(model || '').toLowerCase();
  if (/^gemini-(3|4)([.-]|$)/.test(m)) {
    const supportsMinimal = /^gemini-(3\.6-flash|3\.5-flash-lite|3\.1-flash-lite|3-flash)/.test(m);
    return { thinkingLevel: supportsMinimal ? 'minimal' : 'low' };
  }
  if (/^gemini-2\.5-flash/.test(m)) return { thinkingBudget: 0 };
  return null;
}

/*
 * Groq gpt-oss modeli su "reasoning" modeli: podrazumijevano troše veliki dio
 * max_tokens na interno razmišljanje, pa JSON ostane prekinut. Nizak nivo
 * razmišljanja (reasoning_effort: low) skraćuje to na ~100 tokena i čuva
 * budžet za samu pripremu.
 */
function reasoningEffortFor(providerId, model) {
  if (providerId === 'groq' && /^openai\/gpt-oss/i.test(String(model || ''))) return 'low';
  return null;
}

/*
 * Groq besplatni plan računa limit tokena po minuti (TPM) kao
 * prompt + max_tokens. Ako je zahtjev odbijen (413/429), iz poruke pročitaj
 * limit, iskorištene tokene i tražene tokene pa preračunaj koliko max_tokens
 * još staje u limit. Vraća 0 ako se ne može sigurno smanjiti.
 */
function tpmAdjustedMaxTokens(message, currentMaxTokens) {
  const s = String(message || '');
  const lim = s.match(/limit\s+([\d,]+)/i);
  const req = s.match(/requested\s+([\d,]+)/i);
  if (!lim || !req) return 0;
  const limit = parseInt(lim[1].replace(/,/g, ''), 10);
  const requested = parseInt(req[1].replace(/,/g, ''), 10);
  if (!(limit > 0) || !(requested > 0)) return 0;
  const promptTokens = Math.max(0, requested - currentMaxTokens);
  let used = 0;
  const usedM = s.match(/used\s+([\d,]+)/i);
  if (usedM) used = parseInt(usedM[1].replace(/,/g, ''), 10) || 0;
  const safe = limit - used - promptTokens - 128;
  if (safe < 1024) return 0;
  const rounded = Math.floor(safe / 50) * 50;
  return rounded < currentMaxTokens ? rounded : 0;
}

async function callGemini(opts) {
  const { key, model, system, prompt, maxTokens, temperature, json } = opts;
  const cleanModel = String(model).replace(/^models\//, '');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`;

  const generationConfig = {
    temperature,
    maxOutputTokens: maxTokens,
  };
  if (json) generationConfig.responseMimeType = 'application/json';
  const thinkingConfig = geminiThinkingConfig(cleanModel);
  if (thinkingConfig) generationConfig.thinkingConfig = thinkingConfig;

  const payload = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig,
  };
  if (system && system.trim()) {
    payload.systemInstruction = { parts: [{ text: system }] };
  }

  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': key,
    },
    body: JSON.stringify(payload),
  });

  const raw = await res.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch (_) {
    data = null;
  }

  if (!res.ok) throwUpstream(res.status, data, raw, key, cleanModel);

  const feedback = data && data.promptFeedback;
  if (feedback && feedback.blockReason) {
    throw new ProviderError(
      `Gemini je blokirao zahtjev (${feedback.blockReason}). Preformuliši napomene ili pokušaj drugi model.`
    );
  }

  const cand = data && Array.isArray(data.candidates) ? data.candidates[0] : null;
  if (!cand) throw new ProviderError('Gemini nije vratio odgovor. Pokušaj ponovo ili promijeni model.');

  const parts = cand.content && Array.isArray(cand.content.parts) ? cand.content.parts : [];
  const text = parts
    .filter((p) => p && p.thought !== true)
    .map((p) => (typeof p.text === 'string' ? p.text : ''))
    .join('')
    .trim();

  if (!text) {
    if (cand.finishReason === 'SAFETY' || cand.finishReason === 'PROHIBITED_CONTENT') {
      throw new ProviderError('Gemini je blokirao odgovor zbog sigurnosnih pravila. Promijeni temu/napomene ili model.');
    }
    throw new ProviderError('Gemini nije vratio tekst. Pokušaj ponovo ili promijeni model.');
  }

  const fr = cand.finishReason || 'STOP';
  return {
    content: text,
    finishReason: fr === 'MAX_TOKENS' ? 'length' : fr === 'STOP' ? 'stop' : String(fr),
  };
}

/* ==========================================================================
   Lista dostupnih modela (POST { action: 'listModels', provider, apiKey? })
   ========================================================================== */

const LIST_TIMEOUT_MS = 15000;
const MAX_LISTED_MODELS = 120;
const GEMINI_EXCLUDE = /(embedding|tts|live|native-audio|image|audio|transcribe|robotics|computer-use|deep-research|antigravity|lyria|veo|imagen|nano-banana|decision|omni|genie)/i;
const GEMINI_PREFERRED = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-2.5-flash-lite',
];

function uniqueModels(list) {
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const id = String(raw || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function prioritizeModels(models, preferred) {
  const rest = preferred.length + 1;
  return models
    .map((id, i) => {
      const idx = preferred.indexOf(id);
      return { id, i, r: idx === -1 ? rest : idx };
    })
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, MAX_LISTED_MODELS)
    .map((x) => x.id);
}

async function getJson(url, headers, key) {
  const res = await fetchWithTimeout(url, { method: 'GET', headers }, LIST_TIMEOUT_MS);
  const raw = await res.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch (_) {
    data = null;
  }
  if (!res.ok) throwUpstream(res.status, data, raw, key || '', 'model');
  return data;
}

async function listProviderModels(providerId, key) {
  if (providerId === 'gemini') {
    const models = [];
    let pageToken = '';
    for (let page = 0; page < 4; page++) {
      const url =
        'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000' +
        (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
      const data = await getJson(url, { 'x-goog-api-key': key }, key);
      const arr = data && Array.isArray(data.models) ? data.models : [];
      for (const m of arr) {
        const name = String((m && m.name) || '').replace(/^models\//, '');
        const methods = Array.isArray(m && m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
        if (!name || !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(name)) continue;
        if (methods.length && !methods.includes('generateContent')) continue;
        if (GEMINI_EXCLUDE.test(name)) continue;
        models.push(name);
      }
      pageToken = (data && data.nextPageToken) || '';
      if (!pageToken || arr.length === 0) break;
    }
    return prioritizeModels(uniqueModels(models), GEMINI_PREFERRED);
  }

  if (providerId === 'groq') {
    const data = await getJson('https://api.groq.com/openai/v1/models', { Authorization: 'Bearer ' + key }, key);
    const ids = (Array.isArray(data && data.data) ? data.data : [])
      .map((m) => m && m.id)
      .filter((id) => id && !/(whisper|tts|orpheus|guard|safeguard|embed|moderation)/i.test(id));
    return prioritizeModels(uniqueModels(ids), [
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'qwen/qwen3.8-27b',
      'allam-2-7b',
    ]);
  }

  if (providerId === 'openrouter') {
    const headers = key ? { Authorization: 'Bearer ' + key } : {};
    const data = await getJson('https://openrouter.ai/api/v1/models', headers, key);
    const arr = Array.isArray(data && data.data) ? data.data : [];
    const ids = [];
    for (const m of arr) {
      const id = String((m && m.id) || '');
      if (!id || id.startsWith('~') || !id.endsWith(':free')) continue;
      const outMod =
        m && m.architecture && Array.isArray(m.architecture.output_modalities)
          ? m.architecture.output_modalities
          : ['text'];
      if (!outMod.includes('text')) continue;
      ids.push(id);
    }
    return prioritizeModels(uniqueModels(ids), [
      'google/gemma-4-31b-it:free',
      'google/gemma-4-26b-a4b-it:free',
      'z-ai/glm-5.3:free',
      'nvidia/nemotron-3.5-super-vl:free',
      'liquid/lfm-3-1.7b:free',
    ]);
  }

  if (providerId === 'mistral') {
    const data = await getJson('https://api.mistral.ai/v1/models', { Authorization: 'Bearer ' + key }, key);
    const arr = Array.isArray(data && data.data) ? data.data : [];
    const ids = [];
    for (const m of arr) {
      const id = String((m && m.id) || '');
      if (!id || /(embed|moderation|ocr|tts|transcribe|voxtral|audio|realtime|guard)/i.test(id)) continue;
      const cap = m && m.capabilities;
      if (cap && cap.completion_chat === false && cap.chat_completion === false) continue;
      ids.push(id);
    }
    return prioritizeModels(uniqueModels(ids), [
      'mistral-medium-latest',
      'mistral-small-latest',
      'mistral-large-latest',
      'ministral-8b-latest',
    ]);
  }

  if (providerId === 'cerebras') {
    const data = await getJson('https://api.cerebras.ai/v1/models', { Authorization: 'Bearer ' + key }, key);
    const ids = (Array.isArray(data && data.data) ? data.data : [])
      .map((m) => m && m.id)
      .filter((id) => id && !/(embed|whisper|tts|audio)/i.test(id));
    return prioritizeModels(uniqueModels(ids), ['gpt-oss-120b', 'qwen-3.8-27b', 'inkling-2-small']);
  }

  throw new ProviderError('Nepoznat AI provajder.', 400);
}

function parseBody(req) {
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (_) {
      throw new ProviderError('Neispravan JSON zahtjev.', 400);
    }
  }
  if (!body || typeof body !== 'object') {
    throw new ProviderError('Nedostaje tijelo zahtjeva.', 400);
  }
  return body;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const configured = {};
    for (const [id, p] of Object.entries(PROVIDERS)) {
      configured[id] = Boolean((process.env[p.env] || '').trim());
    }
    return res.status(200).json({ ok: true, configured });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Metoda nije dozvoljena.' });
  }

  try {
    const body = parseBody(req);

    const providerId = String(body.provider || '').trim().toLowerCase();
    const provider = PROVIDERS[providerId];
    if (!provider) throw new ProviderError('Nepoznat AI provajder.', 400);

    const providedKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    if (providedKey.length > 500) throw new ProviderError('Neispravan API ključ.', 400);
    const envKey = (process.env[provider.env] || '').trim();
    const key = providedKey || envKey;

    // Akcija: lista dostupnih modela (za dinamičko osvježavanje padajuće liste)
    if (String(body.action || '').trim().toLowerCase() === 'listmodels' || body.listModels === true) {
      if (!key && providerId !== 'openrouter') {
        throw new ProviderError(
          `Nedostaje API ključ za ${provider.name}. Unesi ga u aplikaciji ili ga postavi kao ${provider.env} na serveru.`,
          400
        );
      }
      try {
        const models = await listProviderModels(providerId, key);
        return res.status(200).json({ ok: true, provider: providerId, models });
      } catch (err) {
        if (err instanceof ProviderError) {
          const status = err.status >= 400 && err.status < 600 ? err.status : 502;
          return res.status(status).json({ error: stripKey(err.message, key) });
        }
        if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
          return res.status(504).json({ error: 'Provajder nije odgovorio na vrijeme. Pokušaj ponovo.' });
        }
        console.error('Greška pri učitavanju liste modela:', err && err.message ? err.message : err);
        return res.status(502).json({
          error: 'Ne mogu da učitam listu modela od provajdera. Provjeri internet vezu i pokušaj ponovo.',
        });
      }
    }

    const model = String(body.model || '').trim();
    if (!model || model.length > 120 || !/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/.test(model)) {
      throw new ProviderError('Neispravan naziv modela.', 400);
    }

    const system = typeof body.system === 'string' ? body.system : '';
    if (system.length > 12000) throw new ProviderError('Sistemski upit je predugačak.', 400);

    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    if (!prompt.trim()) throw new ProviderError('Nedostaje upit za AI.', 400);
    if (prompt.length > 30000) throw new ProviderError('Upit je predugačak (najviše 30.000 znakova).', 400);

    if (!key) {
      throw new ProviderError(
        `Nedostaje API ključ za ${provider.name}. Unesi ga u aplikaciji ili ga postavi kao ${provider.env} na serveru.`,
        400
      );
    }

    const nTokens = Number(body.maxTokens);
    const maxTokens = Number.isFinite(nTokens)
      ? Math.min(MAX_TOKENS_LIMIT, Math.max(128, Math.round(nTokens)))
      : DEFAULT_MAX_TOKENS;

    const nTemp = Number(body.temperature);
    const temperature = Number.isFinite(nTemp) ? Math.min(1, Math.max(0, nTemp)) : 0.2;

    const callOpts = {
      key,
      model,
      system,
      prompt,
      maxTokens,
      temperature,
      json: body.json !== false,
      reasoningEffort: reasoningEffortFor(providerId, model),
    };

    // Neki modeli dozvoljavaju manji max_tokens od traženog (npr. 8192 ili 4096).
    // U tom slučaju provajder vrati 400 — smanji limit i pokušaj ponovo.
    // Isto važi za Groq TPM limit (413/429): preračunaj max_tokens da stane u limit.
    const tokenCapPattern = /max[_ -]?(tokens?|completion|output)|maximum.{0,30}token|token.{0,20}(limit|large)|preduga|dužin/i;
    const tpmPattern = /tokens per minute|\btpm\b/i;
    let result;
    for (let tokenTry = 0; tokenTry < 5; tokenTry++) {
      // Preopterećeni model (503) često proradi nakon par sekundi — pokušaj još 2 puta.
      const startedAt = Date.now();
      try {
        for (let attempt = 0; ; attempt++) {
          try {
            result = await provider.call(callOpts);
            break;
          } catch (err) {
            const overloaded = err instanceof ProviderError && err.status === 503;
            const delay = OVERLOAD_RETRY_DELAYS[attempt];
            if (overloaded && delay !== undefined && Date.now() - startedAt < 60000) {
              await sleep(delay);
              continue;
            }
            throw err;
          }
        }
        break;
      } catch (err) {
        if (
          tokenTry < 4 &&
          err instanceof ProviderError &&
          err.status === 429 &&
          tpmPattern.test(err.message)
        ) {
          const adjusted = tpmAdjustedMaxTokens(err.message, callOpts.maxTokens);
          if (adjusted > 0) {
            callOpts.maxTokens = adjusted;
            continue;
          }
        }
        if (
          tokenTry < 4 &&
          callOpts.maxTokens > 4096 &&
          err instanceof ProviderError &&
          err.status === 400 &&
          tokenCapPattern.test(err.message)
        ) {
          callOpts.maxTokens = callOpts.maxTokens > 8192 ? 8192 : 4096;
          continue;
        }
        throw err;
      }
    }

    return res.status(200).json({
      ok: true,
      provider: providerId,
      model,
      content: result.content,
      finishReason: result.finishReason,
    });
  } catch (err) {
    if (err instanceof ProviderError) {
      const status = err.status >= 400 && err.status < 600 ? err.status : 502;
      return res.status(status).json({ error: stripKey(err.message, '') });
    }
    if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      return res.status(504).json({
        error: `AI provajder nije odgovorio u ${Math.round(REQUEST_TIMEOUT_MS / 1000)} sekundi. Pokušaj ponovo ili izaberi drugi model.`,
      });
    }
    if (err && err.name === 'TypeError' && /fetch failed|network|ENOTFOUND|ECONN/i.test(String(err.message || ''))) {
      return res.status(502).json({
        error: 'Ne mogu da se povežem sa AI provajderom. Provjeri internet vezu i pokušaj ponovo.',
      });
    }
    console.error('Neočekivana greška u /api/generate:', err && err.message ? err.message : err);
    return res.status(500).json({ error: 'Došlo je do neočekivane serverske greške. Pokušaj ponovo.' });
  }
};
