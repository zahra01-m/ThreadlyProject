// Cloudinary pictures are served smaller and in a modern format (webp/avif) automatically. Other links are left as they are.
export const opt = (url, w = 600) =>
  typeof url === 'string' && url.includes('res.cloudinary.com') && url.includes('/upload/') && !/\/upload\/[a-z]_/.test(url)
    ? url.replace('/upload/', `/upload/f_auto,q_auto,w_${w}/`) : url;
