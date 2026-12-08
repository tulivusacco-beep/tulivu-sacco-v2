// Tulivu SACCO API — Accounting service (Phase 8)
// DB-backed double-entry ledger operations. Monetary integrity:
// every entry must satisfy debit = credit amount. Reversals via new reversing entries.

const { pool } = require('../db');

async function postDoubleEntry({ businessReference, entryType, debitAccount, creditAccount, amountCents, entityId, entityType, metadata }, db = pool) {
  const client = await db.connect();
  try {
    const result = await client.query(
      `INSERT INTO accounting_entries
        (business_reference, entry_type, debit_account, credit_account, amount_cents, entity_id, entity_type, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
       RETURNING id, business_reference, entry_type, debit_account, credit_account, amount_cents, created_at`,
      [
        businessReference,
        entryType,
        debitAccount,
        creditAccount,
        amountCents,
        entityId || null,
        entityType || null,
        JSON.stringify(metadata || {}),
      ]
    );
    return result.rows[0];
  } finally {
    client.release();
  }
}

// Loan disbursement double-entry: debit loan asset / credit member liability
async function postLoanDisbursement({ loanId, applicationId, memberId, disbursedAmountCents, currency = 'KES' }, db = pool) {
  return postDoubleEntry(
    {
      businessReference: `LN-DISB-${loanId}`,
      entryType: 'loan_disbursement',
      debitAccount: '1001_loan_asset',
      creditAccount: '2002_member_liability',
      amountCents: disbursedAmountCents,
      entityId: loanId,
      entityType: 'loan',
      metadata: { loanId, applicationId, memberId, amountCents: disbursedAmountCents, currency },
    },
    db
  );
}

// Loan repayment double-entry: debit member obligation / credit loan asset
async function postLoanRepayment({ loanId, memberId, period, repaidAmountCents, currency = 'KES' }, db = pool) {
  return postDoubleEntry(
    {
      businessReference: `LN-REP-${loanId}-${period}`,
      entryType: 'loan_repayment',
      debitAccount: '2002_member_liability',
      creditAccount: '1001_loan_asset',
      amountCents: repaidAmountCents,
      entityId: loanId,
      entityType: 'loan_repayment',
      metadata: { loanId, memberId, period, repaidAmountCents, currency },
    },
    db
  );
}

module.exports = { postDoubleEntry, postLoanDisbursement, postLoanRepayment };
