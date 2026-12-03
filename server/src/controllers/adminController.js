const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { cancelOrder } = require('../services/orderService');

exports.stats = asyncHandler(async (req, res) => {
  const paid = { 'payment.status': 'paid' };
  const [revenueAgg, orders, customers, products, lowStock, topSelling] = await Promise.all([
    Order.aggregate([{ $match: paid }, { $group: { _id: null, revenue: { $sum: '$totalPrice' } } }]),
    Order.countDocuments({ status: { $ne: 'pending_payment' } }),
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments(),
    Product.find({ 'sizes.stock': { $lte: 2 } }).select('title sizes slug').limit(10),
    Product.find({ sold: { $gt: 0 } }).select('title sold price slug').sort({ sold: -1 }).limit(5),
  ]);
  res.json({ revenue: revenueAgg[0]?.revenue || 0, orders, customers, products, lowStock, topSelling });
});

exports.listOrders = asyncHandler(async (req, res) => {
  const filter = req.query.status ? { status: String(req.query.status) } : { status: { $ne: 'pending_payment' } };
  const orders = await Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 }).limit(100);
  res.json({ orders });
});

exports.updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  const { status } = req.body;
  if (!['processing', 'shipped', 'delivered', 'cancelled'].includes(status)) throw new ApiError(400, 'Invalid status');
  if (['cancelled', 'delivered'].includes(order.status)) throw new ApiError(400, `A ${order.status} order cannot change status`);
  if (status === 'cancelled' && order.status === 'pending_payment') throw new ApiError(400, 'Pending payment orders must be cancelled by the customer');
  if (status === 'cancelled') return res.json({ order: await cancelOrder(order) });
  if (status === 'processing' && order.status !== 'processing') throw new ApiError(400, 'Cannot move an order back to processing');
  if (status === 'shipped' && order.status !== 'processing') throw new ApiError(400, 'Only processing orders can be shipped');
  if (status === 'delivered' && order.status !== 'shipped') throw new ApiError(400, 'Only shipped orders can be delivered');
  order.status = status;
  if (status === 'delivered') {
    order.deliveredAt = new Date();
    if (order.payment.method === 'cod') { order.payment.status = 'paid'; order.payment.paidAt = new Date(); }
  }
  await order.save();
  res.json({ order });
});
