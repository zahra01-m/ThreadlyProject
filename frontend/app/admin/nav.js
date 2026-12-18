'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const pages = [['/admin', '📊', 'Dashboard'], ['/admin/orders', '📦', 'Orders'], ['/admin/returns', '↩', 'Returns'], ['/admin/products', '👗', 'Products'], ['/admin/stock', '🗃️', 'Stock'],
  ['/admin/customers', '👥', 'Customers'], ['/admin/campaigns', '📣', 'Campaigns'], ['/admin/deals', '🏷️', 'Deals'], ['/admin/banners', '🖼️', 'Banners'],
  ['/admin/blog', '📝', 'Blog'], ['/admin/reviews', '⭐', 'Reviews'], ['/admin/ai', '✨', 'AI tools']];

export default function AdminNav() {
  const path = usePathname();
  return <aside className="sidebar">{pages.map(([href, icon, name]) => (
    <Link key={href} href={href} className={path === href ? 'on' : ''}><span>{icon}</span>{name}</Link>))}</aside>;
}
