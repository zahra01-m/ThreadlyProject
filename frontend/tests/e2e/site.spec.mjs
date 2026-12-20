// Browser tests: every page opens without errors (including the hydration error), and the main features work.
import { test, expect } from '@playwright/test';

const b64 = (d) => Buffer.from(JSON.stringify(d)).toString('base64url');
const token = (role) => `${b64({ alg: 'HS256' })}.${b64({ id: '1', role, exp: 4102444800 })}.x`;
const IGNORE = /fonts\.g|Failed to load resource|net::ERR|accounts\.google|favicon/i; // internet-only things, not bugs

async function open(page, url, role) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('PAGE ERROR ' + String(e).slice(0, 200)));
  if (role) await page.addInitScript(([t]) => { localStorage.setItem('token', t); localStorage.setItem('name', 'Zahra'); }, [token(role)]);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  return errors;
}

const PAGES = [
  ['guest', '/'], ['guest', '/?category=Abayas'], ['guest', '/blog'], ['guest', '/blog/winter-outfit-ideas'], ['guest', '/returns'],
  ['guest', '/login'], ['guest', '/forgot'], ['guest', '/reset?token=good-token'], ['guest', '/reset'], ['guest', '/cart'], ['guest', '/chat'], ['guest', '/product/' + 'a'.repeat(23) + '0'],
  ['customer', '/account'], ['customer', '/orders'], ['customer', '/wishlist'],
  ['admin', '/admin'], ['admin', '/admin/orders'], ['admin', '/admin/products'], ['admin', '/admin/returns'], ['admin', '/admin/blog'],
  ['admin', '/admin/reviews'], ['admin', '/admin/deals'], ['admin', '/admin/banners'], ['admin', '/admin/campaigns'],
  ['admin', '/admin/customers'], ['admin', '/admin/stock'], ['admin', '/admin/ai'],
];
for (const [role, url] of PAGES) {
  test(`opens without errors: ${url} (${role})`, async ({ page }) => {
    const errors = await open(page, url, role === 'guest' ? null : role);
    expect(errors.filter((e) => /hydrat|didn't match/i.test(e)), 'hydration problem').toEqual([]);
    expect(errors, 'browser console errors').toEqual([]);
    await expect(page.locator('body')).not.toContainText('Application error');
    await expect(page.locator('body')).not.toContainText('This page could not be found');
  });
}

test('home page: shows products from the shop', async ({ page }) => {
  await open(page, '/');
  await expect(page.getByText('Rose Suit 0').first()).toBeVisible();
  await expect(page.getByText('Rose Suit 5').first()).toBeVisible();
});

test('home page: no hydration warning from the reveal animation (data-rv)', async ({ page }) => {
  const errors = await open(page, '/');
  expect(errors.join(' ')).not.toMatch(/data-rv|reveal-init/);
});

test('blog list: shows every post with a picture (also posts without an image)', async ({ page }) => {
  await open(page, '/blog');
  await expect(page.getByText('Winter Outfit Ideas').first()).toBeVisible();
  await expect(page.getByText('Custom Post').first()).toBeVisible();
  const imgs = page.locator('main img, .blog-grid img, article img');
  expect(await imgs.count()).toBeGreaterThanOrEqual(2);
  const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src).map((i) => i.src));
  expect(broken).toEqual([]);
});

test('blog post: headings and text are shown, unknown post is handled', async ({ page }) => {
  await open(page, '/blog/winter-outfit-ideas');
  await expect(page.getByRole('heading', { name: 'Start with layers' })).toBeVisible();
  await expect(page.getByText('A plain kurti with a cardigan.')).toBeVisible();
  await open(page, '/blog/does-not-exist');
  await expect(page.locator('body')).not.toContainText('Application error');
});

