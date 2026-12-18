// Small message that slides up from the bottom, e.g. toast('Added to cart')
export function toast(message) {
  if (typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}
