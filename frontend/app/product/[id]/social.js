'use client';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { api } from '../../../lib/api';
import Stars from '../../stars';
import { toast } from '../../../lib/toast';

export function WishlistButton({ product }) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(false);
  const [msg, setMsg] = useState('');
  async function toggle() {
    try { setSaved((await api(`/api/wishlist/${product._id}`, 'POST')).saved); setMsg(''); }
    catch (e) { setMsg(e.message === 'Please log in' ? t('Please log in to use the wishlist') : e.message); }
  }
  return <><button className="ghost" onClick={toggle}>{saved ? '♥' : '♡'} {t('Wishlist')}</button>{msg && <small>{msg}</small>}</>;
}

const FITS = ['Runs small', 'True to size', 'Runs large'];
const SORTS = { new: 'Newest', high: 'Highest rated', low: 'Lowest rated', helpful: 'Most helpful' };

function StarPicker({ value, onChange }) {
  const { t } = useTranslation();
  const [hover, setHover] = useState(0);
  const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  return (
    <div className="starpick" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} className={n <= (hover || value) ? 'on' : ''} aria-label={`${n}`} aria-pressed={n === value}
          onMouseEnter={() => setHover(n)} onClick={() => onChange(n)}>★</button>))}
      <span>{t(labels[hover || value])}</span>
    </div>
  );
}

