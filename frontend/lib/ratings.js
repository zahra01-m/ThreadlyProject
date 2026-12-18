'use client';
import { useEffect, useState } from 'react';
import { api } from './api';

// One request for the whole page: { productId: { avg, count } }, reused by every product card for a minute
let saved = { time: 0, promise: null };
export function loadRatings() {
  if (!saved.promise || Date.now() - saved.time > 60000) {
    saved = { time: Date.now(), promise: api('/api/ratings').catch(() => ({})) };
  }
  return saved.promise;
}
export function useRatings() {
  const [map, setMap] = useState({});
  useEffect(() => { let on = true; loadRatings().then((m) => on && setMap(m)); return () => { on = false; }; }, []);
  return map;
}
