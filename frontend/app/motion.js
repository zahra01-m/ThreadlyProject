'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

const SEL = '.card, .section, .tiles a, .hero, .perks2, article, .stat';

// Scroll progress bar, fade-in of cards while scrolling, and a soft fade when the page changes
export default function Motion() {
  const bar = useRef(null);
  const path = usePathname();
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main) return;
    main.classList.remove('page'); void main.offsetWidth; main.classList.add('page');
  }, [path]);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement, max = h.scrollHeight - h.clientHeight;
      if (bar.current) bar.current.style.width = (max > 0 ? (100 * h.scrollTop) / max : 0) + '%';
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) return () => window.removeEventListener('scroll', onScroll);
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.06 });
    const add = (el) => { if (el.dataset.rv) return; el.dataset.rv = '1'; el.classList.add('reveal-init'); io.observe(el); };
    const scan = (root) => { if (root.matches?.(SEL)) add(root); root.querySelectorAll?.(SEL).forEach(add); };
    scan(document.body);
    const mo = new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && scan(n))));
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { window.removeEventListener('scroll', onScroll); io.disconnect(); mo.disconnect(); };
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