export function Reviews({ product }) {
  const { t } = useTranslation();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(null);   // { canReview, review } for a logged-in customer
  const [loggedIn, setLoggedIn] = useState(false);
  const [sort, setSort] = useState('new');
  const [stars, setStars] = useState(0);        // filter: only this many stars (0 = all)
  const [photosOnly, setPhotosOnly] = useState(false);
  const [shown, setShown] = useState(5);
  const [zoom, setZoom] = useState('');
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const [fit, setFit] = useState('');
  const [text, setText] = useState('');
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const say = (m) => (m === 'Please log in' ? t('Please log in') : t(m));

  const load = () => api(`/api/products/${product._id}/reviews`).then(setList).catch(() => {}).finally(() => setLoading(false));
  const loadStatus = () => {
    if (!localStorage.getItem('token')) return;
    setLoggedIn(true);
    api(`/api/products/${product._id}/review-status`).then(setStatus).catch(() => {});
  };
  useEffect(() => { load(); loadStatus(); }, [product._id]);

  const count = list.length;
  const avg = count ? list.reduce((s, r) => s + r.rating, 0) / count : 0;
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: list.filter((r) => r.rating === n).length }));
  const fitVotes = FITS.map((f) => ({ f, c: list.filter((r) => r.fit === f).length }));
  const fitTotal = fitVotes.reduce((s, x) => s + x.c, 0);
  const topFit = fitTotal >= 2 ? fitVotes.reduce((a, b) => (b.c > a.c ? b : a)) : null;

  const visible = useMemo(() => {
    let r = list.filter((x) => (!stars || x.rating === stars) && (!photosOnly || x.photo));
    const by = { new: (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt), high: (a, b) => b.rating - a.rating, low: (a, b) => a.rating - b.rating, helpful: (a, b) => b.helpfulCount - a.helpfulCount };
    return [...r].sort(by[sort]);
  }, [list, sort, stars, photosOnly]);

  function openForm() {
    const r = status?.review;
    setRating(r?.rating || 0); setFit(r?.fit || ''); setText(r?.text || ''); setPreview(''); setMsg('');
    setEditing(true);
  }
  const pick = (e) => { const f = e.target.files?.[0]; setPreview(f && f.type.startsWith('image/') ? URL.createObjectURL(f) : ''); };

  async function submit(e) {
    e.preventDefault();
    if (!rating) return setMsg(t('Choose a rating from 1 to 5'));
    const form = e.target;
    const f = new FormData(form);
    setBusy(true); setMsg('');
    try {
      const body = { rating, fit, title: f.get('title'), text };
      const file = f.get('file');
      if (file?.size) {
        if (file.size > 5_000_000) throw new Error('Photo must be under 5 MB');
        const { cloud, ...signed } = await api('/api/reviews/upload-signature');
        const data = new FormData();
        data.append('file', file);
        Object.entries(signed).forEach(([k, v]) => data.append(k, v));
        const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: data });
        if (!res.ok) throw new Error('Photo upload failed');
        body.photo = (await res.json()).secure_url;
      } else if (f.get('removePhoto')) body.photo = '';
      await api(`/api/products/${product._id}/reviews`, 'POST', body);
      setEditing(false); toast(t('Thanks for your review')); load(); loadStatus();
    } catch (err) { setMsg(say(err.message)); }
    setBusy(false);
  }
  async function remove() {
    if (!confirm(t('Delete your review?'))) return;
    await api(`/api/products/${product._id}/reviews/mine`, 'DELETE').catch(() => {});
    setEditing(false); load(); loadStatus();
  }
  async function helpful(r) {
    try {
      const d = await api(`/api/reviews/${r._id}/helpful`, 'POST');
      setList((l) => l.map((x) => (x._id === r._id ? { ...x, iHelped: d.helped, helpfulCount: d.count } : x)));
    } catch (e) { toast(say(e.message)); }
  }

  return (
    <div className="section reviews" id="reviews">
      <h2>{t('Customer reviews')}</h2>
      {loading && <div className="skeleton" style={{ aspectRatio: '6 / 1' }} />}
      {!loading && !count && <p>{t('No reviews yet')}. {t('Be the first to share your thoughts!')}</p>}
      {count > 0 && (
        <div className="rv-summary">
          <div className="rv-score"><b>{avg.toFixed(1)}</b><Stars value={avg} size="1.3rem" /><small>{count} {t(count === 1 ? 'review' : 'reviews')}</small></div>
          <div className="rv-bars">
            {dist.map(({ n, c }) => (
              <button key={n} className={`rv-bar ${stars === n ? 'on' : ''}`} disabled={!c} onClick={() => { setStars(stars === n ? 0 : n); setShown(5); }} aria-pressed={stars === n}>
                <span>{n}★</span><i><u style={{ width: `${(c / count) * 100}%` }} /></i><span>{c}</span>
              </button>))}
          </div>
          {topFit && <div className="rv-fit"><b>{Math.round((topFit.c / fitTotal) * 100)}%</b> {t('of buyers say')} “{t(topFit.f)}”</div>}
        </div>)}

      {/* write or edit a review */}
      <div className="rv-write">
        {!loggedIn && <p><Link href="/login">{t('Log in')}</Link> {t('to write a review')}. <small>{t('Only customers with a delivered order can review.')}</small></p>}
        {loggedIn && status && !status.canReview && <small>{t('Only customers with a delivered order can review.')}</small>}
        {loggedIn && status?.canReview && !editing && <button className="ghost" onClick={openForm}>✍️ {status.review ? t('Edit your review') : t('Write a review')}</button>}
        {editing && (
          <form onSubmit={submit} className="rv-form rise">
            <label>{t('Your rating')}</label><StarPicker value={rating} onChange={setRating} />
            <label>{t('How does it fit?')}</label>
            <div className="chips">{FITS.map((f) => <button type="button" key={f} className={`chip ${fit === f ? 'on' : ''}`} onClick={() => setFit(fit === f ? '' : f)}>{t(f)}</button>)}</div>
            <input name="title" defaultValue={status?.review?.title || ''} placeholder={t('Review title (optional)')} maxLength={80} />
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={500} placeholder={t('Fit and fabric?')} />
            <small className="rv-count">{text.length}/500</small>
            <div className="row">
              <input name="file" type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} />
              {preview && <img src={preview} alt="" className="rv-preview" />}
              {!preview && status?.review?.photo && <label><input type="checkbox" name="removePhoto" /> {t('Remove my photo')}</label>}
            </div>
            <div className="row">
              <button className="primary" disabled={busy}>{busy ? t('Please wait...') : t('Post review')}</button>
              <button type="button" className="ghost" onClick={() => setEditing(false)}>{t('Cancel')}</button>
              {status?.review && <button type="button" className="ghost" onClick={remove}>{t('Delete')}</button>}
            </div>
            <p className="errmsg" role="alert">{msg}</p>
          </form>)}
      </div>

      {count > 1 && (
        <div className="rv-tools">
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t('Sort')}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select>
          <label><input type="checkbox" checked={photosOnly} onChange={(e) => { setPhotosOnly(e.target.checked); setShown(5); }} /> {t('With photos')}</label>
          {(stars > 0 || photosOnly) && <button className="ghost" onClick={() => { setStars(0); setPhotosOnly(false); }}>{t('Clear filters')}</button>}
        </div>)}

      {visible.slice(0, shown).map((r) => (
        <article className="rv" key={r._id}>
          <div className="rv-head">
            <span className="avatar">{(r.name || '?')[0].toUpperCase()}</span>
            <div><b>{r.name}</b> {r.mine && <span className="pill">{t('You')}</span>}<br />
              <small>{new Date(r.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · <span className="verified">✓ {t('Verified purchase')}</span></small></div>
          </div>
          <div><Stars value={r.rating} />{r.fit && <span className="fit-tag">{t(r.fit)}</span>}</div>
          {r.title && <h4>{r.title}</h4>}
          {r.text && <p>{r.text}</p>}
          {r.photo && <img src={r.photo} alt={t('Customer photo')} className="rv-photo" loading="lazy" onClick={() => setZoom(r.photo)} />}
          {r.reply && <div className="rv-reply"><b>Threadly</b>: {r.reply}</div>}
          {!r.mine && <button className={`ghost helpful ${r.iHelped ? 'on' : ''}`} onClick={() => helpful(r)}>👍 {t('Helpful')}{r.helpfulCount > 0 && ` (${r.helpfulCount})`}</button>}
          {r.mine && r.helpfulCount > 0 && <small>👍 {r.helpfulCount} {t('found this helpful')}</small>}
        </article>))}
      {count > 0 && !visible.length && <p>{t('No reviews match these filters.')}</p>}
      {visible.length > shown && <button className="ghost" onClick={() => setShown(shown + 5)}>{t('Show more reviews')} ({visible.length - shown})</button>}
      {zoom && <div className="lightbox" onClick={() => setZoom('')} role="dialog" aria-modal="true"><img src={zoom} alt="" /><button aria-label="Close">✕</button></div>}
    </div>
  );
}
