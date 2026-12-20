import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const userSchema = new Schema({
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
  emailVerified: Boolean,
  resetHash: String, resetExpires: Date,     // password reset link (only a hash is stored)
  verifyHash: String, verifyExpires: Date,   // email verification link
  sample: Boolean,                           // created by "Load sample data"
});
export const User = model('User', userSchema);

const productSchema = new Schema({
  name: String,
  categories: [String],
  price: { type: Number, min: 0 },
  description: String,
  image: String,
  sizeChart: String,
  comparePrice: { type: Number, min: 0 },  // old price shown crossed out ("was PKR ...")
  fabric: String, care: String,            // shown on the product page when filled in
  highlights: [String],                    // short bullet points
  variants: [{ size: String, color: String, stock: { type: Number, min: 0 } }],
}, { timestamps: true });
productSchema.index({ categories: 1, createdAt: -1 });
productSchema.index({ price: 1 });
productSchema.index({ createdAt: -1 });
export const Product = model('Product', productSchema);

const orderSchema = new Schema({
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
  coupon: String,
  sample: Boolean,
  // Return / exchange request (see returns.js). `kind` is Return or Exchange; `items` are positions in the items list above.
  returnReq: {
    kind: { type: String, enum: ['Return', 'Exchange'] },
    reason: String, details: String, items: [Number],
    status: { type: String, enum: ['Requested', 'Approved', 'Rejected', 'Received', 'Refunded', 'Exchanged'] },
    adminNote: String, requestedAt: Date, resolvedAt: Date, restocked: Boolean,
  },
  status: { type: String, enum: ['Pending', 'Shipped', 'Delivered', 'Cancelled'], default: 'Pending' },
}, { timestamps: true });
orderSchema.index({ user: 1, createdAt: -1 });                 // my orders
orderSchema.index({ status: 1, createdAt: -1 });                 // admin lists
orderSchema.index({ 'items.product': 1, status: 1 });           // reviews and "bought together"
orderSchema.index({ paymentMethod: 1, paymentStatus: 1, status: 1, createdAt: 1 }); // unpaid card order clean-up
orderSchema.index({ user: 1, coupon: 1 });                       // coupon limit per customer
export const Order = model('Order', orderSchema);

const couponSchema = new Schema({
  code: { type: String, unique: true, required: true, uppercase: true, trim: true },
  percent: { type: Number, min: 1, max: 90, required: true },
  firstOrderOnly: Boolean,
  expiresAt: { type: Date, required: true },
  maxUses: { type: Number, min: 1 },      // how many orders in total may use it (empty = no limit)
  perUser: { type: Number, min: 1 },      // how many times one customer may use it (empty = no limit)
  usedCount: { type: Number, default: 0 },
  sample: Boolean,
});
export const Coupon = model('Coupon', couponSchema);

const saleSchema = new Schema({
  products: [Schema.Types.ObjectId],
  percent: { type: Number, min: 1, max: 90, required: true },
  startAt: { type: Date, required: true },
  endAt: { type: Date, required: true },
  sample: Boolean,
});
saleSchema.index({ startAt: 1, endAt: 1 });
export const Sale = model('Sale', saleSchema);

const reviewSchema = new Schema({
  product: Schema.Types.ObjectId,
  user: Schema.Types.ObjectId,
  name: String, rating: Number, title: String, text: String, photo: String, sample: Boolean,
  fit: { type: String, enum: ['', 'Runs small', 'True to size', 'Runs large'], default: '' },
  helpful: [Schema.Types.ObjectId], // users who found this review helpful
  reply: String, replyAt: Date,     // answer from the store
}, { timestamps: true });
reviewSchema.index({ product: 1, createdAt: -1 });
reviewSchema.index({ product: 1, user: 1 });
export const Review = model('Review', reviewSchema);

const bannerSchema = new Schema({
  image: String, title: String, link: String,
  active: { type: Boolean, default: true },
}, { timestamps: true });
bannerSchema.index({ active: 1, createdAt: -1 });
export const Banner = model('Banner', bannerSchema);

const subscriberSchema = new Schema({
  email: { type: String, unique: true, lowercase: true }, unsubscribed: Boolean, sample: Boolean,
}, { timestamps: true });
export const Subscriber = model('Subscriber', subscriberSchema);

const cartSchema = new Schema({
  user: { type: Schema.Types.ObjectId, unique: true },
  items: [{ product: Schema.Types.ObjectId, name: String, size: String, color: String, qty: Number, price: Number }],
  reminderSentAt: Date, sample: Boolean,
}, { timestamps: true });
cartSchema.index({ reminderSentAt: 1, updatedAt: 1 });
export const Cart = model('Cart', cartSchema);

const campaignSchema = new Schema({
  name: String, segment: String, subject: String, subjectB: String, body: String, sentAt: Date, sample: Boolean,
  recipients: [{ user: Schema.Types.ObjectId, ref: Schema.Types.ObjectId, kind: String, email: String, name: String,
    variant: String, sent: Boolean, opened: Boolean }],
});
campaignSchema.index({ sentAt: -1 });
export const Campaign = model('Campaign', campaignSchema);

const postSchema = new Schema({
  title: String, slug: { type: String, unique: true }, excerpt: String, body: String, image: String,
  published: { type: Boolean, default: true },
}, { timestamps: true });
postSchema.index({ published: 1, createdAt: -1 });
export const Post = model('Post', postSchema);

// Every email the shop tries to send, so the admin can see why one did not arrive (kept 30 days)
const mailLogSchema = new Schema({
  to: String, subject: String, kind: String, ok: Boolean, provider: String, error: String, hint: String,
  at: { type: Date, default: Date.now, expires: 30 * 86400 },
});
mailLogSchema.index({ at: -1 });
export const MailLog = model('MailLog', mailLogSchema);
