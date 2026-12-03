const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const mongoose = require('mongoose');

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const num = (v) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v));
const list = (v) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : []);

function buildFilter(q, { skipCategory = false } = {}) {
  const filter = {};
  const search = typeof q.search === 'string' ? q.search.trim().slice(0, 80) : '';
  if (search) {
    filter.$and = search.split(/\s+/).map((w) => {
      const re = new RegExp(escapeRe(w), 'i');
      return { $or: [{ title: re }, { brand: re }, { category: re }, { description: re }, { 'color.name': re }] };
    });
  }
  const cats = list(q.category);
  if (cats.length && !skipCategory) filter.category = { $in: cats };
  const conds = list(q.condition);
  if (conds.length) filter.condition = { $in: conds };
  const min = num(q.minPrice);
  const max = num(q.maxPrice);
  if (min !== undefined || max !== undefined) {
    filter.price = {};
    if (min !== undefined) filter.price.$gte = min;
    if (max !== undefined) filter.price.$lte = max;
  }
  const minRating = num(q.rating);
  if (minRating) filter.rating = { $gte: minRating };
  const sizes = list(q.size);
  if (sizes.length) filter.availableSizes = { $in: sizes };
  if (q.inStock === 'true') filter.inStock = true;
  if (q.featured === 'true') filter.featured = true;
  return filter;
}

const SORTS = {
  relevance: { featured: -1, sold: -1, rating: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  newest: { createdAt: -1 },
  rating: { rating: -1, numReviews: -1 },
  discount: { mrp: -1 },
};

exports.listProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, num(req.query.page) || 1);
  const limit = Math.min(48, Math.max(1, num(req.query.limit) || 12));
  const filter = buildFilter(req.query);
  const sort = SORTS[req.query.sort] || SORTS.relevance;

  const [total, products, catFacets, sizeFacets, priceRange] = await Promise.all([
    Product.countDocuments(filter),
    Product.find(filter).select('-reviews').sort(sort).skip((page - 1) * limit).limit(limit),
    Product.aggregate([{ $match: buildFilter(req.query, { skipCategory: true }) }, { $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Product.distinct('availableSizes'),
    Promise.all([
      Product.findOne().select('price').sort({ price: 1 }),
      Product.findOne().select('price').sort({ price: -1 }),
    ]),
  ]);

  res.json({
    products,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    total,
    facets: {
      categories: catFacets.map((c) => ({ name: c._id, count: c.count })),
      sizes: sizeFacets,
      price: { min: priceRange[0]?.price || 0, max: priceRange[1]?.price || 0 },
    },
  });
});

exports.suggest = asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 40) : '';
  if (q.length < 2) return res.json({ suggestions: [] });
  const re = new RegExp(escapeRe(q), 'i');
  const products = await Product.find({ $or: [{ title: re }, { brand: re }, { category: re }] })
    .select('title slug category price color')
    .sort({ sold: -1 })
    .limit(6);
  res.json({ suggestions: products });
});

async function findByIdOrSlug(key) {
  return mongoose.isValidObjectId(key) ? Product.findById(key) : Product.findOne({ slug: key });
}

exports.getProduct = asyncHandler(async (req, res) => {
  const product = await findByIdOrSlug(req.params.key);
  if (!product) throw new ApiError(404, 'Product not found');
  const related = await Product.find({ _id: { $ne: product._id }, category: product.category })
    .select('-reviews')
    .sort({ sold: -1 })
    .limit(6);
  res.json({ product, related });
});

exports.createProduct = asyncHandler(async (req, res) => {
  const { _id, slug, reviews, rating, numReviews, sold, ...data } = req.body;
  const product = await Product.create(data);
  res.status(201).json({ product });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.key);
  if (!product) throw new ApiError(404, 'Product not found');
  const { _id, slug, reviews, rating, numReviews, sold, ...data } = req.body;
  product.set(data);
  await product.save();
  res.json({ product });
});

exports.deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.key);
  if (!product) throw new ApiError(404, 'Product not found');
  res.json({ message: 'Product deleted' });
});

exports.addReview = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.key);
  if (!product) throw new ApiError(404, 'Product not found');
  const rating = Number(req.body.rating);
  if (!(rating >= 1 && rating <= 5)) throw new ApiError(400, 'Rating must be between 1 and 5');
  if (product.reviews.some((r) => String(r.user) === String(req.user._id)))
    throw new ApiError(409, 'You have already reviewed this product');
  const verified = !!(await Order.exists({ user: req.user._id, 'items.product': product._id, 'payment.status': 'paid' }));
  product.reviews.unshift({
    user: req.user._id,
    name: req.user.name,
    rating,
    title: typeof req.body.title === 'string' ? req.body.title : undefined,
    comment: typeof req.body.comment === 'string' ? req.body.comment : undefined,
    verifiedPurchase: verified,
  });
  product.recalcRating();
  await product.save();
  res.status(201).json({ product });
});

exports.deleteReview = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.key);
  if (!product) throw new ApiError(404, 'Product not found');
  const review = product.reviews.id(req.params.reviewId);
  if (!review) throw new ApiError(404, 'Review not found');
  if (String(review.user) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'Not allowed');
  review.deleteOne();
  product.recalcRating();
  await product.save();
  res.json({ product });
});

exports.getWishlist = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate({ path: 'wishlist', select: '-reviews' });
  res.json({ wishlist: user.wishlist });
});

exports.toggleWishlist = asyncHandler(async (req, res) => {
  const id = req.params.id;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'Invalid product id');
  if (!(await Product.exists({ _id: id }))) throw new ApiError(404, 'Product not found');
  const has = req.user.wishlist.some((p) => String(p) === id);
  if (has) req.user.wishlist.pull(id);
  else req.user.wishlist.push(id);
  await req.user.save();
  res.json({ wishlisted: !has, ids: req.user.wishlist });
});
