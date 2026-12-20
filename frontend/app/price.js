import { money } from '../lib/cart';

// Current price, with the old price crossed out and the % saved when the item is on sale
export default function Price({ p, big = false }) {
  const now = p.nowPrice ?? p.price, was = p.wasPrice;
  return (
    <span className={`pricebox ${big ? 'big' : ''}`}>
      <b className="price">PKR {money(now)}</b>
      {was ? <><s className="was" aria-label="Old price">PKR {money(was)}</s><em className="off">-{p.offPercent}%</em></> : null}
    </span>
  );
}
