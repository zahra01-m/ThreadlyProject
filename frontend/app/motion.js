'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

// Scroll progress bar and a soft fade when the page changes.
// IMPORTANT: this file must never add classes or attributes to elements that React renders (cards, hero, tiles...).
// Doing that before React finished hydrating them caused the "hydration failed / reveal-init" error.
// The fade-in of cards is now done with plain CSS (see "Motion" in globals.css).
export default function Motion() {
  const bar = useRef(null);
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; } // nothing to animate on the very first render
    const main = document.querySelector('main');
    if (!main) return;
    main.classList.remove('page'); void main.offsetWidth; main.classList.add('page');
  }, [path]);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = 0;
      const h = document.documentElement, max = h.scrollHeight - h.clientHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(draw); }; // at most once per frame
    draw();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return <div className="progress" ref={bar} />;
}

export function CountUp({ value, prefix = '', suffix = '' }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const target = Number(value) || 0, start = performance.now();
    let id;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / 900);
      setN(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <>{prefix}{n.toLocaleString()}{suffix}</>;
}
