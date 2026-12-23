// Loads the demo data (customers, orders, reviews, coupons, sale) and prints the customer logins.
// Run inside the backend folder:  node load-sample.js
// Safe to run again. Use --reset to remove the old sample data and load it fresh (real data is not touched).
import dns from 'node:dns';
if (!process.env.RENDER) dns.setServers(['8.8.8.8', '1.1.1.1']);
import 'dotenv/config';
import mongoose from 'mongoose';
import { User, Order } from './models.js';
import { loadSample, SAMPLE_PASSWORD } from './sample.js';

if (process.env.ALLOW_SAMPLE === 'off') {
  console.error('Sample data is switched off (ALLOW_SAMPLE=off in .env).');
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is missing. Add it to backend/.env first.');
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGODB_URI);
  const admin = await User.findOne({ role: 'admin' }).select('_id');
  const result = await loadSample({ adminId: admin?._id, reset: process.argv.includes('--reset') });
  console.log(result.already ? '\nSample data was already loaded.' : '\nSample data loaded.');

  const customers = await User.find({ sample: true }).select('name email').lean();
  console.log(`\nPassword for all sample customers: ${SAMPLE_PASSWORD}\n`);
  for (const c of customers) {
    const orders = await Order.countDocuments({ user: c._id });
    console.log(`${c.email.padEnd(30)} ${c.name.padEnd(18)} orders: ${orders}`);
  }
} catch (e) {
  console.error('\nFailed:', e.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
