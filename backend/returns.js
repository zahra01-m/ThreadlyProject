import mongoose from 'mongoose';
import { Order, Product } from './models.js';
import { notifyText } from './notify.js';
import { RETURN_DAYS, REFUND_DAYS } from './config.js';

// Return and exchange requests.
//  Customer: Delivered order, inside the return window  ->  status "Requested"
//  Admin:    Requested -> Approved or Rejected -> Received -> Refunded (return) / Exchanged (exchange)
export const REASONS = [
  'Wrong size / fit',
  'Item is damaged or defective',
  'Wrong item received',
  'Colour or fabric different from photos',
  'Changed my mind',
  'Other',
];
const NEXT = { Requested: ['Approved', 'Rejected'], Approved: ['Received', 'Rejected'], Received: ['Refunded', 'Exchanged'] };
const DAY = 864e5;
const deliveredOn = (o) => new Date(o.deliveredAt || o.updatedAt); // older orders have no deliveredAt
const windowEnds = (o) => new Date(+deliveredOn(o) + RETURN_DAYS * DAY);

// What to tell the customer was refunded: the whole order total when every item came back, otherwise just the returned items
const refundAmount = (o) => {
  const picked = o.returnReq.items || [];
  if (picked.length >= o.items.length) return o.total;
  return picked.reduce((t, n) => t + (o.items[n] ? o.items[n].price * o.items[n].qty : 0), 0);
};

const restockItems = async (o) => {
  for (const n of o.returnReq.items || []) {
    const i = o.items[n];
    if (i) await Product.updateOne({ _id: i.product, variants: { $elemMatch: { size: i.size, color: i.color } } }, { $inc: { 'variants.$.stock': i.qty } });
  }
};

export function returns(app, { auth, admin, fail }) {
  app.get('/api/returns/policy', (req, res) => res.json({ days: RETURN_DAYS, refundDays: REFUND_DAYS, reasons: REASONS }));

  app.post('/api/orders/:id/return', auth, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Order not found');
    const o = await Order.findOne({ _id: req.params.id, user: req.user.id });
    if (!o) return fail(res, 404, 'Order not found');
    if (o.status !== 'Delivered') return fail(res, 400, 'Returns can only be requested after the order is delivered');
    if (o.returnReq?.status) return fail(res, 400, 'A return request already exists for this order');
    if (new Date() > windowEnds(o)) return fail(res, 400, `The ${RETURN_DAYS}-day return period for this order has ended`);

    const kind = req.body.kind === 'Exchange' ? 'Exchange' : 'Return';
    const reason = String(req.body.reason || '');
    if (!REASONS.includes(reason)) return fail(res, 400, 'Please choose a reason');
    const details = String(req.body.details || '').trim().slice(0, 500);
    if (reason === 'Other' && details.length < 5) return fail(res, 400, 'Please tell us a little more');
    const items = [...new Set((Array.isArray(req.body.items) ? req.body.items : []).map(Number))]
      .filter((n) => Number.isInteger(n) && n >= 0 && n < o.items.length);
    if (!items.length) return fail(res, 400, 'Choose at least one item');

    // the extra condition makes sure two quick clicks cannot create two requests
    const done = await Order.findOneAndUpdate(
      { _id: o._id, 'returnReq.status': { $exists: false } },
      { $set: { returnReq: { kind, reason, details, items, status: 'Requested', requestedAt: new Date() } } }, { new: true });
    if (!done) return fail(res, 400, 'A return request already exists for this order');
    res.status(201).json({ ok: true, returnReq: done.returnReq });
  });

  app.patch('/api/orders/:id/return', auth, admin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Order not found');
    const o = await Order.findById(req.params.id);
    if (!o?.returnReq?.status) return fail(res, 404, 'No return request on this order');
    const to = String(req.body.status || '');
    const note = req.body.adminNote === undefined ? o.returnReq.adminNote : String(req.body.adminNote).slice(0, 300);
    if (to !== o.returnReq.status) {
      if (!(NEXT[o.returnReq.status] || []).includes(to)) return fail(res, 400, `Cannot change ${o.returnReq.status} to ${to}`);
      if (to === 'Refunded' && o.returnReq.kind !== 'Return') return fail(res, 400, 'Use "Exchanged" for an exchange');
      if (to === 'Exchanged' && o.returnReq.kind !== 'Exchange') return fail(res, 400, 'Use "Refunded" for a return');
    }
    const set = { 'returnReq.adminNote': note };
    if (to !== o.returnReq.status) {
      set['returnReq.status'] = to;
      if (['Rejected', 'Refunded', 'Exchanged'].includes(to)) set['returnReq.resolvedAt'] = new Date();
      if (to === 'Received' && !o.returnReq.restocked) { await restockItems(o); set['returnReq.restocked'] = true; }
      if (to === 'Refunded' && ['Paid', 'Refund due'].includes(o.paymentStatus)) set.paymentStatus = 'Refunded';
    }
    const order = await Order.findByIdAndUpdate(o._id, { $set: set }, { new: true });
    if (to !== o.returnReq.status) {
      const ref = String(o._id).slice(-6);
      const say = {
        Approved: `your ${o.returnReq.kind.toLowerCase()} request for order ${ref} is approved. Please pack the item(s) unworn with tags and hand them to our courier.`,
        Rejected: `we are sorry, your ${o.returnReq.kind.toLowerCase()} request for order ${ref} could not be approved.${note ? ' Note: ' + note : ''}`,
        Received: `we received your parcel for order ${ref}. We are checking it now.`,
        Refunded: `your refund for order ${ref} (PKR ${refundAmount(o)}) has been sent. It can take up to ${REFUND_DAYS} working days to reach you.`,
        Exchanged: `your exchange for order ${ref} is on its way.`,
      }[to];
      notifyText(order, `Update on your ${o.returnReq.kind.toLowerCase()} request`, say);
    }
    res.json(order);
  });
}
