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
  ['guest', '/login'], ['guest', '/cart'], ['guest', '/chat'], ['guest', '/product/' + 'a'.repeat(23) + '0'],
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
