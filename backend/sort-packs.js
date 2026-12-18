import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import 'dotenv/config';
import mongoose from 'mongoose';
import { Product } from './models.js';

// p01-p10: Trending, p11-p20: Latest Arrivals, p21-p30: New In pack
const packs = { 'Trending Collection': 1, 'Latest Arrivals': 11, 'Just In': 21 };

await mongoose.connect(process.env.MONGODB_URI);
for (const [category, start] of Object.entries(packs)) {
  const images = Array.from({ length: 10 }, (_, i) => `/products/p${String(start + i).padStart(2, '0')}.jpg`);
  const r = await Product.updateMany({ image: { $in: images } }, { $addToSet: { categories: category } });
  console.log(category, r.matchedCount, 'products');
}
await mongoose.disconnect();
