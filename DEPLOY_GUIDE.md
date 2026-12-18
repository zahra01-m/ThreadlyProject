# Deploy Threadly: MongoDB Atlas + Render (backend) + Vercel (frontend)

Order: 1 GitHub > 2 Atlas > 3 Render > 4 Vercel > 5 connect them > 6 test.
Keep a notepad with your two addresses: BACKEND (from Render) and FRONTEND (from Vercel).

## 0. Before you start
- Apply this zip first (copy `backend`, `frontend` and `.gitignore` into your project, Replace). It fixes the admin Orders page and adds a health check, proxy and multi-address CORS support.
- Run the site locally once more and check shopping, login and /admin work.
- Make sure `.env` and `.env.local` are NOT uploaded (the .gitignore handles this). Use NEW keys for production if you pasted old ones anywhere.

## 1. Put the project on GitHub
1. Create an account at github.com > New repository > name `threadly` > Private (or Public) > Create.
2. Open your project folder in VS Code > Source Control icon > Initialize Repository > type a message > Commit.
3. "Publish Branch" (or follow GitHub's "push an existing repository" commands). Choose the repository you made.
4. On github.com open the repo: you should see `backend` and `frontend`, and NO file called `.env`. If you see one, delete it from the repo and change every key inside it.
The product images (about 50 MB in frontend/public/products) upload with it. That is fine.

## 2. MongoDB Atlas
1. Atlas > Network Access > Add IP Address > "Allow access from anywhere" (0.0.0.0/0) > Confirm. Render's free servers have changing addresses, so this is needed.
2. Atlas > Database > Connect > Drivers > copy your connection string (you already use it locally). Keep the same database so your 440 products and admin login are already there.
3. Use a strong database password (no @ or / characters, or URL-encode them).

## 3. Backend on Render
1. render.com > sign up with GitHub > New > Web Service > pick your repo.
2. Settings: Root Directory `backend` | Runtime Node | Build Command `npm install` | Start Command `node server.js` | Instance type Free.
3. Advanced > Health Check Path `/api/health`.
4. Environment variables (copy from your local backend/.env, then change these):
   - `CLIENT_URL` = your FRONTEND address (fill in after step 4; no slash at the end). Several addresses can be separated by commas.
   - `API_URL` = your BACKEND address (https://threadly-api.onrender.com style, no slash)
   - `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLOUDINARY_*`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `BREVO_API_KEY`, `EMAIL_FROM`, `TWILIO_*`, `GOOGLE_CLIENT_ID`, `WELCOME_CODE`, plus `STRIPE_SECRET_KEY` and the wallet/bank lines if you use them.
5. Create Web Service. Wait for "Live". Open `https://YOUR-BACKEND/api/health`: it must show {"ok":true}.
6. Open `https://YOUR-BACKEND/api/products` : you should see product data.

## 4. Frontend on Vercel
1. vercel.com > sign up with GitHub > Add New > Project > import the repo.
2. Root Directory: `frontend`. Framework: Next.js (detected). 
3. Environment Variables:
   - `NEXT_PUBLIC_API_URL` = your BACKEND address
   - `NEXT_PUBLIC_SITE_URL` = your FRONTEND address (you get it after the first deploy; add it, then redeploy)
   - `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (as in your local .env.local)
4. Deploy. Copy the address (for example https://threadly.vercel.app).
NEXT_PUBLIC variables are baked in during the build, so after changing one you must Redeploy.

## 5. Connect them
1. Render > your service > Environment: set `CLIENT_URL` to the Vercel address > Save (it redeploys).
2. Vercel > Settings > Environment Variables: set `NEXT_PUBLIC_SITE_URL` > Deployments > Redeploy.
3. Google Cloud Console > Credentials > your OAuth client > add the Vercel address under Authorized JavaScript origins.
4. Stripe (if used): nothing to change. Brevo/Twilio: nothing to change.
5. Google Search Console: add the Vercel address and submit `/sitemap.xml`.

## 6. Test the live site (take screenshots for the report)
[ ] Home page loads with products and banner   [ ] English / Urdu switch
[ ] Search, filters, category menu             [ ] Product page, size finder, reviews
[ ] Sign up + welcome email                    [ ] Google login
[ ] Add to cart, choose city, coupon, points   [ ] Cash on delivery order + confirmation email/WhatsApp
[ ] Wallet payment with transaction ID         [ ] Card test payment (if Stripe is set up)
[ ] Admin: status > Shipped with tracking, customer sees it  [ ] Cancel a pending order
[ ] AI stylist, AI content generator           [ ] Dashboard charts, customers, stock
[ ] Campaign to a segment, abandoned cart reminder, newsletter signup
[ ] Referral: second account signs up from the link, first order Delivered, both get points
[ ] Google Analytics Realtime shows visits; Meta Pixel Helper shows events
[ ] Lighthouse on the live home page and a product page (mobile)

## Free plan limits (checked December 2026)
- Render free web services go to sleep after 15 minutes without traffic, and the first request then takes about a minute. 750 free hours per month are shared by your workspace. Open the site a few minutes before your demo or viva so it is awake.
- Do not rely on a pinger to keep it awake all month; it uses up your free hours. A paid instance (about $7 a month) never sleeps.
- Render free services lose local files on redeploy. That is fine here, because images are in Cloudinary and the project, and data is in Atlas.
- Render's free services block normal email (SMTP) ports; this project sends email through Brevo's web API, so it is not affected.
- Vercel's free Hobby plan is for personal, non-commercial use. A course project is fine; a real shop needs a paid plan.
- Email open tracking only works properly now because API_URL is a public address.

## If something breaks
| Problem | Fix |
|---|---|
| Browser shows "Failed to fetch" or CORS error | CLIENT_URL on Render must equal the Vercel address exactly (https, no slash). Save and wait for redeploy. |
| Products do not load, API is slow once | The backend was asleep. Wait a minute and refresh. |
| Backend log: MongoDB connection / IP error | Atlas Network Access must allow 0.0.0.0/0. Check the password in MONGODB_URI. |
| Google button missing or "origin not allowed" | Set NEXT_PUBLIC_GOOGLE_CLIENT_ID, redeploy, and add the Vercel address in Google Cloud. |
| Images missing | Check the files exist in frontend/public/products on GitHub; redeploy. |
| Emails not arriving | Verify EMAIL_FROM in Brevo; look at Render logs for "Email:". Check spam. |
| Changed an env value but nothing happened | Render redeploys on save. Vercel needs a manual Redeploy for NEXT_PUBLIC values. |
Always read the Render "Logs" tab and the Vercel "Deployments > Logs" first. Send me the exact error line if you are stuck.

## After deployment: keep working locally
Local and live can share the same Atlas database. Push changes to GitHub and both Render and Vercel deploy again automatically.
