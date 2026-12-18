'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { opt } from '../../../lib/img';
import { api } from '../../../lib/api';
import { productPath } from '../../../lib/seo';

export function SizeGuide({ product }) {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState('');
  const rows = product.sizeChartRows;
  if (!rows) return null; // unstitched fabric and free-size items have no size chart
  async function find(e) {
    e.preventDefault();
    setAnswer(t('Checking...'));
    try {
      const a = await api('/api/ai/size', 'POST', { productId: product._id, ...Object.fromEntries(new FormData(e.target)) });
      setAnswer(t('Suggested size: {{size}}. {{reason}} (This is only a suggestion.)', { size: a.size, reason: a.reason }));
    } catch (err) { setAnswer(err.message); }
  }
  return (
    <div className="section">
      <h2>{t('Size guide')}</h2>
      <table>
        <thead><tr><th>{t('Size')}</th><th>{t('Chest')} (cm)</th><th>{t('Height')} (cm)</th><th>{t('Weight')} (kg)</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.size}><td><b>{r.size}</b></td><td>{r.chest}</td><td>{r.height}</td><td>{r.weight}</td></tr>)}</tbody>
      </table>
      <small>{t("Standard women's guide in cm and kg. Fit can vary by style.")}</small>
      {product.sizeChart && <pre style={{ whiteSpace: 'pre-wrap' }}>{product.sizeChart}</pre>}
      <h3>{t('Find my size')}</h3>
      <form onSubmit={find} className="row">
        <input name="height" type="number" placeholder={t('Height (cm)')} required />
        <input name="weight" type="number" placeholder={t('Weight (kg)')} required />
        <select name="fit"><option value="regular">{t('regular')}</option><option value="slim">{t('slim')}</option><option value="loose">{t('loose')}</option></select>
        <button>{t('Suggest')}</button>
      </form>
      <p>{answer}</p>
    </div>
  );
}

export function More({ product }) {
  const { t } = useTranslation();
  const [list, setList] = useState([]);
  useEffect(() => { api(`/api/products/${product._id}/recommendations`).then(setList).catch(() => {}); }, [product._id]);
  if (!list.length) return null;
  return (<>
    <h2>{t('You may also like')}</h2>
    <div className="grid">{list.map((p) => (
      <Link className="card product" key={p._id} href={productPath(p)}>
        {p.image ? <img loading="lazy" decoding="async" className="thumb" src={opt(p.image, 600)} alt={p.name} width="400" height="600" /> : <div className="thumb">{p.name[0]}</div>}
        <div className="info"><h3>{p.name}</h3><span className="price">PKR {p.price}</span></div>
      </Link>
    ))}</div>
  </>);
}
