const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { computeTotals } = require('../utils/pricing');

async function getOrCreate(userId) {
  return (await Cart.findOne({ user: userId })) || Cart.create({ user: userId, items: [] });
}

async function present(cart, couponCode) {
  await cart.populate({ path: 'items.product', select: 'title slug price mrp images color category sizes brand' });
  const items = [];
  let dirty = false;
  for (const it of cart.items) {
    if (!it.product) { dirty = true; continue; } // product deleted
    const sz = it.product.sizes.find((s) => s.label === it.size);
    const available = sz ? sz.stock : 0;
    items.push({
      product: it.product,
      size: it.size,
      qty: it.qty,
      available,
      lineTotal: it.product.price * it.qty,
      problem: available === 0 ? 'Out of stock' : it.qty > available ? `Only ${available} left` : null,
    });
  }
  if (dirty) {
    cart.items = cart.items.filter((i) => i.product);
    await cart.save();
  }
  const itemsPrice = items.reduce((n, i) => n + i.lineTotal, 0);
  return { items, count: items.reduce((n, i) => n + i.qty, 0), totals: computeTotals(itemsPrice, couponCode) };
}

exports.getCart = asyncHandler(async (req, res) => {
  res.json(await present(await getOrCreate(req.user._id), req.query.coupon));
});

exports.addItem = asyncHandler(async (req, res) => {
  const { productId, size } = req.body;
  const qty = Math.max(1, Math.min(10, parseInt(req.body.qty, 10) || 1));
  const product = await Product.findById(productId);
  if (!product) throw new ApiError(404, 'Product not found');
  const sz = product.sizes.find((s) => s.label === size);
  if (!sz) throw new ApiError(400, 'Please choose a valid size');
  if (sz.stock < 1) throw new ApiError(400, 'This size is out of stock');

  const cart = await getOrCreate(req.user._id);
  const existing = cart.items.find((i) => String(i.product) === String(product._id) && i.size === size);
  const newQty = Math.min(10, sz.stock, (existing ? existing.qty : 0) + qty);
  if (existing) existing.qty = newQty;
  else cart.items.push({ product: product._id, size, qty: Math.min(qty, sz.stock) });
  await cart.save();
  res.status(201).json(await present(cart));
});

exports.updateItem = asyncHandler(async (req, res) => {
  const { productId, size } = req.body;
  const qty = parseInt(req.body.qty, 10);
  const cart = await getOrCreate(req.user._id);
  const item = cart.items.find((i) => String(i.product) === String(productId) && i.size === size);
  if (!item) throw new ApiError(404, 'Item not in cart');
  if (!(qty >= 1 && qty <= 10)) throw new ApiError(400, 'Quantity must be between 1 and 10');
  const product = await Product.findById(productId).select('sizes');
  if (!product) throw new ApiError(404, 'Product not found');
  const stock = product.sizes.find((s) => s.label === size)?.stock || 0;
  if (stock < 1) throw new ApiError(400, 'This size is now out of stock');
  if (qty > stock) throw new ApiError(400, `Only ${stock} left for this size`);
  item.qty = qty;
  await cart.save();
  res.json(await present(cart));
});

exports.removeItem = asyncHandler(async (req, res) => {
  const { productId, size } = req.query;
  const cart = await getOrCreate(req.user._id);
  cart.items = cart.items.filter((i) => !(String(i.product) === String(productId) && i.size === size));
  await cart.save();
  res.json(await present(cart));
});

exports.clearCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreate(req.user._id);
  cart.items = [];
  await cart.save();
  res.json(await present(cart));
});
