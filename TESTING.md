# Threadly – how to run the tests

## Backend (API) tests – 100+ checks, no real data touched
```
cd backend
npm install
npm test
```
- First run downloads a small temporary MongoDB (needs internet once). Your real database / Atlas is **never** used.
- No real emails, WhatsApp, Stripe or Gemini calls are made (they are switched off inside the tests).
- Only one file:  `npm test -- orders`   (names: auth, products, orders, returns, reviews, content)
- Only the quick logic tests (no database):  `npm run test:unit`

## Website (browser) tests – every page + login/blog/account
```
cd frontend
npm install
npx playwright install chromium
npm run test:e2e
```
It starts a fake API and the website by itself (ports 5055 and 3100), so the real backend does not need to run.

## What is covered
| Area | File |
|---|---|
| Signup, login, wrong password, rate limit, `/me`, referral code, admin-only routes | backend/tests/auth.test.js |
| Products: list, search, filters, sort, pagination, detail, admin add/edit/delete, size help, recommendations, chat | backend/tests/products.test.js |
| Delivery fee, coupons, flash sale, points, stock, COD / wallet / test card, cancel, admin status, loyalty + referral points | backend/tests/orders.test.js |
| Return / exchange: window, reasons, duplicates, admin flow, restock, refund | backend/tests/returns.test.js |
| Reviews, helpful votes, admin reply, ratings, wishlist | backend/tests/reviews.test.js |
| Blog, banners, newsletter, saved cart, campaigns, dashboard numbers, AI tools | backend/tests/content.test.js |
| Shopping flow in the browser: add to cart, quantity, city, coupon, delivery fee, cash on delivery, test card (paid and declined) | frontend/tests/e2e/checkout.spec.mjs |
| Password reset, email verification | auth.test.js + site.spec.mjs |
| Delivery zones, size chart, segments, card check, AI parser | backend/tests/unit.test.js |
| All pages open with no console / hydration errors; login; blog; account; orders; mobile width | frontend/tests/e2e/site.spec.mjs |

## Automatic tests on GitHub
`.github/workflows/tests.yml` runs both test sets on every `git push` to `main` and on every pull request.
Open your repo on GitHub -> **Actions** tab to see the green tick or the red cross.
