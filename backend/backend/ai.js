// One place that talks to Gemini. Every AI feature uses it, so they all get:
//  - a timeout (a slow answer never hangs the page)
//  - retry with a short wait when Google says "busy" (429 / 500 / 503)
//  - automatic fallback to another model if the first one is overloaded or retired
//  - safe JSON parsing (even if the model wraps the answer in ```json fences)
// Google retires models for new keys (2.5 and 2.0 now answer 404), so the light 3.x models come first; the live list from discover() is tried too
const FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest'];
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
let lastGood = null; // remember the model that worked, start with it next time

export const aiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

let found = null, foundAt = 0, listError = '';
// Ask Google which models this key can really use, so a retired or mistyped model name never breaks the AI
async function discover(force = false) {
  if (!aiConfigured()) return [];
  if (!force && found && Date.now() - foundAt < 3600e3) return found;
  try {
    const r = await fetch(`${BASE}?pageSize=200`, { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY }, signal: AbortSignal.timeout(6000) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { listError = `${r.status} ${data.error?.message || ''}`.trim(); return found || []; }
    listError = '';
    const names = (data.models || []).filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace('models/', ''))
      .filter((n) => /^gemini-/.test(n) && /flash/.test(n) && !/(image|tts|live|embed|audio|robotics|computer|vision|exp)/.test(n));
    const rank = (n) => [/preview/.test(n) ? 1 : 0, -parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0), /lite/.test(n) ? 1 : 0];
    names.sort((a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return a.localeCompare(b); });
    found = names; foundAt = Date.now();
    return found;
  } catch (e) { listError = e.name === 'TimeoutError' ? 'timed out while asking Google for the model list' : e.message; return found || []; }
}

async function modelList() {
  const first = [lastGood, process.env.GEMINI_MODEL].filter(Boolean);
  const live = await discover();
  const stable = FALLBACK_MODELS.filter((m) => live.includes(m)); // known fast models this key can use come before the newest (often slower) ones
  return [...new Set([...first, ...stable, ...live.slice(0, 3), ...FALLBACK_MODELS])].slice(0, 6);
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
  const tried = []; // what happened with each model, so the admin sees the real reason for every one
  const note = (m) => { lastError = m; tried.push(m); };

  for (const model of await modelList()) {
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
          if (!text) { note(`${model}: empty answer (${data.candidates?.[0]?.finishReason || 'no candidates'})`); break; }
          const parsed = parseJSON(text);
          lastGood = model;
          return parsed;
        }
        note(`${model}: ${status} ${data.error?.message || ''}`.trim().slice(0, 160));
        if (status === 401 || status === 403 || (status === 400 && /api key/i.test(data.error?.message || ''))) {
          const e = new Error('Gemini rejected the API key. Check GEMINI_API_KEY in backend/.env'); e.code = 'auth'; throw e;
        }
        if (status === 429 && /quota/i.test(data.error?.message || '')) break; // this model's free limit is used up: waiting will not help, try the next model at once
        if (status === 429 || status >= 500) { await sleep(700 * (attempt + 1)); continue; } // busy: wait, retry, then next model
        break; // 400 / 404 (wrong or retired model): go to the next model at once
      } catch (e) {
        if (e.code === 'auth') throw e;
        note(`${model}: ${e.name === 'AbortError' ? 'timed out' : e.message}`);
        if (e.name !== 'AbortError') break; // JSON or network problem: next model
      }
    }
  }
  const e = new Error(tried.length ? tried.join(' | ') : lastError); e.code = 'busy';
  throw e;
}

// A readable reason for the admin screens (never shown to shoppers)
export function aiMessage(e) {
  if (e.code === 'no_key' || e.code === 'auth') return e.message;
  return `AI could not answer (${e.message}). Open "Test AI connection" on the AI tools page to see which model works.`;
}

// Used by the "Test AI connection" button in the admin panel
export async function checkAI() {
  const out = { keySet: aiConfigured(), configuredModel: process.env.GEMINI_MODEL || '(not set)', available: [], listError: '', test: null };
  if (!out.keySet) return out;
  out.available = (await discover(true)).slice(0, 8);
  out.listError = listError;
  const t0 = Date.now();
  try { await askJSON('Return exactly this JSON: {"ok": true}', { total: 25000 }); out.test = { ok: true, model: lastGood, ms: Date.now() - t0 }; }
  catch (e) { out.test = { ok: false, error: e.message }; }
  return out;
}
