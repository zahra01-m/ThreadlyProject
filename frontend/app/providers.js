'use client';
import { useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n from '../lib/i18n';

export default function Providers({ children }) {
  useEffect(() => {
    try { // remember a referral link such as /?ref=THABCDE
      const r = new URLSearchParams(window.location.search).get('ref');
      if (r) localStorage.setItem('ref', r.slice(0, 20));
    } catch {}
    const apply = (lang) => {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
      try { localStorage.setItem('lang', lang); } catch {}
    };
    i18n.on('languageChanged', apply);
    try { if (localStorage.getItem('lang') === 'ur') i18n.changeLanguage('ur'); } catch {}
    return () => i18n.off('languageChanged', apply);
  }, []);
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}
