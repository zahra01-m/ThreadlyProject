'use client';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';

export default function Account() {
  const { t } = useTranslation();
  const [me, setMe] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { api('/api/me').then(setMe).catch((e) => setMsg(e.message)); }, []);
  if (!me) return <p>{msg || t('Loading...')}</p>;
  const link = `${window.location.origin}/?ref=${me.referralCode}`;
  return (<>
    <h1>{t('My account')}</h1>
    <div className="card"><b>{me.name}</b> ({me.email})<br />{t('Points')}: <b>{me.points}</b> (1 = PKR 1)</div>
    <div className="card">
      <p>{t('Invite friends: when a friend joins and their first order of PKR {{min}} or more is delivered, you both get {{pts}} points.', { min: me.minOrder, pts: me.reward })}</p>
      <p>{t('Your referral code')}: <b>{me.referralCode}</b></p>
      <p>{t('Share this link')}: {link}</p>
      <button onClick={() => navigator.clipboard.writeText(link).then(() => setMsg(t('Copied')))}>{t('Copy link')}</button>
      <p>{t('Friends who joined')}: {me.referred} | {t('Rewarded')}: {me.rewarded}</p>
    </div>
    <p>{msg}</p>
  </>);
}