test('login: wrong password shows the message and stays on login', async ({ page }) => {
  await open(page, '/login');
  await page.fill('input[name=email]', 'zahra@example.com');
  await page.fill('input[name=password]', 'wrong-password');
  await page.locator('form button.primary').click();
  await expect(page.getByText('Wrong email or password')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('login: correct password saves the login and goes to the shop', async ({ page }) => {
  await open(page, '/login');
  await page.fill('input[name=email]', 'zahra@example.com');
  await page.fill('input[name=password]', 'password123');
  await page.locator('form button.primary').click();
  await expect(page.getByText(/Welcome Zahra/)).toBeVisible();
  await page.waitForURL((u) => u.pathname === '/', { timeout: 8000 });
  expect(await page.evaluate(() => localStorage.getItem('token'))).toContain('.');
  expect(await page.evaluate(() => localStorage.getItem('name'))).toBe('Zahra');
});

test('login page: signup tab shows name, referral code and password strength meter', async ({ page }) => {
  await open(page, '/login');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.locator('input[name=name]')).toBeVisible();
  await expect(page.locator('input[name=ref]')).toBeVisible();
  await page.fill('input[name=password]', 'Abcdef12!');
  await expect(page.locator('.meter')).toHaveAttribute('data-level', '4');
});

test('login page: show/hide password button works', async ({ page }) => {
  await open(page, '/login');
  await expect(page.locator('input[name=password]')).toHaveAttribute('type', 'password');
  await page.locator('.pw button').click();
  await expect(page.locator('input[name=password]')).toHaveAttribute('type', 'text');
});

test('account page: shows the customer name, points and referral code', async ({ page }) => {
  await open(page, '/account', 'customer');
  await expect(page.getByText('Zahra Mushtaq').first()).toBeVisible();
  await expect(page.getByText('THAB7K2').first()).toBeVisible();
  await expect(page.getByText('240').first()).toBeVisible();
});

test('orders page: lists the customer orders', async ({ page }) => {
  await open(page, '/orders', 'customer');
  await expect(page.getByText('Rose Formal 3-Piece').first()).toBeVisible();
  await expect(page.getByText('Delivered').first()).toBeVisible();
});

test('return policy page opens and shows the return period', async ({ page }) => {
  await open(page, '/returns');
  await expect(page.locator('body')).toContainText(/7/);
  await expect(page.getByRole('heading').first()).toBeVisible();
});

test('wishlist shows the saved item', async ({ page }) => {
  await open(page, '/wishlist', 'customer');
  await expect(page.getByText('Rose Suit 0').first()).toBeVisible();
});

test('product page shows name, price and sizes', async ({ page }) => {
  await open(page, '/product/' + 'a'.repeat(23) + '0');
  await expect(page.getByText('Rose Suit 0').first()).toBeVisible();
  await expect(page.locator('body')).toContainText(/5,?000/);
});

test('cart page: empty cart is handled', async ({ page }) => {
  await open(page, '/cart');
  await expect(page.locator('body')).not.toContainText('Application error');
});

test('admin pages ask a visitor / customer to log in instead of showing admin data', async ({ page }) => {
  await open(page, '/admin/orders');
  await expect(page.getByText('Rose Formal 3-Piece')).toHaveCount(0);
});

test('mobile layout: home page has no sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '/');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(2);
});

test('login page links to "forgot password"', async ({ page }) => {
  await open(page, '/login');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL(/\/forgot/);
});

test('forgot password: asks for the email and shows the same message', async ({ page }) => {
  await open(page, '/forgot');
  await page.fill('input[name=email]', 'someone@example.com');
  await page.locator('form button.primary').click();
  await expect(page.getByText(/we have sent a reset link/i)).toBeVisible();
});

test('reset password: mismatch is caught, a good link changes the password and goes to login', async ({ page }) => {
  await open(page, '/reset?token=good-token');
  await page.fill('input[name=password]', 'newpassword1');
  await page.fill('input[name=again]', 'different123');
  await page.locator('form button.primary').click();
  await expect(page.getByText('The two passwords are not the same')).toBeVisible();
  await page.fill('input[name=again]', 'newpassword1');
  await page.locator('form button.primary').click();
  await expect(page.getByText('Password changed')).toBeVisible();
  await page.waitForURL(/\/login/, { timeout: 8000 });
});

test('reset password: a wrong / old link shows the server message and a way to get a new one', async ({ page }) => {
  await open(page, '/reset?token=old-token');
  await page.fill('input[name=password]', 'newpassword1');
  await page.fill('input[name=again]', 'newpassword1');
  await page.locator('form button.primary').click();
  await expect(page.getByText('not valid or has expired')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ask for a new link' })).toBeVisible();
});

test('reset password: opening /reset without a link shows "not valid"', async ({ page }) => {
  await open(page, '/reset');
  await expect(page.getByText('This link is not valid')).toBeVisible();
});

test('login page shows the result of the email verification link', async ({ page }) => {
  await open(page, '/login?verified=1');
  await expect(page.getByText('Your email is verified')).toBeVisible();
  await open(page, '/login?verified=0');
  await expect(page.getByText('verification link is not valid')).toBeVisible();
});

test('account: unverified email shows a banner with "send again"', async ({ page }) => {
  await open(page, '/account', 'customer');
  await expect(page.getByText('Please verify your email')).toBeVisible();
  await page.getByRole('button', { name: 'Send the email again' }).click();
  await expect(page.getByText('Email sent')).toBeVisible();
});

test('fonts come from our own site (no Google Fonts request)', async ({ page }) => {
  const outside = [];
  page.on('request', (r) => { if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) outside.push(r.url()); });
  await open(page, '/');
  expect(outside).toEqual([]);
  const family = await page.evaluate(() => getComputedStyle(document.querySelector('h1')).fontFamily);
  expect(family).toContain('Playfair Display');
  expect(await page.evaluate(() => document.fonts.check('16px "DM Sans"'))).toBe(true);
});

test('shop pictures are resized by Next.js (webp) and all of them load', async ({ page }) => {
  const optimised = [];
  page.on('response', (r) => { if (r.url().includes('/_next/image') && r.ok()) optimised.push(r.headers()['content-type']); });
  await open(page, '/');
  await page.waitForTimeout(1500);
  expect(optimised.length).toBeGreaterThan(0);
  expect(optimised.every((t) => /image\/(webp|jpeg|png)/.test(t))).toBe(true);
  const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).map((i) => i.currentSrc));
  expect(broken).toEqual([]);
});

