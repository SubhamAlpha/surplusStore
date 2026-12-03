const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { protect, adminOnly } = require('../middleware/auth');
const auth = require('../controllers/authController');
const products = require('../controllers/productController');
const cart = require('../controllers/cartController');
const orders = require('../controllers/orderController');
const payments = require('../controllers/paymentController');
const admin = require('../controllers/adminController');

const strict = (max) =>
  rateLimit({ windowMs: 15 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many attempts. Please try again later.' },
    skip: () => process.env.NODE_ENV === 'test' });

// auth
router.post('/auth/register', strict(20), auth.register);
router.post('/auth/login', strict(20), auth.login);
router.get('/auth/me', protect, auth.me);
router.put('/auth/me', protect, auth.updateProfile);
router.post('/auth/addresses', protect, auth.addAddress);
router.delete('/auth/addresses/:id', protect, auth.deleteAddress);

// products (public reads)
router.get('/products', products.listProducts);
router.get('/products/suggest', products.suggest);
router.get('/products/:key', products.getProduct);
router.post('/products/:key/reviews', protect, products.addReview);
router.delete('/products/:key/reviews/:reviewId', protect, products.deleteReview);
router.post('/products', protect, adminOnly, products.createProduct);
router.put('/products/:key', protect, adminOnly, products.updateProduct);
router.delete('/products/:key', protect, adminOnly, products.deleteProduct);

// wishlist
router.get('/wishlist', protect, products.getWishlist);
router.post('/wishlist/:id', protect, products.toggleWishlist);

// cart
router.get('/cart', protect, cart.getCart);
router.post('/cart', protect, cart.addItem);
router.put('/cart', protect, cart.updateItem);
router.delete('/cart/item', protect, cart.removeItem);
router.delete('/cart', protect, cart.clearCart);

// orders
router.post('/orders/quote', protect, orders.quote);
router.post('/orders', protect, orders.createOrder);
router.get('/orders/mine', protect, orders.myOrders);
router.get('/orders/:id', protect, orders.getOrder);
router.put('/orders/:id/cancel', protect, orders.cancel);

// payments (webhook is mounted in app.js because it needs the raw body)
router.post('/payments/create-order', protect, strict(60), payments.createGatewayOrder);
router.post('/payments/verify', protect, strict(60), payments.verify);
router.post('/payments/failed', protect, payments.reportFailure);
router.post('/payments/cod', protect, payments.cashOnDelivery);

// admin
router.get('/admin/stats', protect, adminOnly, admin.stats);
router.get('/admin/orders', protect, adminOnly, admin.listOrders);
router.put('/admin/orders/:id/status', protect, adminOnly, admin.updateOrderStatus);

module.exports = router;
