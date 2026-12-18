'use client';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { menu, link } from '../lib/categories';

export default function Menu() {
  const { t } = useTranslation();
  return (
    <div className="menubar">{menu.map(([group, list]) => (
      <div className="drop" key={group}>
        <button>{t(group)} ▾</button>
        <div className="menu">{list.map((c) => (
          <Link key={c} href={link(c)} onClick={() => document.activeElement.blur()}>{t(c)}</Link>
        ))}</div>
      </div>
    ))}</div>
  );
}
