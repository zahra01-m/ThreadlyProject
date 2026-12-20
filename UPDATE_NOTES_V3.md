# Threadly V3: sale prices, sample data, working email + payments, nicer UI

## Apply
1. Stop both terminals. Back up your folder.
2. Extract the zip into the project folder (Replace). `.env`, `.env.local`, `node_modules` and product pictures are NOT in the zip.
3. `cd backend`, then `npm install` (one new package: nodemailer, only used for Gmail/SMTP), then `npm run dev`.
4. `cd frontend`, delete the `.next` folder, then `npm run dev`. Browser: Ctrl + F5.

## 1. Sale prices (old price crossed out, new price shown)
- Cards, product page, cart and receipt show `PKR 3,000` with the old `PKR 4,000` crossed out and `-25%`.
- Two ways to get it: (a) Admin > Deals flash sale (also shows a countdown on the product page), (b) Admin > Products > "Old price" for a permanent "was" price.
- The server charges exactly the price shown (one shared rule in `backend/pricing.js`).

## 2. Product page
Colour and size pickers, quantity, "Buy it now", picture zoom, highlights, product details table (fabric, sizes, code), care instructions, delivery estimate by city with a free-delivery progress bar, payment options, return policy, share (WhatsApp / copy link), recently viewed, sticky "Add to cart" bar on phones. Admin > Products has new fields: Old price, Highlights, Fabric, Care.

## 3. Home page
Hero with dress pictures, trust strip, category cards with a real dress picture (2-Piece Stitched, 3-Piece Unstitched, Abayas, Eid, Wedding, Winter), Best Sellers row, customer reviews section, product cards with "+ Quick add" (choose a size without opening the product).

## 4. Sample data (reviews, orders, etc.)
Log in as admin: tiny test-tube icon on the top bar. Press "Load sample data". It adds 8 customers, ~38 orders over 30 days (COD, card, wallet; pending, shipped, delivered, cancelled), reviews with store replies and helpful votes, a flash sale, coupons (SAMPLE10, EID20), a return request, abandoned carts, newsletter subscribers and an email campaign. The admin account also gets 2 customer-side orders. Your products and stock are never changed.
- Customer logins: `ayesha.sample@example.com` (and hira, sana, maryam, zoya, fatima, iqra, hania) with password `Sample@123`.
- "Remove sample data" deletes exactly that. Same panel is on Admin > Dashboard. Set `ALLOW_SAMPLE=off` on a live shop.

## 5. Email (what was wrong, what is new)
Before, a failed email was only a line in the terminal, so you never knew why. Now:
- Admin > Dashboard > **System check**: shows if email / card / AI / pictures are set up, a **Send test email** button, and the last messages with the real error and how to fix it (for example "sender not verified in Brevo", "use a Gmail App Password").
- Works with Brevo OR Gmail/SMTP (`SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASS` = Gmail App Password).
- Emails are now proper HTML (items table, totals, tracking, button to the receipt), retry once, and you get a "new order" email if `ADMIN_EMAIL` is set. Sample customers (example.com) are skipped.
- Most common cause of "no emails": `EMAIL_FROM` is not a verified sender in Brevo. Fix it there, then press "Send test".

## 6. Payments
- Card: real Stripe if `STRIPE_SECRET_KEY` is set, otherwise the built-in test card form (4242 4242 4242 4242). System check has "Test my Stripe key".
- New: receipt page `/orders/<id>` (print / save as PDF) linked from My Orders and the order confirmation; payment-received email when you confirm a JazzCash/Easypaisa transfer ("Confirm transfer" button in Admin > Orders); **Refund** button (through Stripe for Stripe payments, otherwise it marks it and you send the money); Stripe checkout expires with the order hold time; Orders tabs (All / Pending / ...).
- Stripe webhook (`STRIPE_WEBHOOK_SECRET`) is recommended so payment is confirmed even if the customer closes the tab.

## 7. UI
Mobile menu (hamburger), cart icon, footer with Shop / Help / Newsletter, order cards with item list, scroll animations, better spacing. Urdu translations added for the new text.

## Tests
`cd backend` then `npm test` (needs internet only the first time for the test database). 109 tests, including new ones for sale prices, sample data, email, refunds and the Stripe webhook. The Playwright tests in frontend/tests were not changed.
