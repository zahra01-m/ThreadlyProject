import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Product } from './models.js';

await mongoose.connect(process.env.MONGODB_URI);
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
await User.updateOne({ email: ADMIN_EMAIL.toLowerCase() },
  { name: 'Admin', role: 'admin', passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10) }, { upsert: true });
const v = (color, sizes = ['S', 'M', 'L']) => sizes.map((size) => ({ size, color, stock: 10 }));
const item = (name, price, color, categories, sizes) =>
  ({ name, price, categories, description: name + ' by Threadly.', variants: v(color, sizes) });
await Product.deleteMany({});
await Product.insertMany([
  item('Rose Lawn 2-Piece', 3900, 'Pink', ['2-Piece Stitched', 'Summer Collection', 'Casual', 'Trending Collection']),
  item('Gold Embroidered 3-Piece', 7500, 'Cream', ['3-Piece Stitched', 'Formal', 'Wedding Collection', 'Eid Collection']),
  item('Printed Unstitched 3-Piece', 4500, 'Blue', ['3-Piece Unstitched', 'Summer Edit', 'Best Sellers'], ['Unstitched']),
  item('Everyday Kurti', 2200, 'White', ['Kurtis', 'Smart Casual', 'Casual']),
  item('Classic Black Abaya', 5200, 'Black', ['Abayas', 'Formal']),
  item('Winter Knit Cardigan', 3400, 'Beige', ['Cardigans', 'Winter Collection', 'Winter Edit', 'Sale']),
]);
console.log('Seed done');
await mongoose.disconnect();
