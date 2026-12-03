const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        title: String,
        slug: String,
        category: String,
        colorHex: String,
        image: String,
        size: String,
        qty: Number,
        price: Number, // unit price snapshot at time of order
      },
    ],
    shippingAddress: {
      fullName: String, phone: String, line1: String, line2: String, city: String, state: String, pincode: String,
    },
    fromCart: { type: Boolean, default: true },
    coupon: String,
    itemsPrice: Number,
    discountPrice: { type: Number, default: 0 },
    shippingPrice: Number,
    taxPrice: Number,
    totalPrice: Number,
    payment: {
      gateway: { type: String, default: 'PayLedger' },
      gatewayOrderId: String,
      paymentId: String,
      signature: String,
      method: String,
      status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
      failureReason: String,
      paidAt: Date,
    },
    status: {
      type: String,
      enum: ['pending_payment', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'pending_payment',
    },
    deliveredAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
