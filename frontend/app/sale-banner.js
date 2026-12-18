'use client';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function SaleBanner() {
  const { t } = useTranslation();
  const [sale, setSale] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    api('/api/sale').then(setSale).catch(() => {});
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = sale ? Math.floor((new Date(sale.endAt) - now) / 1000) : 0;
  if (left <= 0) return null;
  return <div className="card"><b>{t('Flash sale: {{n}}% off selected items.', { n: sale.percent })}</b>{' '}
    {t('Ends in')} {Math.floor(left / 3600)} {t('h')} {Math.floor(left / 60) % 60} {t('m')} {left % 60} {t('s')}</div>;
}
