'use client';
import Script from 'next/script';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const safe = (v) => (/^[A-Za-z0-9-]+$/.test(v || '') ? v : '');
const GA = safe(process.env.NEXT_PUBLIC_GA_ID);
const PX = safe(process.env.NEXT_PUBLIC_META_PIXEL_ID);

export default function Analytics() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => { // the Pixel is told about page changes inside the site
    if (first.current) { first.current = false; return; }
    window.fbq?.('track', 'PageView');
  }, [path]);
  return (<>
    {GA && <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA}`} strategy="afterInteractive" />
      <Script id="ga" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA}');`}</Script>
    </>}
    {PX && <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PX}');fbq('track','PageView');`}</Script>}
  </>);
}
