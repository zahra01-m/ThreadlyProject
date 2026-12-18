import dns from 'node:dns';
if (!process.env.RENDER) dns.setServers(['8.8.8.8', '1.1.1.1']);
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from './models.js';

await mongoose.connect(process.env.MONGODB_URI);
await User.updateOne({ email: process.env.ADMIN_EMAIL.toLowerCase() },
  { name: 'Admin', role: 'admin', passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10) }, { upsert: true });
console.log('Admin account ready:', process.env.ADMIN_EMAIL);
await mongoose.disconnect();
