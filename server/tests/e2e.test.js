// End-to-end API test. Needs a running MongoDB (MONGO_TEST_URI, default local).
process.env.NODE_ENV = 'test';
process.env.PORT = '5055';
process.env.SERVER_URL = 'http://127.0.0.1:5055';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || 'mongodb://127.0.0.1:27017/surpluskart_test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const app = require('../src/app');
const env = require('../src/config/env');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Product = require('../src/models/Product');

const BASE = 'http://127.0.0.1:5055';
let server;
const api = async (method, path, { body, token, raw, headers = {} } = {}) => {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(raw ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  let json = null;
  try { json = await res.json(); } catch { /* empty */ }
  return { status: res.status, body: json, headers: res.headers };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const address = { fullName: 'Test User', phone: '9876543210', line1: '12 MG Road', city: 'Bengaluru', state: 'Karnataka', pincode: '560001' };

let shopper, admin, shirt, bag;

before(async () => {
  await connectDB(env.mongoUri);
  await mongoose.connection.dropDatabase();
  await User.create({ name: 'Admin', email: 'admin@t.test', password: 'Admin@1234', role: 'admin' });
  shirt = await Product.create({
    title: 'Test Oxford Shirt', description: 'd', category: 'Shirts', brand: 'Northline', price: 600, mrp: 1500,
    sizes: [{ label: 'M', stock: 5 }, { label: 'L', stock: 1 }], color: { name: 'Sky Blue', hex: '#7fb2dd' },
  });
  bag = await Product.create({
    title: 'Test Canvas Bag', description: 'd', category: 'Bags', brand: 'Canvas & Co', price: 1200, mrp: 3000,
    sizes: [{ label: 'One Size', stock: 2 }],
  });
  await new Promise((r) => { server = app.listen(5055, r); });
  admin = (await api('POST', '/api/auth/login', { body: { email: 'admin@t.test', password: 'Admin@1234' } })).body;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
});

test('health + security headers', async () => {
  const r = await api('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-powered-by'), null);
  assert.ok(r.headers.get('x-content-type-options'));
});

test('catalogue: search, filter, sort, suggest', async () => {
  let r = await api('GET', '/api/products?search=oxford');
  assert.equal(r.body.total, 1);
  r = await api('GET', '/api/products?category=Bags&sort=price_desc');
  assert.equal(r.body.products[0].title, 'Test Canvas Bag');
  r = await api('GET', '/api/products?size=L');
  assert.equal(r.body.total, 1);
  r = await api('GET', '/api/products?search=' + encodeURIComponent('(.*'));
  assert.equal(r.status, 200); // regex chars are escaped, no crash / ReDoS
  r = await api('GET', '/api/products/suggest?q=can');
  assert.equal(r.body.suggestions.length, 1);
});

test('auth: validation, register, duplicate, login, no role escalation, NoSQL injection blocked', async () => {
  let r = await api('POST', '/api/auth/register', { body: { name: 'A', email: 'bad', password: 'short' } });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/auth/register', { body: { name: 'Riya Shah', email: 'riya@t.test', password: 'Passw0rd!', role: 'admin' } });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'customer');
  shopper = r.body;
  r = await api('POST', '/api/auth/register', { body: { name: 'Riya Shah', email: 'riya@t.test', password: 'Passw0rd!' } });
  assert.equal(r.status, 409);
  const u = await User.findOne({ email: 'riya@t.test' }).select('+password');
  assert.match(u.password, /^\$2[aby]\$10\$/); // bcrypt hash, never plaintext
  r = await api('POST', '/api/auth/login', { body: { email: 'riya@t.test', password: 'wrong' } });
  assert.equal(r.status, 401);
  r = await api('POST', '/api/auth/login', { body: { email: { $gt: '' }, password: { $gt: '' } } });
  assert.equal(r.status, 401);
  r = await api('GET', '/api/auth/me');
  assert.equal(r.status, 401);
});

test('cart: add, merge, stock cap, update, remove', async () => {
  const t = shopper.token;
  let r = await api('POST', '/api/cart', { token: t, body: { productId: shirt._id, size: 'M', qty: 2 } });
  assert.equal(r.status, 201);
  r = await api('POST', '/api/cart', { token: t, body: { productId: shirt._id, size: 'M', qty: 1 } });
  assert.equal(r.body.items[0].qty, 3);
  r = await api('POST', '/api/cart', { token: t, body: { productId: shirt._id, size: 'XXL', qty: 1 } });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/cart', { token: t, body: { productId: shirt._id, size: 'L', qty: 9 } });
  assert.equal(r.body.items.find((i) => i.size === 'L').qty, 1); // capped to stock
  r = await api('PUT', '/api/cart', { token: t, body: { productId: shirt._id, size: 'M', qty: 2 } });
  assert.equal(r.body.totals.itemsPrice, 600 * 2 + 600);
  r = await api('DELETE', `/api/cart/item?productId=${shirt._id}&size=L`, { token: t });
  assert.equal(r.body.items.length, 1);
});

test('pricing: coupon, shipping, GST', async () => {
  const r = await api('POST', '/api/orders/quote', { token: shopper.token, body: { coupon: 'WELCOME10' } });
  const t = r.body.totals;
  assert.equal(t.itemsPrice, 1200);
  assert.equal(t.discountPrice, 120);
  assert.equal(t.shippingPrice, 0); // 1080 >= 999
  assert.equal(t.taxPrice, 54);
  assert.equal(t.totalPrice, 1134);
});

test('checkout + PayLedger: declined card, bad signature, success, webhook idempotency, stock', async () => {
  const t = shopper.token;
  let r = await api('POST', '/api/orders', { token: t, body: { shippingAddress: { ...address, pincode: '12' } } });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/orders', { token: t, body: { shippingAddress: address, coupon: 'WELCOME10' } });
  assert.equal(r.status, 201);
  const order = r.body.order;
  assert.equal(order.totalPrice, 1134);

  r = await api('POST', '/api/payments/create-order', { token: t, body: { orderId: order._id } });
  assert.equal(r.status, 200);
  const g = r.body;
  assert.equal(g.amount, 113400);

  // declined card
  r = await api('POST', '/mock-gateway/v1/checkout/pay', { body: { key_id: g.keyId, order_id: g.gatewayOrderId, method: 'card', details: { number: '4000 0000 0000 0002', expiry: '12/30', cvv: '123' } } });
  assert.equal(r.status, 402);
  // wrong key
  r = await api('POST', '/mock-gateway/v1/checkout/pay', { body: { key_id: 'nope', order_id: g.gatewayOrderId, method: 'card', details: {} } });
  assert.equal(r.status, 401);
  // good card
  r = await api('POST', '/mock-gateway/v1/checkout/pay', { body: { key_id: g.keyId, order_id: g.gatewayOrderId, method: 'card', details: { number: '4111 1111 1111 1111', expiry: '12/30', cvv: '123' } } });
  assert.equal(r.status, 200);
  const pay = r.body;
  assert.ok(pay.signature);

  // tampered signature rejected
  r = await api('POST', '/api/payments/verify', { token: t, body: { orderId: order._id, gatewayOrderId: g.gatewayOrderId, paymentId: pay.payment_id, signature: 'deadbeef' } });
  assert.equal(r.status, 400);
  // signature from a different payment id rejected
  r = await api('POST', '/api/payments/verify', { token: t, body: { orderId: order._id, gatewayOrderId: g.gatewayOrderId, paymentId: 'pay_other', signature: pay.signature } });
  assert.equal(r.status, 400);
  // another user cannot verify my order
  const other = (await api('POST', '/api/auth/register', { body: { name: 'Other One', email: 'o@t.test', password: 'Passw0rd!' } })).body;
  r = await api('POST', '/api/payments/verify', { token: other.token, body: { orderId: order._id, gatewayOrderId: g.gatewayOrderId, paymentId: pay.payment_id, signature: pay.signature } });
  assert.equal(r.status, 404);

  // correct verification
  r = await api('POST', '/api/payments/verify', { token: t, body: { orderId: order._id, gatewayOrderId: g.gatewayOrderId, paymentId: pay.payment_id, signature: pay.signature, method: 'card' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.order.status, 'processing');
  assert.equal(r.body.order.payment.status, 'paid');

  // webhook arrives afterwards (~400ms) and must not double-decrement stock
  await sleep(900);
  const p = await Product.findById(shirt._id);
  assert.equal(p.sizes.find((s) => s.label === 'M').stock, 3);
  assert.equal(p.sold, 2);
  r = await api('GET', '/api/cart', { token: t });
  assert.equal(r.body.items.length, 0);

  // webhook with bad signature rejected
  r = await api('POST', '/api/payments/webhook', { raw: '{"event":"payment.captured"}', headers: { 'Content-Type': 'application/json', 'X-PayLedger-Signature': 'bad' } });
  assert.equal(r.status, 400);

  // replaying create-order for a paid order is refused
  r = await api('POST', '/api/payments/create-order', { token: t, body: { orderId: order._id } });
  assert.equal(r.status, 400);
});

test('webhook alone can complete a payment (browser closed before verify)', async () => {
  const t = shopper.token;
  const o = (await api('POST', '/api/orders', { token: t, body: { shippingAddress: address, items: [{ productId: bag._id, size: 'One Size', qty: 1 }] } })).body.order;
  const g = (await api('POST', '/api/payments/create-order', { token: t, body: { orderId: o._id } })).body;
  await api('POST', '/mock-gateway/v1/checkout/pay', { body: { key_id: g.keyId, order_id: g.gatewayOrderId, method: 'upi', details: { vpa: 'riya@okbank' } } });
  await sleep(1000);
  const r = await api('GET', `/api/orders/${o._id}`, { token: t });
  assert.equal(r.body.order.payment.status, 'paid');
  assert.equal(r.body.order.payment.method, 'upi');
  assert.equal(r.body.order.fromCart, false);
});

test('COD, cancel restores stock, out-of-stock guard', async () => {
  const t = shopper.token;
  const before = (await Product.findById(bag._id)).sizes[0].stock; // 1 left
  assert.equal(before, 1);
  const o = (await api('POST', '/api/orders', { token: t, body: { shippingAddress: address, items: [{ productId: bag._id, size: 'One Size', qty: 1 }] } })).body.order;
  let r = await api('POST', '/api/payments/cod', { token: t, body: { orderId: o._id } });
  assert.equal(r.status, 200);
  assert.equal(r.body.order.status, 'processing');
  assert.equal(r.body.order.payment.status, 'pending');
  assert.equal((await Product.findById(bag._id)).sizes[0].stock, 0);
  r = await api('POST', '/api/orders', { token: t, body: { shippingAddress: address, items: [{ productId: bag._id, size: 'One Size', qty: 1 }] } });
  assert.equal(r.status, 400); // sold out
  r = await api('PUT', `/api/orders/${o._id}/cancel`, { token: t });
  assert.equal(r.body.order.status, 'cancelled');
  assert.equal((await Product.findById(bag._id)).sizes[0].stock, 1);
});

test('reviews: verified purchase, one per user', async () => {
  let r = await api('POST', `/api/products/${shirt._id}/reviews`, { token: shopper.token, body: { rating: 5, title: 'Great', comment: 'Nice' } });
  assert.equal(r.status, 201);
  assert.equal(r.body.product.reviews[0].verifiedPurchase, true);
  assert.equal(r.body.product.rating, 5);
  r = await api('POST', `/api/products/${shirt._id}/reviews`, { token: shopper.token, body: { rating: 4 } });
  assert.equal(r.status, 409);
});

test('admin: RBAC on product CRUD and stats', async () => {
  const data = { title: 'New Tee', description: 'x', category: 'T-Shirts', brand: 'Northline', price: 200, mrp: 500, sizes: [{ label: 'M', stock: 3 }] };
  let r = await api('POST', '/api/products', { token: shopper.token, body: data });
  assert.equal(r.status, 403);
  r = await api('POST', '/api/products', { token: admin.token, body: data });
  assert.equal(r.status, 201);
  r = await api('POST', '/api/products', { token: admin.token, body: { ...data, price: -1 } });
  assert.equal(r.status, 400);
  r = await api('GET', '/api/admin/stats', { token: admin.token });
  assert.equal(r.status, 200);
  assert.ok(r.body.revenue >= 1134);
  r = await api('GET', '/api/admin/stats', { token: shopper.token });
  assert.equal(r.status, 403);
});

test('CORS: unknown origin is blocked', async () => {
  const r = await api('GET', '/api/health', { headers: { Origin: 'http://evil.example' } });
  assert.notEqual(r.status, 200);
});
