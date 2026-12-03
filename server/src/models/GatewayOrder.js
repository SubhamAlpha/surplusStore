// This collection represents the *payment gateway's own database* (PayLedger side).
// In a real integration (Razorpay/Stripe) this lives on their servers, not yours.
const mongoose = require('mongoose');

const gatewayOrderSchema = new mongoose.Schema(
  {
    orderId: { type: String, unique: true, index: true }, // e.g. order_Pl9x...
    amount: { type: Number, required: true }, // paise
    currency: { type: String, default: 'INR' },
    receipt: String,
    status: { type: String, enum: ['created', 'attempted', 'paid'], default: 'created' },
    attempts: [
      {
        paymentId: String,
        method: String,
        status: { type: String, enum: ['captured', 'failed'] },
        errorCode: String,
        errorDescription: String,
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('GatewayOrder', gatewayOrderSchema);
