'use client';
import { useEffect, useState } from 'react';
import { api } from './api';

// Return policy numbers come from the server (RETURN_DAYS in backend/.env), shared by every page for 5 minutes
let saved = { time: 0, promise: null };
const FALLBACK = { days: 7, refundDays: 7, reasons: ['Wrong size / fit', 'Item is damaged or defective', 'Wrong item received', 'Colour or fabric different from photos', 'Changed my mind', 'Other'] };
export function loadPolicy() {
  if (!saved.promise || Date.now() - saved.time > 300000) saved = { time: Date.now(), promise: api('/api/returns/policy').catch(() => FALLBACK) };
  return saved.promise;
}
export function usePolicy() {
  const [p, setP] = useState(FALLBACK);
  useEffect(() => { let on = true; loadPolicy().then((x) => on && setP(x)); return () => { on = false; }; }, []);
  return p;
}
