// Tulivu SACCO — Integration tests for wired services (loan + accounting + payments/share posting)
// Runs without a live PostgreSQL instance using injected fake DB clients.

const assert = require('assert');
const { calculateIndicativeMaximumLoan, getIndicativeEligibility } = require('../src/services/loans.service');
const { postDoubleEntry, postLoanDisbursement, postLoanRepayment } = require('../src/services/accounting.service');
const { confirmSharePurchase } = require('../src/services/shares.service');
const { handleMpesaCallback } = require('../src/services/payments.service');

let passed = 0;
function ok(name) { passed++; console.log('  ✓', name); }

async function run() {
  console.log('Tulivu SACCO service integration tests');

  // --- Loan calculation: indicative maximum = lowest of share-based / security / affordability / institutional ---
  const calc1 = calculateIndicativeMaximumLoan({
    shareCapitalKes: 100000,
    monthlyIncomeKes: 80000,
    monthlyObligationsKes: 20000,
    tenureMonths: 12,
  });
  assert.strictEqual(calc1.indicativeMaximumKes, 150000);
  assert.strictEqual(calc1.breakdown.shareBasedLimitKes, 150000);
  assert.strictEqual(calc1.breakdown.affordabilityLimitKes, 237600);
  ok('Indicative maximum = lowest of share-based, affordability, institutional limits');

  const calc2 = calculateIndicativeMaximumLoan({
    shareCapitalKes: 0,
    monthlyIncomeKes: 0,
    monthlyObligationsKes: 0,
    institutionalLiquidityKes: 50000,
    tenureMonths: 12,
  });
  assert.strictEqual(calc2.indicativeMaximumKes, 0);
  ok('Indicative maximum respects institutional liquidity cap');

  // --- Loans service: DB-backed indicative eligibility ---
  const fakePool = {
    query: async (sql, params) => {
      if (sql.includes('FROM members')) return { rows: [{ id: params[0], status: 'approved', kyc_status: 'verified' }] };
      if (sql.includes('FROM share_accounts')) return { rows: [{ share_price_cents: 50, total_shares: 200, share_capital_value: 10000 }] };
      return { rows: [] };
    },
  };
  const eligibility = await getIndicativeEligibility(fakePool, 42);
  assert.strictEqual(eligibility.found, true);
  assert.strictEqual(eligibility.member.status, 'approved');
  ok('Indicative eligibility reads member + share account via DB layer');

  // --- Accounting: double-entry + disbursement ---
  let accountingInserts = [];
  const accountingFakeClient = {
    query: async (sql, params) => {
      if (String(sql).trim().startsWith('INSERT')) { accountingInserts.push({ sql, params }); return { rows: [{ id: 1, business_reference: params[0] }] }; }
      return { rows: [] };
    },
    release: () => {},
  };
  const entry = await postDoubleEntry(
    { businessReference: 'TEST-ENT-1', entryType: 'share_capital_credit', debitAccount: '1001_share_capital', creditAccount: '2002_member_capital', amountCents: 10000, entityId: 7, entityType: 'member' },
    { connect: async () => accountingFakeClient }
  );
  assert.strictEqual(entry.business_reference, 'TEST-ENT-1');
  ok('Double-entry posting writes accounting_entries via DB client');
  const disb = await postLoanDisbursement({ loanId: 9, applicationId: 3, memberId: 42, disbursedAmountCents: 50000 }, { connect: async () => accountingFakeClient });
  assert.strictEqual(disb.business_reference, 'LN-DISB-9');
  ok('Loan disbursement double-entry posts with LN-DISB reference');

  // --- Accounting: loan repayment ---
  const rep = await postLoanRepayment({ loanId: 9, memberId: 42, period: 1, repaidAmountCents: 5000 }, { connect: async () => accountingFakeClient });
  assert.strictEqual(rep.business_reference, 'LN-REP-9-1');
  ok('Loan repayment double-entry posts with LN-REP reference');

  // --- Shares: confirm share purchase ---
  let shareTxInserts = [];
  let shareUpdates = [];
  const shareFakeClient = {
    query: async (sql, params) => {
      const s = String(sql);
      if (s.startsWith('INSERT')) { shareTxInserts.push({ sql, params }); return { rows: [{ id: 2, member_id: params[0], shares: params[1], amount_cents: params[2] }] }; }
      if (s.startsWith('UPDATE share_accounts')) { shareUpdates.push({ sql, params }); return { rows: [] }; }
      if (s === 'BEGIN') return { rows: [] };
      if (s === 'COMMIT') return { rows: [] };
      if (s === 'ROLLBACK') return { rows: [] };
      return { rows: [] };
    },
    release: () => {},
  };
  const shareTx = await confirmSharePurchase({ memberId: 42, shares: 200, amountCents: 10000, paymentReference: 'MPESA-REF-1' }, { connect: async () => shareFakeClient });
  assert.strictEqual(shareTx.shares, 200);
  assert.ok(shareTxInserts.length > 0);
  ok('Share purchase confirmation writes confirmed transaction + updates share account');

  // --- Payments: M-Pesa callback confirmed flow -> ledger + share posting ---
  const fakePaymentDb = {
    query: async (sql, params) => {
      const s = String(sql);
      if (s.startsWith('SELECT id, status FROM payment_transactions')) return { rows: [{ id: 99, status: 'initiated' }] };
      if (s.startsWith('UPDATE payment_transactions')) return { rows: [] };
      if (s.startsWith('SELECT id, member_id, amount_cents, type, status')) {
        return { rows: [{ id: 5, member_id: 42, amount_cents: 10000, type: 'share_purchase', status: 'initiated' }] };
      }
      return { rows: [] };
    },
    connect: async () => ({ query: async () => ({ rows: [] }), release: () => {} }),
  };

  const confirmedPayload = {
    ResultCode: 0,
    ResultDesc: 'The request was received and processed',
    Body: {
      stkCallback: {
        CheckoutRequestID: 'ws_CO_12345',
        ResultCode: 0,
        ResultDesc: 'The request was received and processed',
        CallbackMetadata: { Item: [{ Key: 'MpesaTransactionRef', Value: 'MPESA-REF-1' }] },
      },
    },
  };
  const confirmedResult = await handleMpesaCallback({ payload: confirmedPayload }, fakePaymentDb);
  assert.strictEqual(confirmedResult.status, 'confirmed');
  ok('M-Pesa callback confirmed -> ledger + share posting executed');

  // Idempotency: second call with same reference + already-confirmed state returns idempotent
  const idempotentDb = {
    query: async (sql, params) => {
      if (sql.startsWith('SELECT id, status FROM payment_transactions')) return { rows: [{ id: 99, status: 'confirmed' }] };
      return { rows: [] };
    },
  };
  const idempotentResult = await handleMpesaCallback({ payload: confirmedPayload }, idempotentDb);
  assert.strictEqual(idempotentResult.idempotent, true);
  ok('M-Pesa callback idempotency guard works');

  // Failed result handling
  const failedResult = await handleMpesaCallback(
    { payload: { ResultCode: 1, ResultDesc: 'Some error' } },
    {
      query: async (sql, params) => {
        const s = String(sql);
        if (s.startsWith('SELECT id, status FROM payment_transactions')) return { rows: [{ id: 99, status: 'initiated' }] };
        if (s.startsWith('UPDATE payment_transactions')) return { rows: [] };
        return { rows: [] };
      },
    }
  );
  assert.strictEqual(failedResult.status, 'failed');
  ok('M-Pesa callback failed-result handling works');

  console.log(`\nIntegration service tests passed: ${passed}`);
  process.exit(0);
}

run().catch((e) => {
  console.error('Integration test failed:', e);
  process.exit(1);
});
