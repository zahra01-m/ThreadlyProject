import './globals.css';
import SaleBanner from './sale-banner';
import Menu from './menu';
import Providers from './providers';
import Analytics from './analytics';
import Motion from './motion';
import { Announce, Nav, Footer } from './chrome';

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: { default: "Threadly | Women's Clothing Store in Pakistan", template: '%s | Threadly' },
  description: "Shop stitched and unstitched women's clothing, abayas and winter wear. Cash on delivery across Pakistan.",
  openGraph: { siteName: 'Threadly', type: 'website', images: ['/mark.png'] },
};

export default function Layout({ children }) {
  return (
    <html lang="en">
    <head>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,800;1,600&family=DM+Sans:wght@400;500;700&display=swap" />
    </head>
    <body><Providers>
      <Announce />
      <header><Nav /><Menu /></header>
      <main><SaleBanner />{children}</main>
      <Footer />
    </Providers><Motion /><Analytics /></body>
    </html>
  );
}
