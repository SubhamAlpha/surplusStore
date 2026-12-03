const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { computeTotals } = require('../utils/pricing');
const { cancelOrder } = require('../services/orderService');
const mongoose = require('mongoose');

// Builds validated line items with prices read from the DB (never trust client prices)
async function buildItems(req) {
  let raw;
  let fromCart = false;
  if (Array.isArray(req.body.items) && req.body.items.length) {
    raw = req.body.items.map((i) => ({ product: i.productId, size: i.size, qty: parseInt(i.qty, 10) || 1 }));
  } else {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart || !cart.items.length) throw new ApiError(400, 'Your cart is empty');
    raw = cart.items.map((i) => ({ product: i.product, size: i.size, qty: i.qty }));
    fromCart = true;
  }

  const merged = new Map();
  for (const r of raw) {
    if (!mongoose.isValidObjectId(r.product)) throw new ApiError(400, 'Invalid product in your order');
    if (r.qty < 1 || r.qty > 10) throw new ApiError(400, 'Quantity must be between 1 and 10');
    const key = `${r.product}:${r.size}`;
    const previous = merged.get(key);
    const qty = Math.min(10, (previous?.qty || 0) + r.qty);
    merged.set(key, { product: r.product, size: r.size, qty });
  }

  const ids = [...new Set([...merged.values()].map((r) => String(r.product)))];
  const products = await Product.find({ _id: { $in: ids } });
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const items = [];
  for (const r of merged.values()) {
    const p = byId.get(String(r.product));
    if (!p) throw new ApiError(400, 'A product in your order no longer exists');
    const sz = p.sizes.find((s) => s.label === r.size);
    if (!sz) throw new ApiError(400, `Invalid size for ${p.title}`);
    if (sz.stock < r.qty) throw new ApiError(400, sz.stock === 0 ? `${p.title} (${r.size}) is out of stock` : `Only ${sz.stock} left of ${p.title} (${r.size})`);
    items.push({
      product: p._id, title: p.title, slug: p.slug, category: p.category, colorHex: p.color?.hex,
      image: p.images?.[0], size: r.size, qty: r.qty, price: p.price,
    });
  }
  return { items, fromCart };
}

exports.quote = asyncHandler(async (req, res) => {
  const { items } = await buildItems(req);
  const itemsPrice = items.reduce((n, i) => n + i.price * i.qty, 0);
  res.json({ totals: computeTotals(itemsPrice, req.body.coupon) });
});

exports.createOrder = asyncHandler(async (req, res) => {
  const a = req.body.shippingAddress || {};
  const required = ['fullName', 'phone', 'line1', 'city', 'state', 'pincode'];
  const missing = required.filter((k) => typeof a[k] !== 'string' || !a[k].trim());
  if (missing.length) throw new ApiError(400, 'Shipping address is incomplete', Object.fromEntries(missing.map((k) => [k, 'Required'])));
  if (!/^\d{6}$/.test(a.pincode)) throw new ApiError(400, 'Pincode must be 6 digits');
  if (!/^\d{10}$/.test(a.phone)) throw new ApiError(400, 'Phone must be 10 digits');

  const { items, fromCart } = await buildItems(req);
  const itemsPrice = items.reduce((n, i) => n + i.price * i.qty, 0);
  const t = computeTotals(itemsPrice, req.body.coupon);
  if (req.body.coupon && t.couponError) throw new ApiError(400, t.couponError);

  const order = await Order.create({
    user: req.user._id,
    items,
    fromCart,
    shippingAddress: Object.fromEntries(required.concat('line2').map((k) => [k, typeof a[k] === 'string' ? a[k].trim() : undefined])),
    coupon: t.coupon,
    itemsPrice: t.itemsPrice,
    discountPrice: t.discountPrice,
    shippingPrice: t.shippingPrice,
    taxPrice: t.taxPrice,
    totalPrice: t.totalPrice,
  });
  res.status(201).json({ order });
});

exports.myOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ orders });
});

exports.getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || (String(order.user) !== String(req.user._id) && req.user.role !== 'admin')) throw new ApiError(404, 'Order not found');
  res.json({ order });
});

exports.cancel = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || String(order.user) !== String(req.user._id)) throw new ApiError(404, 'Order not found');
  if (!['pending_payment', 'processing'].includes(order.status)) throw new ApiError(400, `A ${order.status} order cannot be cancelled`);
  res.json({ order: await cancelOrder(order) });
});
