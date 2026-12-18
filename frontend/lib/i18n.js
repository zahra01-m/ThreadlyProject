import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ur from './ur.json';

// English text is the key, so English needs no file. Missing Urdu falls back to English.
i18n.use(initReactI18next).init({
  resources: { en: { translation: {} }, ur: { translation: ur } },
  lng: 'en', fallbackLng: 'en',
  keySeparator: false, nsSeparator: false,
  interpolation: { escapeValue: false },
});
export default i18n;
