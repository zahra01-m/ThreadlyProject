'use client';
import { useTranslation } from 'react-i18next';

// Formats while typing: "4242424242424242" -> "4242 4242 4242 4242", "1230" -> "12/30"
const fmtNumber = (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim(); };
const fmtExpiry = (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };
const digits = (max) => (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, max); };

export const readCard = (f) => ({ number: f.number, expiry: f.expiry, cvc: f.cvc, holder: f.holder });

// Card fields for the built-in TEST payment. The card number goes only to our own server for a check and is never saved.
export default function CardForm({ demo = true }) {
  const { t } = useTranslation();
  return (
    <div className="cardbox rise">
      <div className="cardbrands" aria-hidden="true"><span>VISA</span><span>Mastercard</span><span>🔒</span></div>
      <input name="holder" placeholder={t('Name on card')} autoComplete="cc-name" required minLength={2} />
      <input name="number" inputMode="numeric" placeholder="1234 5678 9012 3456" autoComplete="cc-number" onInput={fmtNumber} required minLength={13} maxLength={23} />
      <div className="row2">
        <input name="expiry" inputMode="numeric" placeholder="MM/YY" autoComplete="cc-exp" onInput={fmtExpiry} required pattern="\d{2}/\d{2}" maxLength={5} />
        <input name="cvc" inputMode="numeric" placeholder="CVC" autoComplete="cc-csc" onInput={digits(4)} required minLength={3} maxLength={4} />
      </div>
      {demo && <small className="testnote">🧪 {t('Test mode: no real money is charged. Use card 4242 4242 4242 4242, any future date, any CVC.')}</small>}
    </div>
  );
}
