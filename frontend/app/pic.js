import Image from 'next/image';
import { opt } from '../lib/img';

// One picture component for the whole shop.
//  - pictures kept in /public (like /products/...) go through Next.js image optimisation: smaller, modern format, right size for the screen
//  - Cloudinary and other links keep using the normal <img> (Cloudinary already resizes them, see lib/img.js)
export default function Pic({ src, alt = '', width, height, className, eager = false, sizes = '(max-width: 700px) 50vw, 320px', quality = 70, cloudWidth = 600 }) {
  const common = { alt, className, width, height, loading: eager ? 'eager' : 'lazy', fetchPriority: eager ? 'high' : 'auto', decoding: 'async' };
  if (typeof src === 'string' && src.startsWith('/') && !src.startsWith('//')) return <Image src={src} sizes={sizes} quality={quality} {...common} />;
  return <img src={opt(src, cloudWidth)} {...common} />;
}
