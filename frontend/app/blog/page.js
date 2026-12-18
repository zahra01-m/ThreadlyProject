import Link from 'next/link';
import { API } from '../../lib/seo';
import { opt } from '../../lib/img';
import { cover, tagOf, dateOf } from '../../lib/blog';

export const metadata = { title: 'Blog', description: 'Fashion tips, outfit ideas and size guides from Threadly.' };

async function getPosts() {
  try { const r = await fetch(`${API}/api/posts`, { next: { revalidate: 60 } }); return r.ok ? { posts: await r.json() } : { posts: [], failed: true }; }
  catch { return { posts: [], failed: true }; }
}
const Meta = ({ p }) => <span className="meta">{dateOf(p.createdAt)}{p.readMins ? ` · ${p.readMins} min read` : ''}</span>;

export default async function Blog() {
  const { posts, failed } = await getPosts();
  const [first, ...rest] = posts;
  return (<>
    <div className="blog-head">
      <small>THE THREADLY JOURNAL</small>
      <h1>Style notes &amp; <em>guides</em></h1>
      <p>Outfit ideas, fabric care and shopping tips for every season.</p>
    </div>
    {!posts.length && <div className="empty"><div className="emoji">📝</div>
      <p>{failed ? 'The blog could not be loaded right now. Please refresh in a moment.' : 'New stories are coming soon.'}</p>
      <Link className="btn" href="/">Back to shop</Link></div>}
    {first && <Link href={`/blog/${first.slug}`} className="post-feature">
      <div className="pic"><img src={opt(cover(first), 1000)} alt={first.title} width="1000" height="700" fetchPriority="high" decoding="async" /></div>
      <div className="txt"><span className="tag">{tagOf(first)}</span><h2>{first.title}</h2><p>{first.excerpt}</p>
        <Meta p={first} /><span className="more">Read the story →</span></div>
    </Link>}
    <div className="post-grid">{rest.map((p) => (
      <Link className="post-card" key={p._id} href={`/blog/${p.slug}`}>
        <div className="pic"><img src={opt(cover(p), 700)} alt={p.title} width="700" height="440" loading="lazy" decoding="async" /><span className="tag">{tagOf(p)}</span></div>
        <div className="txt"><h3>{p.title}</h3><p>{p.excerpt}</p><Meta p={p} /></div>
      </Link>))}
    </div>
  </>);
}
