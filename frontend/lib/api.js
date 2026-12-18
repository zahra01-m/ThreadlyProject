const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
export async function api(path, method = 'GET', body) {
  const token = localStorage.getItem('token');
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
export const getCart = () => JSON.parse(localStorage.getItem('cart') || '[]');
export const saveCart = (c) => {
  localStorage.setItem('cart', JSON.stringify(c));
  window.dispatchEvent(new Event('cart')); // updates the number on the cart link
  if (localStorage.getItem('token')) api('/api/cart', 'POST', { items: c }).catch(() => {}); // lets us send cart reminders
};
