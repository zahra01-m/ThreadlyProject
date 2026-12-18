import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from './models.js';
import { sendWelcome } from './mail.js';
import { REF_POINTS, REF_MIN } from './config.js';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no look-alike letters
const makeCode = () => 'TH' + Array.from({ length: 5 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
const session = (u) => ({ token: jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' }), name: u.name, role: u.role });

export async function createUser(data, ref) {
  let referredBy;
  if (ref) {
    const r = await User.findOne({ referralCode: String(ref).trim().toUpperCase() }).select('_id');
    if (r) referredBy = r._id;
  }
  for (let i = 0; i < 5; i++) {
    try { return await User.create({ ...data, referredBy, referralCode: makeCode() }); }
    catch (e) { if (e.code !== 11000 || e.keyPattern?.email) throw e; } // retry only on a code clash
  }
  throw new Error('Please try again');
}

let certs, loaded = 0;
async function verifyGoogle(token) {
  if (!process.env.GOOGLE_CLIENT_ID) throw new Error('Google login is not set up');
  const decoded = jwt.decode(token, { complete: true });
  if (!decoded) throw new Error('Bad token');
  if (!certs || Date.now() - loaded > 3600e3) {
    certs = (await (await fetch('https://www.googleapis.com/oauth2/v3/certs')).json()).keys;
    loaded = Date.now();
  }
  const jwk = certs.find((k) => k.kid === decoded.header.kid);
  if (!jwk) throw new Error('Unknown key');
  const pem = crypto.createPublicKey({ key: jwk, format: 'jwk' }).export({ type: 'spki', format: 'pem' });
  const p = jwt.verify(token, pem, { algorithms: ['RS256'], audience: process.env.GOOGLE_CLIENT_ID,
    issuer: ['https://accounts.google.com', 'accounts.google.com'] });
  if (!p.email || !p.email_verified) throw new Error('Email not verified');
  return p;
}

export function accounts(app, { auth, fail }) {
  app.post('/api/google', async (req, res) => {
    try {
      const p = await verifyGoogle(String(req.body.credential || ''));
      let user = await User.findOne({ email: p.email.toLowerCase() });
      if (!user) {
        user = await createUser({ name: p.name || p.email.split('@')[0], email: p.email,
          passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10) }, req.body.ref);
        sendWelcome(user);
      }
      res.json(session(user));
    } catch (e) { console.error('Google login:', e.message); fail(res, 401, 'Google sign-in failed'); }
  });

  app.get('/api/me', auth, async (req, res) => {
    let u = await User.findById(req.user.id);
    for (let i = 0; i < 5 && !u.referralCode; i++) { // older accounts get a code the first time
      try { u = await User.findByIdAndUpdate(u._id, { referralCode: makeCode() }, { new: true }); }
      catch (e) { if (e.code !== 11000) throw e; }
    }
    const referred = await User.find({ referredBy: u._id }).select('referralRewarded').lean();
    res.json({ name: u.name, email: u.email, points: u.points || 0, referralCode: u.referralCode,
      referred: referred.length, rewarded: referred.filter((r) => r.referralRewarded).length, reward: REF_POINTS, minOrder: REF_MIN });
  });
}
