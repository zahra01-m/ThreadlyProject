# Threadly Core Starter: Step by Step

## Step 1: Install
Node.js (current LTS) aur VS Code install karein. MongoDB Atlas par free cluster banayein, database user banayein, apna IP allow karein, aur connection string copy karein.

## Step 2: Backend (terminal 1)
    cd backend
    npm install
`.env.example` ko copy karke `.env` banayein aur values bharein. Phir:

    npm run seed     (admin + sample products; purane products delete ho jate hain)
    npm run dev      (http://localhost:5000)

## Step 3: Frontend (terminal 2)
    cd frontend
    npm install
    npm run dev      (http://localhost:3000)

## Step 4: Test
1. Signup karein, product kholein, cart mein add karein
2. Cash on delivery order place karein, "My Orders" check karein
3. Logout, phir admin (.env wala email/password) se login, /admin par status change karein

## Step 5: Code samjhein (is order mein)
1. backend/models.js: database
2. backend/server.js: login, products, orders
3. frontend/lib/api.js: frontend backend se kaise baat karta hai
4. frontend/app: har folder ek page hai

## Step 6: Agle stages
Search filters > product add/edit form > AI features > coupons, loyalty, flash sales > email/WhatsApp > reviews, wishlist > Urdu > analytics, SEO > deploy
