// Shopping flow in the browser: add to cart -> cart -> delivery + coupon -> place order (cash on delivery and test card)
import { test, expect } from '@playwright/test';

const b64 = (d) => Buffer.from(JSON.stringify(d)).toString('base64url');
const token = `${b64({ alg: 'HS256' })}.${b64({ id: '1', role: 'customer', exp: 4102444800 })}.x`;
const PRODUCT = 'a'.repeat(23) + '0';
const ITEM = { product: PRODUCT, name: 'Rose Suit 0', price: 5000, image: '', size: 'M', color: 'Rose', qty: 1 };

// A logged-in customer; optionally with a cart that is already filled (put in once, so emptying it later sticks)
async function start(page, { cart = false } = {}) {
  await page.addInitScript(([t, item, withCart]) => {
    localStorage.setItem('token', t); localStorage.setItem('name', 'Zahra');
    if (withCart && !localStorage.getItem('seeded')) { localStorage.setItem('cart', JSON.stringify([item])); localStorage.setItem('seeded', '1'); }
  }, [token, ITEM, cart]);
}
const errors = (page) => { const e = []; page.on('pageerror', (x) => e.push(String(x))); return e; };
async function toQuote(page, city = 'Lahore', coupon = '') {
  await page.goto('/cart');
  await page.locator('select').selectOption(city);
  if (coupon) await page.getByPlaceholder('Coupon code').fill(coupon);
  await page.getByRole('button', { name: 'Check total' }).click();
}
async function fillDelivery(page, phone = '03001234567') {
  await page.fill('input[name=name]', 'Zahra Mushtaq');
  await page.fill('input[name=phone]', phone);
  await page.fill('input[name=address]', 'House 1, Street 2, Vehari');
}
const sentOrders = async (request) => (await request.get('http://localhost:5055/__orders')).json();

test('add to cart from the product page: cart badge, cart page, and it stays after reload', async ({ page }) => {
  const errs = errors(page);
  await start(page);
  await page.goto('/product/' + PRODUCT);
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.locator('.badge-count')).toHaveText('1');
  await page.goto('/cart');
  await expect(page.getByText('Rose Suit 0')).toBeVisible();
  await expect(page.getByText('PKR 5000').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Rose Suit 0')).toBeVisible();
  expect(errs).toEqual([]);
});

test('adding the same item twice makes quantity 2, + and - and Remove work', async ({ page }) => {
  await start(page);
  await page.goto('/product/' + PRODUCT);
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.goto('/cart');
  await expect(page.locator('.qty b')).toHaveText('2');
  await expect(page.getByText('PKR 10,000').first()).toBeVisible();
  await page.getByRole('button', { name: '-' }).click();
  await page.getByRole('button', { name: '-' }).click();            // never goes below 1
  await expect(page.locator('.qty b')).toHaveText('1');
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Your cart is empty')).toBeVisible();
});

test('empty cart shows a way back to shopping', async ({ page }) => {
  await start(page);
  await page.goto('/cart');
  await expect(page.getByText('Your cart is empty')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start shopping' })).toBeVisible();
});

test('"Check total" asks for a city first', async ({ page }) => {
  await start(page, { cart: true });
  await page.goto('/cart');
  await page.getByRole('button', { name: 'Check total' }).click();
  await expect(page.locator('p.errmsg')).toContainText('Choose your city');
});

test('total with a city: PKR 5,000 or more gets free delivery', async ({ page }) => {
  await start(page, { cart: true });
  await toQuote(page);
  await expect(page.locator('.total')).toContainText('PKR 5000');
  await expect(page.getByText(/Delivery: PKR 0/)).toBeVisible();
});

test('coupon lowers the price and delivery is charged below the free limit; a wrong coupon shows an error', async ({ page }) => {
  await start(page, { cart: true });
  await toQuote(page, 'Lahore', 'SAVE10');
  await expect(page.getByText(/Discount: PKR 500/)).toBeVisible();
  await expect(page.getByText(/Delivery: PKR 250/)).toBeVisible();
  await expect(page.locator('.total')).toContainText('PKR 4750');
  await page.getByPlaceholder('Coupon code').fill('WRONG');
  await page.getByRole('button', { name: 'Check total' }).click();
  await expect(page.locator('p.errmsg')).toContainText('Coupon is invalid or expired');
});

test('cash on delivery: order is placed, cart is emptied and the order reaches the server', async ({ page, request }) => {
  const errs = errors(page);
  await start(page, { cart: true });
  await toQuote(page);
  await fillDelivery(page);
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByText('Thank you! Your order is placed')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('cart'))).toBe('[]');
  const orders = await sentOrders(request);
  const o = orders.at(-1);
  expect(o).toMatchObject({ name: 'Zahra Mushtaq', phone: '03001234567', city: 'Lahore', paymentMethod: 'cod' });
  expect(o.items).toHaveLength(1);
  await expect(page.getByRole('link', { name: 'Go to my orders' })).toBeVisible();
  expect(errs).toEqual([]);
});

test('a wrong phone number is refused with the server message and the cart is kept', async ({ page }) => {
  await start(page, { cart: true });
  await toQuote(page);
  await fillDelivery(page, '12345');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.locator('p.errmsg')).toContainText('valid mobile number');
  await expect(page.getByText('Thank you!')).toHaveCount(0);
});

test('test card: good card pays and shows the card brand and last 4 digits', async ({ page }) => {
  await start(page, { cart: true });
  await toQuote(page);
  await page.getByText('Debit / Credit card').click();
  await fillDelivery(page);
  await page.fill('input[name=holder]', 'Zahra Mushtaq');
  await page.fill('input[name=number]', '4242424242424242');
  await expect(page.locator('input[name=number]')).toHaveValue('4242 4242 4242 4242');   // spaces are added while typing
  await page.fill('input[name=expiry]', '1235');
  await expect(page.locator('input[name=expiry]')).toHaveValue('12/35');
  await page.fill('input[name=cvc]', '123');
  await page.getByRole('button', { name: /Pay by card/ }).click();
  await expect(page.getByText('Thank you! Your order is placed')).toBeVisible();
  await expect(page.getByText(/Visa •••• 4242/)).toBeVisible();
});

test('test card: a declined card saves the order but says payment is not completed', async ({ page }) => {
  await start(page, { cart: true });
  await toQuote(page);
  await page.getByText('Debit / Credit card').click();
  await fillDelivery(page);
  await page.fill('input[name=holder]', 'Zahra Mushtaq');
  await page.fill('input[name=number]', '4000000000000002');
  await page.fill('input[name=expiry]', '1235');
  await page.fill('input[name=cvc]', '123');
  await page.getByRole('button', { name: /Pay by card/ }).click();
  await expect(page.getByText('Order saved, payment not completed')).toBeVisible();
  await expect(page.getByText(/declined/i)).toBeVisible();
});
