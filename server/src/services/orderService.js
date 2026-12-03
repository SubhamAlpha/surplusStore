const Order = require('../models/Order');
const Product = require('../models/Product');
const Cart = require('../models/Cart');

// Stock changes use Mongoose optimistic concurrency: save() only succeeds if the document
// version is unchanged since we read it, otherwise a VersionError is thrown and we retry.
// This keeps two simultaneous buyers from overselling the last item.
async function adjustStock(productId, size, delta, { requireEnough = false } = {}) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const p = await Product.findById(productId);
    const sz = p && p.sizes.find((s) => s.label === size);
    if (!sz) return false;
    if (requireEnough && sz.stock < -delta) return false;
    sz.stock = Math.max(0, sz.stock + delta);
    p.sold = Math.max(0, (p.sold || 0) - delta);
    try {
      await p.save();
      return true;
    } catch (e) {
      if (e.name !== 'VersionError') throw e;
    }
  }
  throw new Error('Could not update stock, please retry');
}

// Reserve stock for all lines, or none (rolls back on failure)
async function reserveStock(items) {
  const done = [];
  for (const it of items) {
    if (!(await adjustStock(it.product, it.size, -it.qty, { requireEnough: true }))) {
      await releaseStock(done);
      return false;
    }
    done.push(it);
  }
  return true;
}

async function releaseStock(items) {
  for (const it of items) await adjustStock(it.product, it.size, it.qty);
}

// Idempotent: safe to call from both /verify and the webhook.
async function markOrderPaid(orderId, { paymentId, signature, method }) {
  // Claim the order atomically so only one caller performs the stock reservation
  const claimed = await Order.findOneAndUpdate(
    { _id: orderId, 'payment.status': 'pending' },
    { $set: { 'payment.status': 'paid', 'payment.paymentId': paymentId, 'payment.signature': signature || undefined, 'payment.method': method, 'payment.paidAt': new Date() } },
    { returnDocument: 'after' }
  );
  if (!claimed) return Order.findById(orderId); // already processed

  let ok;
  try {
    ok = await reserveStock(claimed.items);
  } catch (e) {
    // infrastructure error: un-claim so the webhook / verify call can safely retry
    await Order.updateOne({ _id: orderId }, { $set: { 'payment.status': 'pending' } });
    throw e;
  }
  if (!ok) {
    claimed.payment.status = 'refunded';
    claimed.payment.failureReason = 'Item went out of stock before payment completed. Auto-refund initiated.';
    claimed.status = 'cancelled';
    await claimed.save();
    return claimed;
  }
  claimed.status = 'processing';
  await claimed.save();
  if (claimed.fromCart) await Cart.updateOne({ user: claimed.user }, { $set: { items: [] } });
  return claimed;
}

async function cancelOrder(order) {
  // stock is held for every order that got past payment (including cash-on-delivery)
  const holdsStock = ['processing', 'shipped'].includes(order.status);
  if (holdsStock) await releaseStock(order.items);
  if (order.payment.status === 'paid') order.payment.status = 'refunded';
  order.status = 'cancelled';
  await order.save();
  return order;
}

module.exports = { reserveStock, releaseStock, markOrderPaid, cancelOrder };
