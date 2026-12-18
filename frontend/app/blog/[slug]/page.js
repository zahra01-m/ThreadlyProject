import Link from 'next/link';
import { notFound } from 'next/navigation';
import { API, SITE, json } from '../../../lib/seo';
import { opt } from '../../../lib/img';
import { cover, gallery, topic, tagOf, dateOf } from '../../../lib/blog';
import ProductCard from '../../product-card';
import { link } from '../../../lib/categories';

const load = async (path) => {
  try { const r = await fetch(`${API}${path}`, { next: { revalidate: 60 } }); return r.ok ? r.json() : null; } catch { return null; }
};
const getPost = (slug) => load(`/api/posts/${encodeURIComponent(slug)}`);

export async function generateMetadata({ params }) {
  const post = await getPost((await params).slug);
  if (!post) return {};
  const img = cover(post);
  return { title: post.title, description: post.excerpt, alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { title: post.title, description: post.excerpt, type: 'article', images: [img.startsWith('/') ? SITE + img : img] } };
}

// Text rules: a blank line starts a new paragraph, "## " is a heading, lines starting with "- " make a list,
// and ![description](https://link-to-picture) puts a picture in the article.
function Body({ post }) {
  const blocks = post.body.split(/\n\n+/).map((b) => b.trim()).filter(Boolean);
  const hasOwnPictures = blocks.some((b) => /^!\[[^\]]*\]\(.+\)$/.test(b));
  const extra = hasOwnPictures ? [] : gallery(post, 2);
  let headings = 0;
  const out = [];
  blocks.forEach((b, i) => {
    const img = b.match(/^!\[([^\]]*)\]\((.+)\)$/);
    if (b.startsWith('## ')) {
      headings += 1;
      // after the 2nd and the 4th heading's paragraph we show a matching photo (only when the author added none)
      out.push(<h2 key={i}>{b.slice(3).split('\n')[0]}</h2>);
      const rest = b.split('\n').slice(1).join('\n').trim();
      if (rest) out.push(<p key={`${i}r`}>{rest}</p>);
      if (extra.length && (headings === 2 || headings === 4)) {
        const pic = extra[headings === 2 ? 0 : 1];
        if (pic) out.push(<figure key={`${i}f`}><img src={pic} alt={`${post.title}: Threadly style`} loading="lazy" decoding="async" width="700" height="1050" /></figure>);
      }
    } else if (img) {
      out.push(<figure key={i}><img src={opt(img[2], 1000)} alt={img[1]} loading="lazy" decoding="async" />{img[1] && <figcaption>{img[1]}</figcaption>}</figure>);
    } else if (b.split('\n').every((l) => l.startsWith('- '))) {
      out.push(<ul key={i}>{b.split('\n').map((l, n) => <li key={n}>{l.slice(2)}</li>)}</ul>);
    } else out.push(<p key={i}>{b}</p>);
  });
  return out;
}

export default async function Post({ params }) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  const { cat } = topic(post);
  const [related, all] = await Promise.all([
    load(`/api/products?${new URLSearchParams({ category: cat, limit: 4 })}`),
    load('/api/posts'),
  ]);
  const more = (all || []).filter((p) => p.slug !== post.slug).slice(0, 3);
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: post.title, description: post.excerpt,
    image: [cover(post).startsWith('/') ? SITE + cover(post) : cover(post)],
    datePublished: post.createdAt, dateModified: post.updatedAt, author: { '@type': 'Organization', name: 'Threadly' },
    mainEntityOfPage: `${SITE}/blog/${post.slug}` };
  return (<article className="post">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json(ld) }} />
    <p><Link href="/blog">← All stories</Link></p>
    <span className="tag">{tagOf(post)}</span>
    <h1>{post.title}</h1>
    <p className="lead">{post.excerpt}</p>
    <p className="meta">{dateOf(post.createdAt)}{post.readMins ? ` · ${post.readMins} min read` : ''} · By Threadly</p>
    <img className="post-cover" src={opt(cover(post), 1400)} alt={post.title} width="1400" height="800" fetchPriority="high" decoding="async" />
    <div className="post-body"><Body post={post} /></div>
    <p><a className="btn ghostbtn" href={`https://wa.me/?text=${encodeURIComponent(`${post.title} ${SITE}/blog/${post.slug}`)}`} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a></p>

    {related?.length > 0 && <section className="shopstory">
      <h2>Shop this story</h2>
      <div className="grid">{related.map((p) => <ProductCard key={p._id} p={p} />)}</div>
      <p style={{ textAlign: 'center' }}><Link className="btn" href={link(cat)}>See all {cat}</Link></p>
    </section>}

    {more.length > 0 && <section>
      <h2>Keep reading</h2>
      <div className="post-grid">{more.map((p) => (
        <Link className="post-card" key={p._id} href={`/blog/${p.slug}`}>
          <div className="pic"><img src={opt(cover(p), 700)} alt={p.title} width="700" height="440" loading="lazy" decoding="async" /></div>
          <div className="txt"><h3>{p.title}</h3><p>{p.excerpt}</p></div>
        </Link>))}
      </div>
    </section>}
  </article>);
}
