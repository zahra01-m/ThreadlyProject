import Link from 'next/link';
import { API } from '../../lib/seo';

export const metadata = { title: 'Blog', description: 'Fashion tips, outfit ideas and size guides from Threadly.' };

export default async function Blog() {
  let posts = [];
  try { const r = await fetch(`${API}/api/posts`, { next: { revalidate: 60 } }); if (r.ok) posts = await r.json(); } catch {}
  return (<>
    <h1>Blog</h1>
    {!posts.length && <p>No posts yet.</p>}
    <div className="grid">{posts.map((p) => (
      <Link className="card" key={p._id} href={`/blog/${p.slug}`}><h3>{p.title}</h3><p>{p.excerpt}</p></Link>
    ))}</div>
  </>);
}
