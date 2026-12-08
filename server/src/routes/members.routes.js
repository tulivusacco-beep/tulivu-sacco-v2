// Tulivu SACCO API — Member routes (Phase 3 scaffold, auth required)
const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validation');

router.get('/me', requireAuth, (req, res) => {
  // Member profile lookup to be wired to database
  return res.json({ member: { id: req.user.id, status: 'pending', kycStatus: 'pending', membershipNumber: null } });
});

router.get('/me/status', requireAuth, (req, res) => {
  // Member + KYC status lookup to be wired to database
  return res.json({ member: { status: 'pending', kycStatus: 'pending' } });
});

// Admin: approve membership
router.post('/admin/:id/approve', requireAuth, requireRole('admin', 'compliance_officer'), (req, res) => {
  const errors = {};
  if (!req.body.decisionReason) errors.decisionReason = 'Approval reason is required';
  const err = validate(res, errors);
  if (err) return err;
  // Membership approval + activation to be wired to database
  return res.json({ status: 'approved', message: 'Membership approved. Activation pending completion.' });
});

// Admin: reject membership
router.post('/admin/:id/reject', requireAuth, requireRole('admin', 'compliance_officer'), (req, res) => {
  const errors = {};
  if (!req.body.decisionReason) errors.decisionReason = 'Rejection reason is required';
  const err = validate(res, errors);
  if (err) return err;
  // Membership rejection to be wired to database
  return res.json({ status: 'rejected', message: 'Membership rejected.' });
});

// Admin: suspend member account
router.post('/admin/:id/suspend', requireAuth, requireRole('admin', 'compliance_officer'), (req, res) => {
  const errors = {};
  if (!req.body.reason) errors.reason = 'Suspension reason is required';
  const err = validate(res, errors);
  if (err) return err;
  // Account suspension to be wired to database
  return res.json({ status: 'suspended', message: 'Member account suspended.' });
});

module.exports = router;
