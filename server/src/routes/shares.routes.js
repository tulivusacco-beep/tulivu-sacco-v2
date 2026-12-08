// Tulivu SACCO API — Share management routes (Phase 4 scaffold)
const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { isPositiveInt, validate } = require('../middleware/validation');

// Get current member share account
router.get('/me', requireAuth, (req, res) => {
  // Share account lookup to be wired to database
  return res.json({ shareAccount: { memberId: req.user.id, totalShares: 0, shareCapitalValue: 0, status: 'pending' } });
});

// Initiate share subscription (creates share transaction + payment intent)
router.post('/subscribe', requireAuth, (req, res) => {
  const errors = {};
  const amountKes = Number(req.body.amountKes);
  if (!Number.isFinite(amountKes) || amountKes < 100) errors.amountKes = 'Minimum share contribution is KSh 100';
  const err = validate(res, errors);
  if (err) return err;
  const shares = Math.floor(amountKes / 50); // KSh 0.50 per share
  if (!isPositiveInt(shares)) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Minimum initial subscription is 200 shares (KSh 100)' } });
  }
  // Share transaction + M-Pesa STK Push initiation to be wired to database/payment provider
  return res.status(201).json({ status: 'pending', shares, amountKes });
});

// Share transaction history
router.get('/me/transactions', requireAuth, (req, res) => {
  // Share transaction list to be wired to database
  return res.json({ transactions: [] });
});

// Share statements
router.get('/me/statements/:type', requireAuth, (req, res) => {
  const type = req.params.type;
  if (!['shares', 'capital'].includes(type)) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid statement type' } });
  }
  // Statement generation to be wired to database
  return res.json({ statementType: type, status: 'generated' });
});

module.exports = router;
