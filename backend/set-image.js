// Sets the picture of ONE product by its name.
// Usage (inside the backend folder):   node set-image.js "Lilac" /products/lilac.jpg
// The picture file must already be in frontend/public/products/.
import dns from 'node:dns';
if (!process.env.RENDER) dns.setServers(['8.8.8.8', '1.1.1.1']); // same as server.js: some home networks cannot look up MongoDB Atlas (mongodb+srv) addresses
import 'dotenv/config';
import mongoose from 'mongoose';
import { Product } from './models.js';

const [name, image] = process.argv.slice(2);
if (!name || !image || !/^(\/|https:\/\/)/.test(image)) {
  console.log('Usage: node set-image.js "Product name" /products/file.jpg'); process.exit(1);
}
await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 }).catch((e) => { console.log('Could not connect to the database:', e.message, '\nCheck internet, MONGODB_URI in backend/.env, and that your IP is allowed in MongoDB Atlas > Network Access.'); process.exit(1); });
const esc = name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const found = await Product.find({ name: new RegExp(`^${esc}$`, 'i') });
if (!found.length) console.log(`No product named "${name}". Check the name in Admin > Products.`);
for (const p of found) { p.image = image; await p.save(); console.log(`Picture set for "${p.name}" (PKR ${p.price}) -> ${image}`); }
await mongoose.disconnect();
