// Digital SACCO API — Accounting entries routes (Phase 8)
const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { postDoubleEntry, postLoanDisbursement, postLoanRepayment } = require('../services/accounting.service');

// Post double-entry accounting entry (internal use; integrity enforced at service layer)
router.post('/entries', requireAuth, requireRole('admin', 'finance_officer'), async (req, res, next) => {
  try {
    const errors = {};
    if (!req.body.businessReference) errors.businessReference = 'Business reference is required';
    if (!Number.isFinite(Number(req.body.amount))) errors.amount = 'Valid amount is required';
    if (!req.body.debitAccount || !req.body.creditAccount) errors.accounts = 'Debit and credit accounts are required';
    const { validate } = require('../middleware/validation');
    const err = validate(res, errors);
    if (err) return err;
    const entry = await postDoubleEntry({
      businessReference: req.body.businessReference,
      entryType: req.body.entryType,
      debitAccount: req.body.debitAccount,
      creditAccount: req.body.creditAccount,
      amountCents: Number(req.body.amount),
      entityId: req.body.entityId,
      entityType: req.body.entityType,
      metadata: req.body.metadata,
    });
    return res.status(201).json({ status: 'posted', entry });
  } catch (err) {
    return next(err);
  }
});

// Record loan disbursement double-entry
router.post('/loan-disbursement', requireAuth, requireRole('admin', 'finance_officer'), async (req, res, next) => {
  try {
    const errors = {};
    if (!req.body.loanId) errors.loanId = 'Loan ID is required';
    if (!Number.isFinite(Number(req.body.amountCents))) errors.amountCents = 'Valid amount is required';
    const { validate } = require('../middleware/validation');
    const err = validate(res, errors);
    if (err) return err;
    const entry = await postLoanDisbursement({
      loanId: Number(req.body.loanId),
      applicationId: req.body.applicationId,
      memberId: req.body.memberId,
      disbursedAmountCents: Number(req.body.amountCents),
    });
    return res.status(201).json({ status: 'posted', entry });
  } catch (err) {
    return next(err);
  }
});

// Record loan repayment double-entry
router.post('/loan-repayment', requireAuth, requireRole('admin', 'finance_officer'), async (req, res, next) => {
  try {
    const errors = {};
    if (!req.body.loanId) errors.loanId = 'Loan ID is required';
    if (!Number.isFinite(Number(req.body.amountCents))) errors.amountCents = 'Valid amount is required';
    if (!req.body.period) errors.period = 'Repayment period is required';
    const { validate } = require('../middleware/validation');
    const err = validate(res, errors);
    if (err) return err;
    const entry = await postLoanRepayment({
      loanId: Number(req.body.loanId),
      memberId: req.body.memberId,
      period: Number(req.body.period),
      repaidAmountCents: Number(req.body.amountCents),
    });
    return res.status(201).json({ status: 'posted', entry });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
