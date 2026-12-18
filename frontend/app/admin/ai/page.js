'use client';
import { useState } from 'react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/toast';

export default function AITools() {
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState(null);
  const [checking, setChecking] = useState(false);

  async function run(e, path) {
    e.preventDefault();
    setBusy(true); setOut('Writing... (can take up to 30 seconds)');
    try {
      const d = await api(path, 'POST', Object.fromEntries(new FormData(e.target)));
      setOut(d.options ? d.options.join('\n\n')
        : `Title: ${d.title}\n\n${d.description}\n\nTags: ${d.tags?.join(', ')}\n\nMeta: ${d.metaDescription}`);
    } catch (err) { setOut(err.message); }
    setBusy(false);
  }
  async function test() {
    setChecking(true); setCheck(null);
    try { setCheck(await api('/api/admin/ai-check')); } catch (err) { setCheck({ failed: err.message }); }
    setChecking(false);
  }
  const hint = !check ? '' : check.failed ? `Could not reach the backend: ${check.failed}`
    : !check.keySet ? 'GEMINI_API_KEY is empty. Create a key at aistudio.google.com/apikey, paste it in backend/.env and restart the backend.'
    : /\b(400|401|403)\b/.test(check.listError || '') || /rejected/i.test(check.test?.error || '') ? 'Google rejected the key. Create a NEW key at aistudio.google.com/apikey, replace GEMINI_API_KEY in backend/.env and restart the backend.'
    : check.test?.ok ? `Working. The model in use is ${check.test.model} (${check.test.ms} ms). Optional: set GEMINI_MODEL=${check.test.model} in backend/.env.`
    : /429/.test(check.test?.error || '') ? 'The free daily or per-minute limit is used up. Wait a while, or enable billing / use another key.'
    : 'No model answered. Read the technical details below and send them to your developer.';

  return (<>
    <h1>AI tools</h1>
    <div className="card">
      <h3>Test AI connection</h3>
      <p>If the tools below fail, press this first. It shows the real reason.</p>
      <button onClick={test} disabled={checking}>{checking ? 'Testing...' : 'Test AI connection'}</button>
      {check && <>
        <p><b>{check.test?.ok ? '✅ ' : '⚠️ '}{hint}</b></p>
        <details><summary>Technical details</summary>
          <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(check, null, 2)}</pre></details>
      </>}
    </div>
    <div className="card">
      <h3>Product content</h3>
      <form onSubmit={(e) => run(e, '/api/ai/content')} className="row">
        <input name="keywords" placeholder="pink lawn 3-piece, Eid" required /><button disabled={busy}>Draft</button>
      </form>
    </div>
    <div className="card">
      <h3>Marketing assistant</h3>
      <form onSubmit={(e) => run(e, '/api/ai/marketing')} className="row">
        <select name="type"><option>Instagram caption</option><option>email subject line</option><option>newsletter</option><option>ad copy</option></select>
        <input name="topic" placeholder="Winter collection" required /><button disabled={busy}>Write</button>
      </form>
    </div>
    <p>Review and edit before you use it.</p>
    {out && <div className="card"><pre style={{ whiteSpace: 'pre-wrap', margin: 0, fontFamily: 'inherit' }}>{out}</pre>
      <button className="ghost" onClick={() => navigator.clipboard.writeText(out).then(() => toast('Copied'))}>Copy</button></div>}
  </>);
}
