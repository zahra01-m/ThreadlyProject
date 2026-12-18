import { notFound } from 'next/navigation';
import { API, SITE, json } from '../../../lib/seo';

async function getPost(slug) {
  try { const r = await fetch(`${API}/api/posts/${encodeURIComponent(slug)}`, { next: { revalidate: 60 } }); return r.ok ? r.json() : null; }
  catch { return null; }
}
export async function generateMetadata({ params }) {
  const post = await getPost((await params).slug);
  return post ? { title: post.title, description: post.excerpt, alternates: { canonical: `/blog/${post.slug}` } } : {};
}

export default async function Post({ params }) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: post.title, description: post.excerpt,
    datePublished: post.createdAt, dateModified: post.updatedAt, author: { '@type': 'Organization', name: 'Threadly' },
    mainEntityOfPage: `${SITE}/blog/${post.slug}` };
  return (<article style={{ maxWidth: 700 }}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json(ld) }} />
    <h1>{post.title}</h1>
    {post.body.split(/\n\n+/).map((block, i) => block.startsWith('## ')
      ? <h2 key={i}>{block.slice(3).split('\n')[0]}</h2> : <p key={i}>{block}</p>)}
  </article>);
}
