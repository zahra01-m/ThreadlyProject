import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const User = model('User', new Schema({
  name: String,
  email: { type: String, unique: true, required: true, lowercase: true },
  passwordHash: String,
  role: { type: String, default: 'customer' },
  points: { type: Number, default: 0 },
  wishlist: [Schema.Types.ObjectId],
  unsubscribed: Boolean,
  referralCode: { type: String, unique: true, sparse: true },
  referredBy: Schema.Types.ObjectId,
  referralRewarded: Boolean,
}));

export const Product = model('Product', new Schema({
  name: String,
  categories: [String],
  price: { type: Number, min: 0 },
  description: String,
  image: String,
  sizeChart: String,
  variants: [{ size: String, color: String, stock: { type: Number, min: 0 } }],
}, { timestamps: true }));

export const Order = model('Order', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  items: [{ product: Schema.Types.ObjectId, name: String, price: Number, size: String, color: String, qty: Number }],
  total: Number,
  discount: Number,
  pointsUsed: Number,
  pointsAwarded: Boolean,
  address: String,
  phone: String,
  name: String,
  city: String,
  deliveryFee: Number,
  paymentMethod: String,
  paymentStatus: { type: String, enum: ['Unpaid', 'Paid', 'Pending verification', 'Refund due', 'Refunded'], default: 'Unpaid' },
  txnId: String,
  cardBrand: String,
  cardLast4: String,
  paidAt: Date,
  courier: String,
  trackingNumber: String,
  deliveredAt: Date,
  // Return / exchange request (see returns.js). `kind` is Return or Exchange; `items` are positions in the items list above.
  returnReq: {
    kind: { type: String, enum: ['Return', 'Exchange'] },
    reason: String, details: String, items: [Number],
    status: { type: String, enum: ['Requested', 'Approved', 'Rejected', 'Received', 'Refunded', 'Exchanged'] },
    adminNote: String, requestedAt: Date, resolvedAt: Date, restocked: Boolean,
  },
  status: { type: String, enum: ['Pending', 'Shipped', 'Delivered', 'Cancelled'], default: 'Pending' },
}, { timestamps: true }));

export const Coupon = model('Coupon', new Schema({
  code: { type: String, unique: true, required: true, uppercase: true, trim: true },
  percent: { type: Number, min: 1, max: 90, required: true },
  firstOrderOnly: Boolean,
  expiresAt: { type: Date, required: true },
}));

export const Sale = model('Sale', new Schema({
  products: [Schema.Types.ObjectId],
  percent: { type: Number, min: 1, max: 90, required: true },
  startAt: { type: Date, required: true },
  endAt: { type: Date, required: true },
}));

export const Review = model('Review', new Schema({
  product: Schema.Types.ObjectId,
  user: Schema.Types.ObjectId,
  name: String, rating: Number, title: String, text: String, photo: String,
  fit: { type: String, enum: ['', 'Runs small', 'True to size', 'Runs large'], default: '' },
  helpful: [Schema.Types.ObjectId], // users who found this review helpful
  reply: String, replyAt: Date,     // answer from the store
}, { timestamps: true }));

export const Banner = model('Banner', new Schema({
  image: String, title: String, link: String,
  active: { type: Boolean, default: true },
}, { timestamps: true }));

export const Subscriber = model('Subscriber', new Schema({
  email: { type: String, unique: true, lowercase: true }, unsubscribed: Boolean,
}, { timestamps: true }));

export const Cart = model('Cart', new Schema({
  user: { type: Schema.Types.ObjectId, unique: true },
  items: [{ product: Schema.Types.ObjectId, name: String, size: String, color: String, qty: Number, price: Number }],
  reminderSentAt: Date,
}, { timestamps: true }));

export const Campaign = model('Campaign', new Schema({
  name: String, segment: String, subject: String, subjectB: String, body: String, sentAt: Date,
  recipients: [{ user: Schema.Types.ObjectId, ref: Schema.Types.ObjectId, kind: String, email: String, name: String,
    variant: String, sent: Boolean, opened: Boolean }],
}));

export const Post = model('Post', new Schema({
  title: String, slug: { type: String, unique: true }, excerpt: String, body: String, image: String,
  published: { type: Boolean, default: true },
}, { timestamps: true }));
