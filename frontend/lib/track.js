// One call sends the event to Google Analytics and the Meta Pixel (if they are set up)
export function track(event, d = {}) {
  if (typeof window === 'undefined') return;
  const value = d.value || 0;
  window.gtag?.('event', event, { value, currency: 'PKR', transaction_id: d.transaction_id,
    items: d.id ? [{ item_id: d.id, item_name: d.name, price: value, quantity: 1 }] : undefined });
  const fb = { add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase' }[event];
  if (fb) window.fbq?.('track', fb, { value, currency: 'PKR', content_ids: d.id ? [d.id] : undefined, content_type: 'product' });
}
