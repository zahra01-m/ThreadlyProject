'use client';
import { useEffect, useState } from 'react';

// Reads who is logged in from the saved token (display only: the server always checks the token itself)
export function readUser() {
  try {
    const token = localStorage.getItem('token');
    if (!token) return null;
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (p.exp && p.exp * 1000 < Date.now()) { localStorage.removeItem('token'); return null; }
    return { role: p.role, name: localStorage.getItem('name') || '' };
  } catch { return null; }
}
export function saveLogin(u) {
  localStorage.setItem('token', u.token);
  if (u.name) localStorage.setItem('name', u.name);
  window.dispatchEvent(new Event('auth'));
}
export function logout() {
  localStorage.removeItem('token'); localStorage.removeItem('name');
  window.dispatchEvent(new Event('auth'));
}
// undefined = not known yet (first render, so server and browser HTML match), null = logged out, object = logged in
export function useUser() {
  const [u, setU] = useState(undefined);
  useEffect(() => {
    const upd = () => setU(readUser());
    upd();
    window.addEventListener('auth', upd); window.addEventListener('storage', upd);
    return () => { window.removeEventListener('auth', upd); window.removeEventListener('storage', upd); };
  }, []);
  return u;
}
