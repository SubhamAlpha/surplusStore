const Order = require('../models/Order');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const env = require('../config/env');
const gateway = require('../services/payLedger');
const { markOrderPaid } = require('../services/orderService');

const ownPendingOrder = async (req, id) => {
  const order = await Order.findById(id);
  if (!order || String(order.user) !== String(req.user._id)) throw new ApiError(404, 'Order not found');
  return order;
};

// Step 1: create a gateway order for our order
exports.createGatewayOrder = asyncHandler(async (req, res) => {
  const order = await ownPendingOrder(req, req.body.orderId);
  if (order.payment.status !== 'pending' || order.status !== 'pending_payment') throw new ApiError(400, 'This order is not awaiting payment');
  // amount is recomputed from the stored order total - never from the client
  const g = await gateway.createOrder({ amountInPaise: order.totalPrice * 100, receipt: String(order._id) });
  order.payment.gatewayOrderId = g.id;
  await order.save();
  res.json({
    keyId: env.payledger.keyId,
    gatewayOrderId: g.id,
    amount: g.amount,
    currency: g.currency,
    orderId: order._id,
    prefill: { name: req.user.name, email: req.user.email, contact: order.shippingAddress.phone },
  });
});

// Step 4: browser sends back what the gateway returned; we verify the HMAC signature
exports.verify = asyncHandler(async (req, res) => {
  const order = await ownPendingOrder(req, req.body.orderId);
  const { gatewayOrderId, paymentId, signature, method } = req.body;
  if (!order.payment.gatewayOrderId || order.payment.gatewayOrderId !== gatewayOrderId)
    throw new ApiError(400, 'Gateway order mismatch');
  if (!gateway.verifySignature({ orderId: gatewayOrderId, paymentId, signature }))
    throw new ApiError(400, 'Payment signature verification failed');
  const updated = await markOrderPaid(order._id, { paymentId, signature, method });
  res.json({ order: updated });
});

exports.reportFailure = asyncHandler(async (req, res) => {
  const order = await ownPendingOrder(req, req.body.orderId);
  if (order.payment.status === 'pending') {
    order.payment.failureReason = String(req.body.reason || 'Payment failed').slice(0, 200);
    await order.save();
  }
  res.json({ order });
});

// Cash on delivery: no gateway involved
exports.cashOnDelivery = asyncHandler(async (req, res) => {
  const order = await ownPendingOrder(req, req.body.orderId);
  if (order.payment.status !== 'pending' || order.status !== 'pending_payment') throw new ApiError(400, 'This order is not awaiting payment');
  if (order.totalPrice > 5000) throw new ApiError(400, 'Cash on delivery is available only for orders up to ₹5,000');
  const updated = await markOrderPaid(order._id, { paymentId: `cod_${order._id}`, method: 'cod' });
  // COD is paid on delivery: reflect that
  updated.payment.status = 'pending';
  updated.payment.paidAt = undefined;
  await updated.save();
  res.json({ order: updated });
});

// Step 5: webhook (raw body needed for signature verification)
exports.webhook = asyncHandler(async (req, res) => {
  const raw = req.body.toString('utf8');
  if (!gateway.verifyWebhookSignature(raw, req.get('X-PayLedger-Signature'))) return res.status(400).json({ message: 'Invalid signature' });
  const event = JSON.parse(raw);
  if (event.event === 'payment.captured') {
    const p = event.payload.payment;
    const order = await Order.findOne({ 'payment.gatewayOrderId': p.order_id });
    if (order) await markOrderPaid(order._id, { paymentId: p.id, method: p.method });
  }
  res.json({ received: true });
});
