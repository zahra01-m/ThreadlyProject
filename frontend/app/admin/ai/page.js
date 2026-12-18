'use client';
import { useState } from 'react';
import { api } from '../../../lib/api';

export default function AITools() {
  const [out, setOut] = useState('');
  async function run(e, path) {
    e.preventDefault();
    setOut('Writing...');
    try {
      const d = await api(path, 'POST', Object.fromEntries(new FormData(e.target)));
      setOut(d.options ? d.options.join('\n\n')
        : `Title: ${d.title}\n\n${d.description}\n\nTags: ${d.tags?.join(', ')}\n\nMeta: ${d.metaDescription}`);
    } catch (err) { setOut(err.message); }
  }
  return (<>
    <h1>Admin: AI Tools</h1>
    <h2>Product content</h2>
    <form onSubmit={(e) => run(e, '/api/ai/content')}>
      <input name="keywords" placeholder="pink lawn 3-piece, Eid" required />{' '}<button>Draft</button>
    </form>
    <h2>Marketing assistant</h2>
    <form onSubmit={(e) => run(e, '/api/ai/marketing')}>
      <select name="type"><option>Instagram caption</option><option>email subject line</option><option>newsletter</option><option>ad copy</option></select>{' '}
      <input name="topic" placeholder="Winter collection" required />{' '}<button>Write</button>
    </form>
    <p>Review and edit before you use it.</p>
    <pre style={{ whiteSpace: 'pre-wrap' }}>{out}</pre>
  </>);
}
