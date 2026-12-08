// Digital SACCO API — M-Pesa payment routes (Phase 4)
// Production STK Push via Daraja: CustomerPayBill to configured payer phone.
const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { isPositiveInt, validate } = require('../middleware/validation');
const config = require('../config');
const { handleMpesaCallback, createPaymentIntent } = require('../services/payments.service');

function darajaTimestamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

// Initiate M-Pesa STK Push
router.post('/mpesa/stk-push', requireAuth, async (req, res, next) => {
  try {
    const errors = {};
    if (!req.body.phone) errors.phone = 'Phone number is required';
    if (!isPositiveInt(Number(req.body.amount))) errors.amount = 'Valid amount is required';
    const err = validate(res, errors);
    if (err) return err;

    const shortcode = config.mpesa.shortcode;
    const password = shortcode + config.mpesa.passkey;
    const phone = req.body.phone;
    const amountCents = Number(req.body.amount);
    const paymentRef = `MP-${Date.now()}-${req.user ? req.user.id : 'anon'}`;

    // Create payment intent before pushing (status: initiated)
    const paymentIntent = await createPaymentIntent({
      memberId: req.user ? req.user.id : null,
      phone,
      amountCents,
      type: 'share_purchase',
      reference: paymentRef,
    });

    const response = await fetch(`${config.mpesa.baseUrl}/v1/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: darajaTimestamp(),
        TransactionType: config.mpesa.transactionType,
        Amount: Number(req.body.amount),
        PartyB: shortcode,
        PhoneNumber: phone,
        AccountReference: `SACCO-${req.user ? req.user.id : 'anon'}-${Date.now()}`,
        TransactionDesc: 'Tulivu SACCO share purchase',
      }),
    });
    const data = await response.json();

    return res.status(201).json({
      status: 'initiated',
      provider: 'daraja',
      shortcode,
      phone,
      amount: Number(req.body.amount),
      paymentRef,
      checkoutRequestId: data.CheckoutRequestID || null,
      merchantRequestId: data.MerchantRequestID || null,
      responseCode: data.ResponseCode || null,
      responseDescription: data.ResponseDescription || null,
      customerMessage: data.CustomerMessage || null,
      paymentIntentId: paymentIntent.id,
    });
  } catch (err) {
    return next(err);
  }
});

// M-Pesa async callback (validated → idempotent → ledger → share posting)
router.post('/mpesa/callback', async (req, res, next) => {
  try {
    const result = await handleMpesaCallback({ payload: req.body });
    return res.json({ resultCode: req.body?.ResultCode ?? req.body?.resultCode ?? 0, status: result.status, processed: result.processed });
  } catch (err) {
    return next(err);
  }
});

// Payment status lookup
router.get('/:ref/status', requireAuth, (req, res) => {
  // Payment status lookup to be wired to database
  return res.json({ reference: req.params.ref, status: 'pending' });
});

module.exports = router;
