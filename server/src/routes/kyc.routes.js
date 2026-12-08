// Tulivu SACCO API — KYC routes (Phase 3 scaffold)
const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validation');

// Member submits / checks own KYC status
router.post('/verification', requireAuth, (req, res) => {
  const errors = {};
  if (!req.body.documentType) errors.documentType = 'Document type is required';
  const err = validate(res, errors);
  if (err) return err;
  // KYC record creation to be wired to database
  return res.status(201).json({ status: 'pending' });
});

// Admin reviews KYC
router.post('/admin/:id/verify', requireAuth, requireRole('admin', 'compliance_officer'), (req, res) => {
  const errors = {};
  if (!req.body.notes) errors.notes = 'Review notes are required';
  const err = validate(res, errors);
  if (err) return err;
  // KYC approval to be wired to database
  return res.json({ status: 'verified' });
});

router.post('/admin/:id/reject', requireAuth, requireRole('admin', 'compliance_officer'), (req, res) => {
  const errors = {};
  if (!req.body.notes) errors.notes = 'Rejection reason is required';
  const err = validate(res, errors);
  if (err) return err;
  // KYC rejection to be wired to database
  return res.json({ status: 'rejected' });
});

module.exports = router;
