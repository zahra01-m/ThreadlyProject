# Threadly: Fix + Update (hydration, speed, blog, account, returns)

## Kaise apply karein
1. Dono terminals band karein (Ctrl + C) aur project ka backup copy kar lein.
2. Is zip ko project folder mein extract karein ("Replace" choose karein). `.env`, `.env.local`, `node_modules` zip mein nahi hain.
3. Naye packages ki zaroorat NAHI.
4. Backend: `cd backend`, phir `npm run seed-posts` (blog posts ko pictures milengi aur 3 naye posts add honge, purane posts delete NAHI hote), phir `npm run dev`.
5. Frontend: `cd frontend`, phir `rmdir /s /q .next` (Windows) ya `rm -rf .next`, phir `npm run dev`. Browser mein Ctrl + F5.

## 1. Hydration error (reveal-init / data-rv)
`app/motion.js` JavaScript se cards/hero par `reveal-init` class aur `data-rv` laga raha tha React ke hydrate karne se pehle, isliye server aur browser ka HTML match nahi hota tha.
Ab ye file React ke HTML ko touch nahi karti. Cards ka fade-in ab sirf CSS se hota hai (`globals.css`, "Motion" section).

## 2. Website ki speed
- Shop page ab 24 products ek baar mein load karta hai + "Load more" button (pehle saare products ek saath aate the). Backend `/api/products?limit=24&skip=0` support karta hai aur sirf card ke fields bhejta hai. Admin pages ab bhi sab products dekhte hain.
- Search box har key press par server ko nahi bulata (350ms ruk kar).
- Google Fonts ab `<link>` se load hote hain (pehle CSS `@import` se, jo page ko rok deta tha). Urdu font sirf tab load hota hai jab Urdu choose karein.
- Hero logo `mark.png` 236 KB se `mark-sm.png` 19 KB. Cloudinary pictures `f_auto,q_auto` se chhoti aur modern format mein aati hain.
- Images par width/height, `decoding="async"`; pehli row eager, baaki lazy. Product/logo images 7 din browser cache mein (`next.config.mjs`).
- Hero ka lagatar chalne wala background animation, drop-shadow filters aur header ka blur hata diye (ye scroll ko slow karte the). Scroll bar ab GPU transform se chalta hai.

## 3. Blog
- Har post ka cover image: post ki apni image, warna topic ke hisaab se Threadly ki product photo khud lag jati hai (koi khali box nahi).
- Naya list page (featured post + cards, tag, date, read time) aur article page (cover, photos, "Shop this story" products, "Keep reading").
- Admin > Blog: cover picture upload, "Change picture" (purane posts ke liye), post ke text mein `![description](https://link.jpg)` se picture, `- ` se list.

## 4. Account page
Naya design: profile header, points / orders / friends / open returns, referral code (copy + WhatsApp), quick links, recent orders, Logout button.
Menu bhi ab smart hai: Login sirf logged out ko, Orders/Account/Logout sirf logged in ko, Admin sirf admin ko.

## 5. Return policy
- Public page `/returns` (steps, kya return hota hai / nahi, FAQ). Footer, top bar aur product page se link.
- Customer: My Orders > Delivered order par "Return or exchange" (items, reason, details). Window `RETURN_DAYS` (default 7) delivery ke baad se.
- Admin > Returns: Requested > Approved/Rejected > Received (stock wapas) > Refunded/Exchanged; customer ko email/WhatsApp message jata hai. Refund par payment status "Refunded" ho jata hai.
- Optional `backend/.env`: `RETURN_DAYS=7`, `REFUND_DAYS=7`.
- Policy ke alfaaz (jaise return courier kaun dega, dupatta/shawl return) `frontend/app/returns/page.js` mein hain. Apni asli policy ke mutabiq badal lein.

## Test list
[ ] Home par console mein hydration error nahi  [ ] Load more  [ ] /blog aur kisi post par images
[ ] Order Delivered karein (admin) > My Orders mein "Return or exchange" > Admin > Returns mein approve karein
[ ] Account page, Logout
