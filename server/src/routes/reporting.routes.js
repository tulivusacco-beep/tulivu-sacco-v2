// Digital SACCO API — Financial reporting routes (Phase 8 scaffold)
const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');

// Financial reporting: share capital, deposits, loans
router.get('/reports/financial', requireAuth, requireRole('admin', 'finance_officer'), (req, res) => {
  // Consolidated financial report to be implemented
  return res.json({ report: 'financial', status: 'stub' });
});

router.get('/reports/loan-portfolio', requireAuth, requireRole('admin', 'finance_officer'), (req, res) => {
  // Loan portfolio report (exposure, arrears, repayments) to be implemented
  return res.json({ report: 'loan-portfolio', status: 'stub' });
});

router.get('/reports/payments', requireAuth, requireRole('admin', 'finance_officer'), (req, res) => {
  // Payment reports & reconciliation summary to be implemented
  return res.json({ report: 'payments', status: 'stub' });
});

router.get('/reports/share-capital', requireAuth, requireRole('admin'), (req, res) => {
  // Share capital report to be implemented
  return res.json({ report: 'share-capital', status: 'stub' });
});

module.exports = router;
