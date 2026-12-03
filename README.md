# SurplusKart – MERN E-commerce for Surplus Shirts & Pre-loved Bags

An Amazon-style online store built with the **MERN stack** (MongoDB, Express, React, Node.js).
Shoppers can browse, search and filter products, pick a size, add to cart, and pay through a
**mock Razorpay-style payment gateway ("PayLedger")**, so no real API keys are needed.
Swapping in real Razorpay/Stripe later is a small, isolated change (see *Payments*).

> Capstone project – Scaler Neovarsity × Woolf, MSc Computer Science (Full-stack specialisation).

## Features

**Shopper**
- Register / login (JWT, bcrypt-hashed passwords), session persisted across reloads
- Home page with hero carousel, category tiles, deal rows (Amazon-like layout)
- Search with live auto-suggest, category dropdown, keyboard navigation
- Listing page: filters (category, **size**, condition, price range, rating, in-stock), sorting, pagination, URL-synced filters
- Product page: gallery with hover-zoom, **size selector with live stock**, size chart, condition grading, details table, reviews & rating histogram (verified-purchase badge), related products
- Cart (guest cart in localStorage, merged into the account on login), free-delivery progress bar, stock checks
- Wishlist, saved addresses, coupons (`WELCOME10`, `SURPLUS50`), GST and delivery calculation
- Checkout: address → payment method → review; **Buy Now** and cart checkout; online payment or **Cash on Delivery**
- Orders: history, status timeline, cancel (stock is restored), retry a failed payment

**Seller / admin** (`/admin`)
- KPIs (revenue, orders, customers), top sellers, low-stock alerts
- Add / edit / delete products with per-size stock, update order status

**Engineering**
- Payment flow identical to Razorpay: server-side order → gateway checkout → HMAC-SHA256 signature verification → signed **webhook** as a safety net (idempotent)
- Prices and totals are always recomputed on the server; the client is never trusted
- Optimistic concurrency on stock (Mongoose versioning + retry) so the last item can't be oversold
- 11 automated end-to-end API tests

## Tech stack

| Layer | Tech |
|---|---|
| Database | MongoDB + Mongoose |
| API | Node.js, Express 4 |
| Frontend | React 19, React Router, Vite, hand-written CSS |
| Auth & security | JWT, bcryptjs, helmet, express-rate-limit, express-mongo-sanitize, CORS allow-list |
| Payments | PayLedger (mock gateway modelled on Razorpay) |

## Project structure

```
surplus-store/
├── server/
│   ├── src/
│   │   ├── config/        env + DB connection
│   │   ├── models/        User, Product, Cart, Order, GatewayOrder
│   │   ├── controllers/   auth, product, cart, order, payment, admin
│   │   ├── routes/        REST routes + mock gateway routes
│   │   ├── services/      payLedger (gateway), orderService (stock + payment state)
│   │   ├── middleware/    auth (JWT, roles), error handling
│   │   ├── utils/         pricing, slugify, ApiError, asyncHandler
│   │   ├── seed/seed.js   demo data (32 products, users)
│   │   ├── app.js         Express app (security middleware)
│   │   └── server.js      entry point
│   ├── tests/e2e.test.js  end-to-end API tests
│   └── .env.example
└── client/
    ├── src/
    │   ├── components/    Header, ProductCard, ProductImage (SVG), PayLedgerModal, ...
    │   ├── context/       Auth, Cart, Toast
    │   ├── pages/         Home, Products, ProductDetail, Cart, Checkout, Orders, ... admin/
    │   ├── api.js         fetch wrapper
    │   └── styles.css
    └── vite.config.js     dev proxy to the API
```

## Getting started

**Prerequisites:** Node.js 18+ and a MongoDB instance (local `mongod` or a free MongoDB Atlas cluster).

```bash
# 1. API
cd server
cp .env.example .env          # edit MONGO_URI and JWT_SECRET
npm install
npm run seed                  # loads demo products and users
npm run dev                   # http://localhost:5000

# 2. Web app (new terminal)
cd client
npm install
npm run dev                   # http://localhost:5001
```

### Demo accounts
| Role | Email | Password |
|---|---|---|
| Shopper | `demo@surpluskart.test` | `Demo@1234` |
| Admin | `admin@surpluskart.test` | `Admin@1234` |

### Test payments (PayLedger test mode)
| Method | Input | Result |
|---|---|---|
| Card | `4111 1111 1111 1111`, any future expiry, any 3-digit CVV | Success |
| Card | `4000 0000 0000 0002` | Declined |
| Card | `4000 0000 0000 9995` | Insufficient funds |
| UPI | any `name@bank` | Success |
| UPI | `failure@payledger` | Fails |
| Netbanking | "Test Bank (fails)" | Fails |

### Run the tests
```bash
cd server
MONGO_TEST_URI=mongodb://127.0.0.1:27017/surpluskart_test npm test
```
The test drops its own database, so never point it at real data.

## Payments: how the flow works

```
Browser            Your API                      PayLedger (gateway)
   │  place order ─────▶ create Order (pending)
   │  pay ─────────────▶ POST /payments/create-order ──▶ createOrder(amount in paise)
   │◀── gatewayOrderId, keyId ──┘
   │  card/UPI details ───────────────────────────────▶ POST /mock-gateway/v1/checkout/pay
   │◀────────── payment_id + signature = HMAC_SHA256(order_id|payment_id, key_secret)
   │  verify ──────────▶ POST /payments/verify  (server recomputes the HMAC, timing-safe)
   │                      mark paid, reserve stock, clear cart
   │                     ◀──────────────── webhook payment.captured (signed with webhook secret)
                          idempotent: no double stock deduction
```
The browser never sees the key secret. The amount comes from the stored order, not the client.

**Going live with Razorpay:** replace the body of `createOrder()` in `server/src/services/payLedger.js` with
`razorpay.orders.create(...)`, keep `verifySignature()` (same HMAC scheme), and load Razorpay's `checkout.js`
instead of `PayLedgerModal`. Use an HTTP tunnel (e.g. ngrok) so webhooks can reach a locally running server.

## Security measures
- **bcrypt** password hashing (per-password salt, cost 10); passwords never returned (`select: false`)
- **JWT** with expiry; role checks (`adminOnly`); role is never accepted from request bodies
- **helmet** secure headers (hides `X-Powered-By`), **express-rate-limit** (global + strict on auth/payment)
- **express-mongo-sanitize** + typed inputs against NoSQL operator injection; regex input escaped
- **CORS allow-list** (`CLIENT_ORIGINS`), body size limits, same error message for wrong email/password
- Webhook and payment signatures verified with `crypto.timingSafeEqual`

## Deployment (suggested)
1. **Database:** create a free MongoDB Atlas cluster, whitelist the host, copy the connection string.
2. **API on Render:** new Web Service from this repo, root `server`, build `npm install`, start `npm start`.
   Env vars: `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, `CLIENT_ORIGINS=https://<your-site>.netlify.app`,
   `SERVER_URL=https://<your-api>.onrender.com`, plus the three `PAYLEDGER_*` values. Run `npm run seed` once.
3. **Web on Netlify:** base `client`, build `npm run build`, publish `dist`, env `VITE_API_ORIGIN=https://<your-api>.onrender.com`.
   `public/_redirects` already handles client-side routing.
4. Remember CORS: the Netlify URL must be listed in `CLIENT_ORIGINS`.

## Notes
- Product photos are generated SVG illustrations from each product's colour and category; set image URLs on a product
  (admin form) to show real photos instead.
- This is a learning project; the gateway is simulated and no real payments occur.
