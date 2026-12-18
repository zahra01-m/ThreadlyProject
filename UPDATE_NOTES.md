# Threadly: Update (AI fix + Card payment + Better reviews)

## Kaise apply karein
1. Dono terminals band karein (Ctrl + C). Project folder ka backup copy kar lein.
2. Is zip ko project folder mein extract karein, "Replace" choose karein. (`.env`, `.env.local`, `node_modules` aur product images zip mein nahi hain, isliye ye sab safe rehte hain.)
3. Naye packages ki zaroorat NAHI (`npm install` dobara nahi chalana).
4. Backend: `cd backend` then `npm run dev`. Frontend: `cd frontend` then `npm run dev`. Browser mein Ctrl + F5.

## 1. AI Assistant "busy" kyun aa raha tha, aur ab kya hua
Pehle har message par saare products (450 tak, descriptions ke saath) Gemini ko bheje jaate the. Itna bada prompt slow tha aur Google ki free limit (429/503) jaldi hit hoti thi, to "Assistant is busy" aata tha.
Ab:
- Server pehle khud best 24 products chunta hai (category, rang, budget, English/Urdu/Roman Urdu words jaise "shadi", "sardi", "5000 se kam"), sirf wahi Gemini ko jaate hain.
- Gemini helper (`backend/ai.js`): timeout, retry, aur agar model busy ho to doosra model automatically (gemini-2.5-flash > 2.0-flash > flash-latest > flash-lite). Pura jawab maximum 22 second mein.
- Agar AI phir bhi na chale to customer ko error nahi milta: matching products local search se dikha diye jaate hain.
- Chat ko pichli baatein yaad rehti hain ("isi ko black mein dikhao"), "New chat" aur "Try again" buttons hain.
- Baaki AI features (content, marketing, size, recommendations) bhi isi helper se chalte hain, to wo bhi kam fail honge.
Agar phir bhi chat mein "AI not set up" jaisa lage: `backend/.env` mein `GEMINI_API_KEY` check karein, aur terminal mein "AI chat error:" ki line dekhein, us mein asli wajah likhi hoti hai.

## 2. Card payment
Do modes hain, aap ko kuch badalna nahi parta:
- **Test card form (default, bina Stripe key ke):** cart mein "Debit / Credit card" option aata hai, card form ke saath. Koi asli paisa nahi katta, card number kahin save nahi hota (sirf brand aur aakhri 4 digits). Test card: `4242 4242 4242 4242`, koi bhi aainda date, koi bhi CVC. Decline test: `4000 0000 0000 0002`.
- **Asli Stripe (test mode):** `backend/.env` mein `STRIPE_SECRET_KEY=sk_test_...` daal dein. Customer Stripe ke secure page par jaata hai.
  - Behtar reliability ke liye webhook: Stripe Dashboard > Developers > Webhooks > endpoint `https://YOUR-BACKEND/api/stripe/webhook`, event `checkout.session.completed`, phir signing secret `STRIPE_WEBHOOK_SECRET=whsec_...` mein daalein. (Local test: `stripe listen --forward-to localhost:5000/api/stripe/webhook`.)
- Card hide karna ho (Stripe nahi hai aur demo bhi nahi chahiye): `CARD_DEMO=off`.
Naya: "My Orders" mein unpaid card order par **Pay now** button; agar customer ne payment adhoori chhodi to 60 minute baad order khud cancel ho jaata hai aur stock wapas aa jaata hai; admin orders mein card brand/last4 dikhta hai; paid-after-cancel ka case "Refund due" mark hota hai.

## 3. Reviews
- Rating summary (average, 5 se 1 star bars, bar par click karke filter), "X% say true to size".
- Star picker, title, fit (Runs small / True to size / Runs large), character counter, photo preview.
- "Verified purchase" badge, "Helpful" votes, sort (Newest / Highest / Lowest / Most helpful), "With photos" filter, "Show more", photo zoom.
- Customer apni review edit ya delete kar sakta hai. Review form sirf unhein dikhta hai jin ka order Delivered ho.
- Product cards aur product page par star rating dikhti hai.
- Admin > Reviews: product ka naam, 1-2 star filter, aur "Reply as Threadly" jo review ke neeche dikhta hai.

## 4. Baaki improvements
- Login/Signup par rate limit (10 koshish per minute), duplicate email ka saaf error.
- Security headers, JSON error handler (stack trace kabhi browser ko nahi jaata), missing `JWT_SECRET`/`MONGODB_URI` par saaf message.
- Cart: order ke baad confirmation screen, "Please wait" (double click se double order nahi), payment methods ke icons.
- Naye Urdu translations (card, reviews, chat).

## Test list (deploy se pehle)
[ ] Chat: "shadi ke liye formal dress 15000 se kam"  [ ] Chat band internet par "Try again"
[ ] Card order (4242...) > My Orders mein Paid  [ ] Declined card (4000 0000 0000 0002) > "Pay now" se dobara
[ ] Delivered order ke baad review, edit, photo  [ ] Doosre account se "Helpful"  [ ] Admin reply