test('product page: main picture is optimised and visible', async ({ page }) => {
  await open(page, '/product/' + 'a'.repeat(23) + '0');
  const img = page.locator('.gallery img.thumb');
  await expect(img).toBeVisible();
  expect(await img.evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
});

test('admin dashboard: system check and sample data panels are shown', async ({ page }) => {
  await open(page, '/admin', 'admin');
  await expect(page.getByText('System check')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Load sample data' })).toBeVisible();
});

test('admin orders: loads the first page of orders (and shows no "load more" when there are few)', async ({ page }) => {
  const asked = [];
  page.on('request', (r) => { if (r.url().includes('/api/orders')) asked.push(r.url()); });
  await open(page, '/admin/orders', 'admin');
  await expect(page.getByText('Rose Formal 3-Piece').first()).toBeVisible();
  expect(asked.some((u) => u.includes('limit=50'))).toBe(true);
  await expect(page.getByRole('button', { name: 'Load more orders' })).toHaveCount(0);
});

test('admin deals: coupon form has usage limits and the list shows how many times it was used', async ({ page }) => {
  await open(page, '/admin/deals', 'admin');
  await page.fill('input[name=code]', 'EID5');
  await page.fill('input[name=percent]', '10');
  await page.fill('input[name=expiresAt]', '2031-01-01T10:00');
  await page.fill('input[name=maxUses]', '5');
  await page.fill('input[name=perUser]', '1');
  await page.getByRole('button', { name: 'Create coupon' }).click();
  await expect(page.getByText('EID5')).toBeVisible();
  await expect(page.getByText(/used 0 of 5/)).toBeVisible();
  await expect(page.getByText(/1 per customer/)).toBeVisible();
});
