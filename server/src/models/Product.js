const mongoose = require('mongoose');
const slugify = require('../utils/slugify');

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, maxlength: 100 },
    comment: { type: String, trim: true, maxlength: 1000 },
    verifiedPurchase: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const sizeSchema = new mongoose.Schema(
  { label: { type: String, required: true }, stock: { type: Number, required: true, min: 0, default: 0 } },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, unique: true, index: true },
    description: { type: String, required: true },
    category: { type: String, required: true, enum: ['Shirts', 'T-Shirts', 'Bags', 'Backpacks', 'Accessories'] },
    brand: { type: String, required: true, trim: true },
    condition: {
      type: String,
      enum: ['New with tags', 'Like new', 'Gently used', 'Used'],
      default: 'New with tags',
    },
    price: { type: Number, required: true, min: 1 },
    mrp: { type: Number, required: true, min: 1 },
    color: { name: { type: String, default: 'Blue' }, hex: { type: String, default: '#3b6ea5' } },
    images: [{ type: String }], // optional URLs; UI draws an illustration when empty
    sizes: { type: [sizeSchema], validate: (v) => v.length > 0 },
    highlights: [{ type: String }],
    details: {
      material: String,
      fit: String,
      care: String,
      origin: String,
      measurements: String,
    },
    // denormalised from sizes[] on every save so filtering by size / availability is a simple indexed query
    availableSizes: [{ type: String }],
    inStock: { type: Boolean, default: true, index: true },
    featured: { type: Boolean, default: false },
    reviews: [reviewSchema],
    rating: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
    sold: { type: Number, default: 0 },
  },
  { timestamps: true }
);

productSchema.index({ category: 1, inStock: 1, price: 1 });
productSchema.index({ featured: -1, sold: -1, rating: -1 });
productSchema.index({ title: 'text', brand: 'text', category: 'text', description: 'text' });

productSchema.virtual('discountPercent').get(function () {
  return this.mrp > this.price ? Math.round(((this.mrp - this.price) / this.mrp) * 100) : 0;
});
productSchema.virtual('totalStock').get(function () {
  return (this.sizes || []).reduce((n, s) => n + s.stock, 0);
});
productSchema.set('toJSON', { virtuals: true });
productSchema.set('toObject', { virtuals: true });

productSchema.pre('save', function () {
  this.availableSizes = this.sizes.filter((s) => s.stock > 0).map((s) => s.label);
  this.inStock = this.availableSizes.length > 0;
});

productSchema.pre('validate', function () {
  if (!this.slug || this.isModified('title')) {
    this.slug = `${slugify(this.title)}-${Math.random().toString(36).slice(2, 7)}`;
  }
});

productSchema.methods.recalcRating = function () {
  this.numReviews = this.reviews.length;
  this.rating = this.numReviews
    ? Math.round((this.reviews.reduce((a, r) => a + r.rating, 0) / this.numReviews) * 10) / 10
    : 0;
};

module.exports = mongoose.model('Product', productSchema);
