// One place that talks to Gemini. Every AI feature uses it, so they all get:
//  - a timeout (a slow answer never hangs the page)
//  - retry with a short wait when Google says "busy" (429 / 500 / 503)
//  - automatic fallback to another model if the first one is overloaded or retired
//  - safe JSON parsing (even if the model wraps the answer in ```json fences)
const FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite'];
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
let lastGood = null; // remember the model that worked, start with it next time

export const aiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

function modelList() {
  const first = [lastGood, process.env.GEMINI_MODEL].filter(Boolean);
  return [...new Set([...first, ...FALLBACK_MODELS])];
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function parseJSON(text) {
  const clean = String(text || '').replace(/```json|```/gi, '').trim();
  try { return JSON.parse(clean); } catch { /* try to cut out the object */ }
  const a = clean.indexOf('{'), b = clean.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(clean.slice(a, b + 1));
  throw new Error('AI returned text that is not JSON');
}

async function callOnce(model, body, timeoutMs) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${BASE}/${model}:generateContent`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    return { status: r.status, ok: r.ok, data };
  } finally { clearTimeout(timer); }
}

/**
 * Ask Gemini for a JSON answer.
 * @param {string|Array} input  a prompt string, or chat turns [{role:'user'|'model', text}]
 * @param {{system?: string, timeout?: number}} opt
 */
export async function askJSON(input, { system, timeout = 15000, total = 30000 } = {}) {
  const started = Date.now(); // overall limit, so the visitor never waits more than `total` ms
  if (!aiConfigured()) { const e = new Error('GEMINI_API_KEY is missing in backend/.env'); e.code = 'no_key'; throw e; }
  const contents = Array.isArray(input)
    ? input.map((m) => ({ role: m.role, parts: [{ text: m.text }] }))
    : [{ role: 'user', parts: [{ text: input }] }];
  let lastError = 'unknown error';

  for (const model of modelList()) {
    if (Date.now() - started > total - 1500) break;
    const body = {
      contents,
      ...(system && { systemInstruction: { parts: [{ text: system }] } }),
      generationConfig: {
        responseMimeType: 'application/json', temperature: 0.5,
        ...(model.includes('2.5') && !model.includes('lite') && { thinkingConfig: { thinkingBudget: 0 } }), // fast answers
      },
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = total - (Date.now() - started);
      if (left < 1500) break;
      try {
        const { status, ok, data } = await callOnce(model, body, Math.min(timeout, left));
        if (ok) {
          const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
          if (!text) { lastError = `${model}: empty answer (${data.candidates?.[0]?.finishReason || 'no candidates'})`; break; }
          const parsed = parseJSON(text);
          lastGood = model;
          return parsed;
        }
        lastError = `${model}: ${status} ${data.error?.message || ''}`.trim();
        if (status === 401 || status === 403 || (status === 400 && /api key/i.test(data.error?.message || ''))) {
          const e = new Error('Gemini rejected the API key. Check GEMINI_API_KEY in backend/.env'); e.code = 'auth'; throw e;
        }
        if (status === 429 || status >= 500) { await sleep(700 * (attempt + 1)); continue; } // busy: wait, retry, then next model
        break; // 400 / 404 (wrong or retired model): go to the next model at once
      } catch (e) {
        if (e.code === 'auth') throw e;
        lastError = `${model}: ${e.name === 'AbortError' ? 'timed out' : e.message}`;
        if (e.name !== 'AbortError') break; // JSON or network problem: next model
      }
    }
  }
  const e = new Error(lastError); e.code = 'busy';
  throw e;
}
