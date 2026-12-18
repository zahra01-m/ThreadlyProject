import { User, Order, Subscriber } from './models.js';

// prospect = no orders yet | inactive = no order in 60 days | repeat = 2+ orders | new = first order in last 30 days
export function segmentOf(orders, first, last) {
  const days = (d) => (Date.now() - new Date(d)) / 864e5;
  if (!orders) return 'prospect';
  if (days(last) > 60) return 'inactive';
  if (orders >= 2) return 'repeat';
  if (days(first) <= 30) return 'new';
  return 'other';
}

export async function customerRows() {
  const rows = await Order.aggregate([{ $match: { status: { $ne: 'Cancelled' } } },
    { $group: { _id: '$user', orders: { $sum: 1 }, first: { $min: '$createdAt' }, last: { $max: '$createdAt' } } }]);
  const map = new Map(rows.map((r) => [String(r._id), r]));
  const users = await User.find({ role: 'customer' }).select('name email unsubscribed').lean();
  return users.map((u) => { const r = map.get(String(u._id)); return { ...u, segment: segmentOf(r?.orders || 0, r?.first, r?.last) }; });
}

// people who may receive this segment (unsubscribed people are always left out)
export async function members(segment) {
  if (segment === 'newsletter') {
    const subs = await Subscriber.find({ unsubscribed: { $ne: true } }).lean();
    const users = await User.find({ email: { $in: subs.map((s) => s.email) } }).select('_id email').lean();
    const id = new Map(users.map((u) => [u.email, u._id]));
    return subs.map((s) => ({ _id: s._id, type: 'sub', email: s.email, name: 'there', user: id.get(s.email) }));
  }
  return (await customerRows()).filter((c) => c.segment === segment && !c.unsubscribed)
    .map((c) => ({ _id: c._id, type: 'user', email: c.email, name: c.name, user: c._id }));
}
