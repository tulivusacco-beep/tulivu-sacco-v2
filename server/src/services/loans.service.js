// Tulivu SACCO API — Loan domain service (Phase 6)
// Calculates indicative maximum loan as the lowest of independently calculated
// share-based, security, affordability and institutional limits.
// Full workflow: application -> review -> approval -> disbursement -> repayment.

const { pool } = require('../db');
const { postLoanDisbursement, postLoanRepayment } = require('./accounting.service');
function calculateIndicativeMaximumLoan({
  shareCapitalKes,
  eligibleSecurityKes = 0,
  monthlyIncomeKes,
  monthlyObligationsKes,
  institutionalLiquidityKes,
  tenureMonths = 12,
  ltvShareBased = 1.5,
  ltvSecurity = 0.8,
}) {
  const shareBasedLimit = shareCapitalKes > 0 ? shareCapitalKes * ltvShareBased : 0;
  const securityLimit = eligibleSecurityKes > 0 ? eligibleSecurityKes * ltvSecurity : Number.POSITIVE_INFINITY;
  const disposableIncome = Math.max(0, (monthlyIncomeKes || 0) - (monthlyObligationsKes || 0));
  const affordabilityLimit = disposableIncome * 0.33 * tenureMonths;
  const institutionalLimit = institutionalLiquidityKes > 0 ? institutionalLiquidityKes : Number.POSITIVE_INFINITY;

  const limits = [shareBasedLimit, securityLimit, affordabilityLimit, institutionalLimit].filter(
    (v) => Number.isFinite(v)
  );
  const indicativeMaximumKes = limits.length > 0 ? Math.min(...limits) : 0;

  return {
    indicativeMaximumKes: Math.round(indicativeMaximumKes),
    breakdown: {
      shareBasedLimitKes: Math.round(shareBasedLimit),
      securityLimitKes: Math.round(securityLimit),
      affordabilityLimitKes: Math.round(affordabilityLimit),
      institutionalLimitKes: institutionalLiquidityKes > 0 ? Math.round(institutionalLimit) : null,
    },
  };
}

async function getIndicativeEligibility(poolRef, memberId) {
  const memberRes = await poolRef.query(
    'SELECT id, status, kyc_status FROM members WHERE id = $1',
    [memberId]
  );
  const member = memberRes.rows[0];
  if (!member) return { found: false };

  const shareRes = await poolRef.query(
    `SELECT share_price_cents, total_shares, share_capital_value FROM share_accounts WHERE member_id = $1 ORDER BY updated_at DESC LIMIT 1`,
    [memberId]
  );
  const shareAccount = shareRes.rows[0];

  // Liquidity placeholder — institutional liquidity to be sourced from cooperative treasury records
  const institutionalLiquidityKes = Number(process.env.INSTITUTIONAL_LIQUIDITY_KES || 0);

  const assessment = calculateIndicativeMaximumLoan({
    shareCapitalKes: Number(shareAccount?.share_capital_value || 0),
    monthlyIncomeKes: Number(process.env.MEMBER_INCOME_KES || 0),
    monthlyObligationsKes: Number(process.env.MEMBER_OBLIGATIONS_KES || 0),
    institutionalLiquidityKes,
    tenureMonths: 12,
  });

  return { found: true, member, shareAccount, assessment };
}

function serviceError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

