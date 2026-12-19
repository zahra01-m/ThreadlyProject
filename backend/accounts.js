import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Order } from './models.js';
import { sendWelcome, sendAction, clientUrl } from './mail.js';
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

const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const HOUR = 3600e3;

// A one-time link token: we email the random token and keep only its hash, so a database leak cannot be used to reset anyone
async function issue(userId, hashField, expField, ms) {
  const raw = crypto.randomBytes(32).toString('hex');
  await User.updateOne({ _id: userId }, { [hashField]: sha(raw), [expField]: new Date(Date.now() + ms) });
  return raw;
}

export async function sendVerification(user) {
  try {
    const raw = await issue(user._id, 'verifyHash', 'verifyExpires', 24 * HOUR);
    await sendAction(user.email, 'Verify your Threadly email', `Hi ${user.name}, please confirm your email address.`,
      'Verify my email', `${process.env.API_URL || 'http://localhost:5000'}/api/verify-email?token=${raw}`);
  } catch (e) { console.error(e.message); }
}

// Referral points: the friend and the new customer both get them, once, after a verified email and a big enough delivered order
export async function rewardReferral(userId) {
  const big = await Order.exists({ user: userId, status: 'Delivered', total: { $gte: REF_MIN } });
  if (!big) return false;
  const claim = await User.findOneAndUpdate({ _id: userId, referredBy: { $exists: true }, referralRewarded: { $ne: true }, emailVerified: true }, { referralRewarded: true });
  if (!claim) return false;
  await User.updateMany({ _id: { $in: [claim._id, claim.referredBy] } }, { $inc: { points: REF_POINTS } });
  return true;
}

const limits = new Map(); // simple per-visitor limit for the email routes
const tooMany = (key, max, ms) => {
  const now = Date.now(), t = (limits.get(key) || []).filter((x) => now - x < ms);
  t.push(now); limits.set(key, t);
  return t.length > max;
};

export function accounts(app, { auth, fail }) {
  // "Forgot password": always answers OK, so nobody can use it to find out which emails have an account
  app.post('/api/forgot', async (req, res) => {
    if (tooMany('forgot:' + req.ip, 5, 600000)) return fail(res, 429, 'Too many requests. Please wait a few minutes.');
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(res, 400, 'Enter a valid email');
    const user = await User.findOne({ email });
    if (user) {
      try {
        const raw = await issue(user._id, 'resetHash', 'resetExpires', HOUR);
        await sendAction(user.email, 'Reset your Threadly password', `Hi ${user.name}, use the button to choose a new password. The link works for 1 hour. If you did not ask for this, ignore this email.`,
          'Choose a new password', `${clientUrl()}/reset?token=${raw}`);
      } catch (e) { console.error(e.message); }
    }
    res.json({ ok: true });
  });

  app.post('/api/reset', async (req, res) => {
    if (tooMany('reset:' + req.ip, 10, 600000)) return fail(res, 429, 'Too many attempts. Please wait a few minutes.');
    const password = String(req.body.password || '');
    if (password.length < 8) return fail(res, 400, 'Password must be at least 8 characters');
    const token = String(req.body.token || '');
    if (!token) return fail(res, 400, 'This link is not valid or has expired');
    const user = await User.findOneAndUpdate({ resetHash: sha(token), resetExpires: { $gt: new Date() } },
      { passwordHash: await bcrypt.hash(password, 10), $unset: { resetHash: 1, resetExpires: 1 } });
    if (!user) return fail(res, 400, 'This link is not valid or has expired');
    res.json({ ok: true });
  });

  app.get('/api/verify-email', async (req, res) => {
    const token = String(req.query.token || '');
    const user = token && await User.findOneAndUpdate({ verifyHash: sha(token), verifyExpires: { $gt: new Date() } },
      { emailVerified: true, $unset: { verifyHash: 1, verifyExpires: 1 } });
    if (user) await rewardReferral(user._id).catch(console.error);
    res.redirect(`${clientUrl()}/login?verified=${user ? 1 : 0}`);
  });

  app.post('/api/resend-verification', auth, async (req, res) => {
    if (tooMany('verify:' + req.user.id, 3, 600000)) return fail(res, 429, 'Please wait a few minutes before asking again');
    const user = await User.findById(req.user.id);
    if (!user) return fail(res, 404, 'Account not found');
    if (user.emailVerified) return res.json({ ok: true, already: true });
    await sendVerification(user);
    res.json({ ok: true });
  });

  app.post('/api/google', async (req, res) => {
    try {
      const p = await verifyGoogle(String(req.body.credential || ''));
      let user = await User.findOne({ email: p.email.toLowerCase() });
      if (!user) {
        user = await createUser({ name: p.name || p.email.split('@')[0], email: p.email,
          passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10), emailVerified: true }, req.body.ref); // Google already checked the email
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
    res.json({ name: u.name, email: u.email, emailVerified: Boolean(u.emailVerified), points: u.points || 0, referralCode: u.referralCode,
      referred: referred.length, rewarded: referred.filter((r) => r.referralRewarded).length, reward: REF_POINTS, minOrder: REF_MIN });
  });
}
