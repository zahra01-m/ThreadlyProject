import Link from 'next/link';
import { API } from '../../lib/seo';

export const metadata = {
  title: 'Returns & Exchanges',
  description: 'Easy returns and exchanges at Threadly: how to request one, what can be returned and how refunds work.',
};

async function policy() {
  try { const r = await fetch(`${API}/api/returns/policy`, { next: { revalidate: 300 } }); if (r.ok) return r.json(); } catch {}
  return { days: 7, refundDays: 7 };
}

export default async function Returns() {
  const { days, refundDays } = await policy();
  // Edit these lists to match your real policy.
  const eligible = [
    'The order was delivered less than ' + days + ' days ago',
    'Stitched items are unworn, unwashed and have all tags attached',
    'Unstitched fabric is uncut and in its original packing',
    'Wrong size, damaged, defective or wrong item received',
  ];
  const notEligible = [
    'Items that were worn, washed, altered or stitched by a tailor',
    'Unstitched fabric that has been cut',
    'Dupattas, shawls and scarves without tags (hygiene)',
    'Orders where the return period has ended',
  ];
  const faq = [
    ['How do I request a return?', 'Log in, open My Orders, and tap "Return or exchange" on a delivered order. Choose the item, the reason and whether you want a refund or a different size.'],
    ['When will I get my refund?', `After we receive and check the parcel, your refund is sent within ${refundDays} working days. Card payments go back to the same card. Cash on delivery and wallet orders are refunded to your JazzCash, Easypaisa or bank account.`],
    ['Who pays for return delivery?', 'If the item is damaged, defective or the wrong one, we cover the return delivery. For size or change-of-mind returns the return courier charge is deducted from your refund. The original delivery fee is not refunded in that case.'],
    ['Can I exchange for a different size?', 'Yes, as long as the size is in stock. Choose "Exchange" when you send your request and tell us the size you need in the details box.'],
    ['What if my order arrived damaged?', 'Please request a return within 48 hours of delivery and keep the packing. We may ask you to send photos on WhatsApp so we can fix it quickly.'],
    ['What happens to the points I used?', 'Points used on a cancelled order are returned to your account. Points used on a refunded order are handled by our team: contact us if you need help.'],
  ];
  return (<div className="returns">
    <div className="blog-head"><small>EASY RETURNS</small><h1>Returns &amp; <em>Exchanges</em></h1>
      <p>Not the right fit? You have <b>{days} days</b> after delivery to return or exchange your order.</p></div>

    <ol className="rsteps">
      <li><b>1</b><h3>Request</h3><p>Open My Orders and tap the return button on a delivered order.</p></li>
      <li><b>2</b><h3>We approve</h3><p>We check your request and message you, usually within 1 working day.</p></li>
      <li><b>3</b><h3>Send it back</h3><p>Pack the item with its tags and hand it to our courier.</p></li>
      <li><b>4</b><h3>Refund or exchange</h3><p>Refund within {refundDays} working days, or your new size is shipped.</p></li>
    </ol>

    <div className="rcols">
      <section className="card"><h2>✓ What can be returned</h2><ul>{eligible.map((x) => <li key={x}>{x}</li>)}</ul></section>
      <section className="card"><h2>✗ What cannot be returned</h2><ul>{notEligible.map((x) => <li key={x}>{x}</li>)}</ul></section>
    </div>

    <section className="section">
      <h2>Questions</h2>
      {faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
    </section>

    <p style={{ textAlign: 'center' }}><Link className="btn big" href="/orders">Go to my orders</Link></p>
  </div>);
}
