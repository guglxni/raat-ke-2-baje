// Every call to Sarvam's thinking and speaking models goes through here, so there is one place that adds the key,
// sets a time limit and gives up quietly. Null means that it did not work, and the game goes on with its script.
//   decide  typed answers to questions, about words or pictures, with a probability for each
//   chat    one line written by a character
//   think   the next move of an agent: which of its tools it wants to use
//   voice   that line spoken, as mp3
//   guard   who may spend the key: only our own page, only players who are allowed, only so often
import { address } from './players.mjs';

const SARVAM = 'https://api.sarvam.ai';
// Who speaks for Mummy in the recordings. These belong to a newer voice model than Sarvam's default, so they are
// only used once SARVAM_TTS_MODEL names it. Until then, and in Punjabi, she has a voice of the default model.
const MUMMY = {
  hi: 'priya_hi_recovery',
  en: 'simran_en_recovery',
  kn: 'chaitra_kn_conversation',
  ta: 'thenmozhi_ta_customer',
  te: 'harika_te_stories_dramatic',
  ml: 'anagha_ml_companion',
  mr: 'ishita_mr_conversational',
  gu: 'pooja_gu_conversational',
  bn: 'roopa_bn_conversational',
  od: 'barsha_or_stories',
};
const setting = (name, lang) => process.env[`${name}_${lang.toUpperCase()}`] || process.env[name];

async function post(path, body, ms, call) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) return null;
  const signal = AbortSignal.timeout(ms);
  const send = () =>
    call(SARVAM + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'api-subscription-key': key },
      body: JSON.stringify(body),
      signal,
    });
  try {
    let res = await send();
    if (res.status === 429 && ms > 2000) {
      await new Promise((r) => setTimeout(r, 500)); // too many at once, which is usually over in a moment
      res = await send();
    }
    if (res.ok) return res;
    // What Sarvam objects to, never what the player said.
    console.warn(`Sarvam said ${res.status} to ${path}`);
  } catch (e) {
    console.warn(`Sarvam did not answer ${path}:`, e.name);
  }
  return null;
}

// questions: { name: { type: 'noul' | 'choice' | 'score', instructions, criteria } }, as in the Decisions API.
// Several yes/no questions (noul) judge far better than one with many choices.
export async function decide({ state, images, questions, ms = 5000 }, { call = fetch } = {}) {
  const model = images?.length
    ? process.env.SARVAM_NOTE_MODEL || 'clef'
    : process.env.SARVAM_DECIDE_MODEL || 'sarvam-prism';
  const res = await post(
    '/v2/systemone',
    { model, state, ...(images?.length && { images }), questions },
    ms,
    call,
  );
  return (await res?.json().catch(() => null))?.answers ?? null;
}

export async function chat(
  { system, messages, model, maxTokens = 120, temperature = 0.7, ms = 5000 },
  { call = fetch } = {},
) {
  const res = await post(
    '/v2/chat/completions',
    {
      model: model || process.env.SARVAM_CHAT_MODEL || 'sarvam-105b-conversations',
      messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages],
      max_tokens: maxTokens,
      temperature,
    },
    ms,
    call,
  );
  const choice = (await res?.json().catch(() => null))?.choices?.[0];
  if (choice?.finish_reason === 'length') return null; // half a sentence is worse than none
  return choice?.message?.content?.trim() || null;
}

// Like chat, but the model has to pick from `tools`. `must` names the only one it may use now. Returns its message,
// with tool_calls, to be put back in `messages`.
export async function think({ messages, tools, must, maxTokens = 300, ms = 4000 }, { call = fetch } = {}) {
  const res = await post(
    '/v2/chat/completions',
    {
      model: process.env.SARVAM_CHAT_MODEL || 'sarvam-105b-conversations',
      messages,
      tools,
      tool_choice: must ? { type: 'function', function: { name: must } } : 'required',
      max_tokens: maxTokens,
      temperature: 0.7,
    },
    ms,
    call,
  );
  const message = (await res?.json().catch(() => null))?.choices?.[0]?.message;
  return message?.tool_calls?.length
    ? { role: 'assistant', content: message.content ?? '', tool_calls: message.tool_calls }
    : null;
}

// The mp3 as a Buffer, or with stream: true as a stream that starts long before the sentence is finished.
// Without a speaker it is Mummy. A speaker has to belong to the model, or Sarvam refuses.
export async function voice(
  { text, lang, speaker, model, pace = 1, stream = false, ms = 6000 },
  { call = fetch } = {},
) {
  if (!speaker) {
    speaker = setting('SARVAM_TTS_SPEAKER', lang);
    model ??= setting('SARVAM_TTS_MODEL', lang);
    if (!speaker && !MUMMY[lang]) model = undefined;
    speaker ||= (model && MUMMY[lang]) || 'priya';
  }
  const res = await post(
    '/text-to-speech/stream',
    {
      text,
      language_code: `${lang}-IN`,
      pace,
      output_audio_codec: 'mp3',
      speech_sample_rate: 24000,
      ...(speaker && { speaker }),
      ...(model && { model }),
    },
    ms,
    call,
  );
  if (!res) return null;
  if (stream) return res.body;
  const mp3 = await res.arrayBuffer().catch(() => null);
  return mp3?.byteLength ? Buffer.from(mp3) : null;
}

const A_MINUTE = 40; // requests from one address
const seen = new Map();
setInterval(() => seen.clear(), 60_000).unref();

// Checks a POST and reads it. Returns { player, body }, with JSON already parsed and anything else as a Buffer,
// or null when it has already answered with a refusal. With `kind` it also counts against the day's limit.
export async function guard(req, res, { players, maxBytes = 10_000, kind } = {}) {
  const refuse = (status) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end('{}');
    return null;
  };
  if (req.method !== 'POST') return refuse(405);
  // Another website open in the same browser must not be able to spend the key.
  let from = '';
  try {
    from = new URL(req.headers.origin).host;
  } catch {}
  if (!from || from !== req.headers.host) return refuse(403);
  const who = address(req);
  seen.set(who, (seen.get(who) ?? 0) + 1);
  if (seen.get(who) > A_MINUTE) return refuse(429);
  const player = await players.who(req);
  if (!player) return refuse(401);
  const parts = [];
  let size = 0;
  for await (const part of req) {
    if ((size += part.length) > maxBytes) return refuse(413);
    parts.push(part);
  }
  let body = Buffer.concat(parts);
  if (!/^(audio\/|application\/octet-stream)/.test(req.headers['content-type'] ?? '')) {
    try {
      body = JSON.parse(body);
    } catch {}
    if (!body || typeof body !== 'object' || Buffer.isBuffer(body)) return refuse(400);
  }
  if (kind && !players.count(kind, player)) return refuse(429);
  return { player, body };
}
