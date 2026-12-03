/**
 * PayLedger – a MOCK payment gateway that mimics Razorpay's integration flow so the
 * whole app can be built and demoed without real API keys.
 *
 *  1. Server  -> gateway : createOrder(amount)              (needs key_id + key_secret)
 *  2. Browser -> gateway : pay(order_id, card/upi/...)       (public, only key_id)
 *  3. Gateway -> browser : { payment_id, order_id, signature }
 *  4. Browser -> server  : verify(...)  server recomputes HMAC_SHA256(order_id|payment_id, key_secret)
 *  5. Gateway -> server  : webhook (signed with webhook secret) as a safety net
 *
 * To go live with Razorpay: swap the body of createOrder() for razorpay.orders.create(),
 * keep verifySignature() as is (Razorpay uses the same HMAC scheme), and point the
 * frontend checkout at Razorpay's checkout.js instead of the MockCheckout modal.
 */
const crypto = require('crypto');
const env = require('../config/env');
const GatewayOrder = require('../models/GatewayOrder');

const rand = (n = 14) => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, 'x').slice(0, n);
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');
const safeEqual = (a, b) => {
  const A = Buffer.from(String(a || ''));
  const B = Buffer.from(String(b || ''));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
};

// ---- Server-side SDK (what your backend uses) ----
async function createOrder({ amountInPaise, currency = 'INR', receipt }) {
  const o = await GatewayOrder.create({ orderId: `order_${rand()}`, amount: amountInPaise, currency, receipt });
  return { id: o.orderId, amount: o.amount, currency: o.currency, receipt: o.receipt, status: o.status };
}

function signPayment(orderId, paymentId) {
  return hmac(env.payledger.keySecret, `${orderId}|${paymentId}`);
}

function verifySignature({ orderId, paymentId, signature }) {
  return safeEqual(signPayment(orderId, paymentId), signature);
}

function verifyWebhookSignature(rawBody, signature) {
  return safeEqual(hmac(env.payledger.webhookSecret, rawBody), signature);
}

// ---- Gateway-side logic (what PayLedger's servers do) ----
const luhn = (num) => {
  let sum = 0;
  let dbl = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = Number(num[i]);
    if (dbl) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
};

const TEST_CARDS = {
  '4111111111111111': { ok: true },
  '5267318187975449': { ok: true },
  '4000000000000002': { ok: false, code: 'CARD_DECLINED', desc: 'Your card was declined by the issuing bank.' },
  '4000000000009995': { ok: false, code: 'INSUFFICIENT_FUNDS', desc: 'Insufficient funds in the account.' },
};

function evaluate(method, details = {}) {
  if (method === 'card') {
    const num = String(details.number || '').replace(/\s+/g, '');
    if (!/^\d{13,19}$/.test(num) || !luhn(num)) return { ok: false, code: 'INVALID_CARD', desc: 'Card number is invalid.' };
    const m = /^(\d{1,2})\s*\/\s*(\d{2})$/.exec(String(details.expiry || ''));
    if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return { ok: false, code: 'INVALID_EXPIRY', desc: 'Expiry must be MM/YY.' };
    const exp = new Date(2000 + Number(m[2]), Number(m[1]), 1);
    if (exp <= new Date()) return { ok: false, code: 'CARD_EXPIRED', desc: 'Card has expired.' };
    if (!/^\d{3,4}$/.test(String(details.cvv || ''))) return { ok: false, code: 'INVALID_CVV', desc: 'CVV is invalid.' };
    return TEST_CARDS[num] || { ok: true };
  }
  if (method === 'upi') {
    const vpa = String(details.vpa || '').toLowerCase();
    if (!/^[\w.\-]{2,}@[a-z]{2,}$/.test(vpa)) return { ok: false, code: 'INVALID_VPA', desc: 'Enter a valid UPI ID like name@bank.' };
    if (vpa === 'failure@payledger') return { ok: false, code: 'UPI_FAILED', desc: 'UPI payment was declined.' };
    return { ok: true };
  }
  if (method === 'netbanking') {
    if (!details.bank) return { ok: false, code: 'INVALID_BANK', desc: 'Select a bank.' };
    if (details.bank === 'FAIL') return { ok: false, code: 'BANK_ERROR', desc: 'Bank server is unreachable.' };
    return { ok: true };
  }
  return { ok: false, code: 'UNSUPPORTED_METHOD', desc: 'Unsupported payment method.' };
}

async function processPayment({ orderId, method, details }) {
  const go = await GatewayOrder.findOne({ orderId });
  if (!go) return { status: 400, body: { error: { code: 'BAD_REQUEST_ERROR', description: 'Order not found at gateway.' } } };
  if (go.status === 'paid') return { status: 400, body: { error: { code: 'ALREADY_PAID', description: 'This order is already paid.' } } };

  const paymentId = `pay_${rand()}`;
  const verdict = evaluate(method, details);

  if (!verdict.ok) {
    go.attempts.push({ paymentId, method, status: 'failed', errorCode: verdict.code, errorDescription: verdict.desc });
    go.status = 'attempted';
    await go.save();
    return { status: 402, body: { error: { code: verdict.code, description: verdict.desc, payment_id: paymentId } } };
  }

  go.attempts.push({ paymentId, method, status: 'captured' });
  go.status = 'paid';
  await go.save();

  const signature = signPayment(orderId, paymentId);
  scheduleWebhook({
    event: 'payment.captured',
    created_at: Math.floor(Date.now() / 1000),
    payload: { payment: { id: paymentId, order_id: orderId, amount: go.amount, currency: go.currency, method, status: 'captured' } },
  });
  return { status: 200, body: { payment_id: paymentId, order_id: orderId, signature, method } };
}

function scheduleWebhook(event) {
  if (process.env.PAYLEDGER_DISABLE_WEBHOOK === '1') return;
  const raw = JSON.stringify(event);
  setTimeout(async () => {
    try {
      await fetch(`${env.serverUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-PayLedger-Signature': hmac(env.payledger.webhookSecret, raw) },
        body: raw,
      });
    } catch (e) {
      console.warn('[PayLedger] webhook delivery failed:', e.message);
    }
  }, 400);
}

module.exports = { createOrder, verifySignature, verifyWebhookSignature, processPayment, signPayment, TEST_CARDS };
