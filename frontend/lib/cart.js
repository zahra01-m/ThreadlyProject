'use client';
import { getCart, saveCart } from './api';
import { track } from './track';

// Puts one piece in the cart. The price saved here is the price the shopper sees (flash sale included);
// the server works the real price out again at checkout.
export function addItem(p, v, qty = 1) {
  const cart = getCart();
  const old = cart.find((i) => i.product === p._id && i.size === v.size && i.color === v.color);
  const price = p.nowPrice ?? p.price;
  if (old) { old.qty += qty; old.price = price; }
  else cart.push({ product: p._id, name: p.name, price, oldPrice: p.wasPrice || undefined, image: p.image, size: v.size, color: v.color, qty });
  saveCart(cart);
  track('add_to_cart', { id: p._id, name: p.name, value: price });
}
export const money = (n) => Number(n || 0).toLocaleString('en-US');