// Create a new loan application in 'submitted' status
async function createLoanApplication({ memberId, productId, requestedAmountCents, purpose, db = pool }) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const app = await client.query(
      `INSERT INTO loan_applications (member_id, product_id, requested_amount_cents, purpose, status)
       VALUES ($1, $2, $3, $4, 'submitted')
       RETURNING id, member_id, product_id, requested_amount_cents, purpose, status, created_at`,
      [memberId, productId || null, requestedAmountCents, purpose || null]
    );
    await client.query('COMMIT');
    return app.rows[0];
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// Approve a loan application (credit officer / admin decision)
async function approveLoanApplication({ applicationId, approvedAmountCents = null, decisionReason = null, db = pool }) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const appRes = await client.query('SELECT * FROM loan_applications WHERE id = $1 FOR UPDATE', [applicationId]);
    const app = appRes.rows[0];
    if (!app) throw serviceError(404, 'Loan application not found');
    if (app.status !== 'submitted' && app.status !== 'under_review') {
      throw serviceError(409, 'Loan application is not pending review');
    }
    const approvedCents = approvedAmountCents || app.requested_amount_cents;
    const updated = await client.query(
      `UPDATE loan_applications
       SET status = 'approved',
           assessment = COALESCE(assessment, '{}'::jsonb) || jsonb_build_object('approved_amount_cents', $1, 'indicative_maximum_cents', $2),
           decision_reason = $3,
           updated_at = now()
       WHERE id = $4
       RETURNING id, member_id, product_id, requested_amount_cents, purpose, status, assessment, decision_reason, created_at, updated_at`,
      [approvedCents, Number(process.env.INSTITUTIONAL_LIQUIDITY_KES || 0), decisionReason, applicationId]
    );
    await client.query('COMMIT');
    return updated.rows[0];
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// Reject a loan application with an optional decision reason
async function rejectLoanApplication({ applicationId, decisionReason = null, db = pool }) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(
      `UPDATE loan_applications
       SET status = 'rejected',
           decision_reason = $1,
           updated_at = now()
       WHERE id = $2
       RETURNING id, member_id, product_id, requested_amount_cents, purpose, status, assessment, decision_reason, created_at, updated_at`,
      [decisionReason, applicationId]
    );
    await client.query('COMMIT');
    return updated.rows[0];
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// Disburse an approved loan: create loan record, post disbursement double-entry, update status
async function disburseLoan({ applicationId, disbursedAmountCents, db = pool }) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const appRes = await client.query('SELECT * FROM loan_applications WHERE id = $1 FOR UPDATE', [applicationId]);
    const app = appRes.rows[0];
    if (!app) throw serviceError(404, 'Loan application not found');
    if (app.status !== 'approved') {
      throw serviceError(409, 'Only approved loan applications can be disbursed');
    }
    const amountCents = disbursedAmountCents || app.requested_amount_cents;
    const loanRes = await client.query(
      `INSERT INTO loans (application_id, disbursed_amount_cents, outstanding_balance_cents, status, disbursed_at)
       VALUES ($1, $2, $2, 'disbursed', now())
       RETURNING id, application_id, disbursed_amount_cents, outstanding_balance_cents, status, disbursed_at`,
      [app.id, amountCents]
    );
    const loan = loanRes.rows[0];
    const disb = await postLoanDisbursement(
      { loanId: loan.id, applicationId: app.id, memberId: app.member_id, disbursedAmountCents: loan.disbursed_amount_cents },
      client
    );
    await client.query(
      `UPDATE loan_applications SET status = 'disbursed', updated_at = now() WHERE id = $1`,
      [app.id]
    );
    // Record disbursement as a payment transaction for traceability
    await client.query(
      `INSERT INTO payment_transactions (member_id, phone, amount_cents, currency, provider, reference, provider_ref, status, type)
       VALUES ($1, $2, $3, 'KES', 'daraja', $4, $4, 'confirmed', 'loan_disbursement')`,
      [app.member_id, process.env.MPESA_PHONE || '0758075850', loan.disbursed_amount_cents, `LN-DISB-${loan.id}`]
    );
    await client.query('COMMIT');
    return { loan, disbursement: disb };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// Record a loan repayment (period payment)
async function recordLoanRepayment({ loanId, memberId, period, repaidAmountCents, status = 'paid', db = pool }) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const loanRes = await client.query('SELECT * FROM loans WHERE id = $1 FOR UPDATE', [loanId]);
    const loan = loanRes.rows[0];
    if (!loan) throw serviceError(404, 'Loan not found');
    const disbursedAt = loan.disbursed_at ? new Date(loan.disbursed_at) : new Date();
    const dueDate = new Date(disbursedAt.getTime() + (Number(period) || 1) * 30 * 24 * 60 * 60 * 1000);
    const repayment = await client.query(
      `INSERT INTO loan_repayments (loan_id, period, amount_cents, due_date, paid_at, status)
       VALUES ($1, $2, $3, $4, now(), $5)
       RETURNING id, loan_id, period, amount_cents, due_date, paid_at, status`,
      [loanId, Number(period), repaidAmountCents, dueDate, status]
    );
    const updatedLoan = await client.query(
      `UPDATE loans
       SET outstanding_balance_cents = GREATEST(0, outstanding_balance_cents - $1),
           status = CASE WHEN outstanding_balance_cents - $1 <= 0 THEN 'completed' ELSE 'repaying' END,
           updated_at = now()
       WHERE id = $2
       RETURNING id, outstanding_balance_cents, status`,
      [repaidAmountCents, loanId]
    );
    const entry = await postLoanRepayment({ loanId, memberId, period, repaidAmountCents }, client);
    await client.query('COMMIT');
    return { repayment: repayment.rows[0], loan: updatedLoan.rows[0], entry };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = {
  calculateIndicativeMaximumLoan,
  getIndicativeEligibility,
  createLoanApplication,
  approveLoanApplication,
  rejectLoanApplication,
  disburseLoan,
  recordLoanRepayment,
};
