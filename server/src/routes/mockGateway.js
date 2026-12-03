// Simulates PayLedger's public checkout endpoint (browser -> gateway).
const router = require('express').Router();
const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const gateway = require('../services/payLedger');

router.post(
  '/v1/checkout/pay',
  asyncHandler(async (req, res) => {
    const { key_id: keyId, order_id: orderId, method, details } = req.body || {};
    if (keyId !== env.payledger.keyId) {
      return res.status(401).json({ error: { code: 'AUTH_ERROR', description: 'Invalid key_id' } });
    }
    // small artificial delay so the UI "Processing…" state is visible
    await new Promise((r) => setTimeout(r, 900));
    const out = await gateway.processPayment({ orderId, method, details });
    res.status(out.status).json(out.body);
  })
);

module.exports = router;
