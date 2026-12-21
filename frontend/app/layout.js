import '@fontsource/playfair-display/latin-600.css';
import '@fontsource/playfair-display/latin-800.css';
import '@fontsource/playfair-display/latin-600-italic.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-700.css';
import './globals.css'; // fonts are served from our own site (no Google call), see fontsource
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
    <html lang="en" data-scroll-behavior="smooth">
    <body suppressHydrationWarning><Providers>
      <Announce />
      <header><Nav /><Menu /></header>
      <main><SaleBanner />{children}</main>
      <Footer />
    </Providers><Motion /><Analytics /></body>
    </html>
  );
}
