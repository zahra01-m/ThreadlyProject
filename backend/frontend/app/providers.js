'use client';
import { useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n from '../lib/i18n';

export default function Providers({ children }) {
  const [gen, setGen] = useState(0); // bumped once when a saved Urdu choice is applied
  useEffect(() => {
    try { // remember a referral link such as /?ref=THABCDE
      const r = new URLSearchParams(window.location.search).get('ref');
      if (r) localStorage.setItem('ref', r.slice(0, 20));
    } catch {}
    const urduFont = () => {
      if (document.getElementById('ur-font')) return;
      const l = document.createElement('link');
      l.id = 'ur-font'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;700&display=swap';
      document.head.appendChild(l);
    };
    const apply = (lang) => {
      if (lang === 'ur') urduFont();
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
      try { localStorage.setItem('lang', lang); } catch {}
    };
    i18n.on('languageChanged', apply);
    try { if (localStorage.getItem('lang') === 'ur') { i18n.changeLanguage('ur'); setGen(1); } } catch {}
    return () => i18n.off('languageChanged', apply);
  }, []);
  // The server always renders English. Remounting after switching to Urdu avoids a hydration mismatch in parts of the page that hydrate late (e.g. the Shop section).
  return <I18nextProvider key={gen} i18n={i18n}>{children}</I18nextProvider>;
}
