// Digital SACCO API — Loan eligibility and application routes (Phase 6)
const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { isPositiveInt, validate } = require('../middleware/validation');
const { calculateIndicativeMaximumLoan, getIndicativeEligibility, createLoanApplication, approveLoanApplication, rejectLoanApplication, disburseLoan, recordLoanRepayment } = require('../services/loans.service');
const { pool } = require('../db');

// Indicative loan calculator
// Query params: amount, tenureMonths, shareCapitalKes, eligibleSecurityKes, monthlyIncomeKes, monthlyObligationsKes, institutionalLiquidityKes
router.get('/calculator', (req, res) => {
  const errors = {};
  if (!isPositiveInt(Number(req.query.amount))) errors.amount = 'Valid amount is required';
  if (!isPositiveInt(Number(req.query.tenureMonths))) errors.tenureMonths = 'Valid tenure is required';
  const err = validate(res, errors);
  if (err) return err;

  const result = calculateIndicativeMaximumLoan({
    shareCapitalKes: Number(req.query.shareCapitalKes) || 0,
    eligibleSecurityKes: Number(req.query.eligibleSecurityKes) || 0,
    monthlyIncomeKes: Number(req.query.monthlyIncomeKes) || 0,
    monthlyObligationsKes: Number(req.query.monthlyObligationsKes) || 0,
    institutionalLiquidityKes: Number(req.query.institutionalLiquidityKes) || 0,
    tenureMonths: Number(req.query.tenureMonths),
  });

  return res.json({
    requestedAmountKes: Number(req.query.amount),
    tenureMonths: Number(req.query.tenureMonths),
    ...result,
    disclaimer: 'Indicative estimate only — final eligibility requires full assessment.',
  });
});

// Indicative eligibility for current member
router.get('/eligibility', requireAuth, async (req, res, next) => {
  try {
    const result = await getIndicativeEligibility(pool, req.user.id);
    if (!result.found) {
      return res.status(404).json({ error: { code: 'MEMBER_NOT_FOUND', message: 'Member record not found' } });
    }
    return res.json({ member: { id: result.member.id, status: result.member.status, kycStatus: result.member.kyc_status }, ...result.assessment });
  } catch (err) {
    return next(err);
  }
});

// Submit loan application
router.post('/applications', requireAuth, async (req, res, next) => {
  try {
    const errors = {};
    if (!isPositiveInt(Number(req.body.amount))) errors.amount = 'Valid amount is required';
    if (!req.body.purpose) errors.purpose = 'Purpose is required';
    const err = validate(res, errors);
    if (err) return err;
    const application = await createLoanApplication({
      memberId: req.user.id,
      productId: req.body.productId || null,
      requestedAmountCents: Number(req.body.amount) * 100, // KES -> cents
      purpose: req.body.purpose,
    });
    return res.status(201).json({ status: 'submitted', application });
  } catch (err) {
    return next(err);
  }
});

// Admin: list loan applications
router.get('/applications', requireAuth, requireRole('admin', 'credit_officer'), async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, member_id, product_id, requested_amount_cents, purpose, status, assessment, decision_reason, created_at, updated_at
       FROM loan_applications ORDER BY created_at DESC`
    );
    return res.json({ applications: result.rows });
  } catch (err) {
    return next(err);
  }
});

// Admin: list loans
router.get('/', requireAuth, requireRole('admin', 'credit_officer'), async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, application_id, disbursed_amount_cents, outstanding_balance_cents, status, disbursed_at
       FROM loans ORDER BY created_at DESC`
    );
    return res.json({ loans: result.rows });
  } catch (err) {
    return next(err);
  }
});

// Admin: approve loan application
router.post('/applications/:id/approve', requireAuth, requireRole('admin', 'credit_officer'), async (req, res, next) => {
  try {
    const application = await approveLoanApplication({
      applicationId: Number(req.params.id),
      approvedAmountCents: req.body.approvedAmountCents ? Number(req.body.approvedAmountCents) * 100 : null, // KES -> cents
      decisionReason: req.body.decisionReason,
    });
    return res.json({ status: application.status, application });
  } catch (err) {
    return next(err);
  }
});

// Admin: reject loan application
router.post('/applications/:id/reject', requireAuth, requireRole('admin', 'credit_officer'), async (req, res, next) => {
  try {
    const application = await rejectLoanApplication({
      applicationId: Number(req.params.id),
      decisionReason: req.body.decisionReason,
    });
    return res.json({ status: application.status, application });
  } catch (err) {
    return next(err);
  }
});

// Admin: record loan disbursement
router.post('/applications/:id/disbursed', requireAuth, requireRole('admin', 'credit_officer'), async (req, res, next) => {
  try {
    const { loan } = await disburseLoan({
      applicationId: Number(req.params.id),
      disbursedAmountCents: req.body.disbursedAmountCents ? Number(req.body.disbursedAmountCents) * 100 : null, // KES -> cents
    });
    return res.json({ status: 'disbursed', loan });
  } catch (err) {
    return next(err);
  }
});

// Member / admin: record loan repayment
router.post('/:id/repayments', requireAuth, async (req, res, next) => {
  try {
    const { repayment, loan, entry } = await recordLoanRepayment({
      loanId: Number(req.params.id),
      memberId: req.user.id,
      period: Number(req.body.period || 1),
      repaidAmountCents: Number(req.body.amount) * 100, // KES -> cents
    });
    return res.status(201).json({ status: repayment.status, repayment, loan, entry: entry ? entry.business_reference : null });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
