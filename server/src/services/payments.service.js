// Digital SACCO API — Payment service (Phase 4/8)
// M-Pesa callback orchestration: validation → idempotency → confirmation → ledger → share posting.
// Payment intents are created at STK Push initiation; the callback resolves by CheckoutRequestID
// (idempotency) and MpesaTransactionRef (payment reference), then only on ResultCode 0 posts ledger + shares.

const { pool } = require('../db');
const { postDoubleEntry } = require('./accounting.service');
const { confirmSharePurchase } = require('./shares.service');

async function createPaymentIntent({ memberId, phone, amountCents, type, reference, db = pool }) {
  const result = await db.query(
    `INSERT INTO payment_transactions (member_id, phone, amount_cents, currency, provider, reference, provider_ref, status, type)
     VALUES ($1, $2, $3, 'KES', 'daraja', $4, $5, 'initiated', $6)
     RETURNING id, member_id, phone, amount_cents, currency, provider, reference, provider_ref, status, type, created_at, updated_at`,
    [memberId || null, phone, amountCents, reference, null, type]
  );
  return result.rows[0];
}

async function handleMpesaCallback({ payload, callbackMeta }, db = pool) {
  const stkCallback = payload?.Body?.stkCallback || payload;
  const resultCode = stkCallback?.ResultCode;
  const key = stkCallback?.CheckoutRequestID || payload?.CheckoutRequestID || null;
  const paymentRef = (stkCallback?.CallbackMetadata?.Item?.MpesaTransactionRef?.[0]?.Value) || key;

  const existing = key
    ? await db.query('SELECT id, status FROM payment_transactions WHERE reference = $1 OR provider_ref = $1', [key])
    : null;

  if (existing && existing.rows[0] && existing.rows[0].status === 'confirmed') {
    // Already processed — idempotent success
    return { idempotent: true, payment: existing.rows[0] };
  }

  if (Number(resultCode) !== 0) {
    // Mark failed (terminal for this attempt) with result code
    const failedRef = paymentRef;
    if (failedRef) {
      await db.query('UPDATE payment_transactions SET status = $1, callback_payload = $2, updated_at = now() WHERE reference = $3 OR provider_ref = $3', [
        'failed',
        JSON.stringify(payload),
        failedRef,
      ]);
    }
    return { processed: true, status: 'failed', resultCode };
  }

  // Payment confirmed — post ledger entry and, for share purchases, credit shares
  if (paymentRef) {
    const payment = await db.query('SELECT id, member_id, amount_cents, type, status FROM payment_transactions WHERE reference = $1 OR provider_ref = $1', [paymentRef]);
    const paymentRow = payment.rows[0];
    if (paymentRow) {
      await db.query('UPDATE payment_transactions SET status = $1, callback_payload = $2, updated_at = now() WHERE reference = $3 OR provider_ref = $3', [
        'confirmed',
        JSON.stringify(payload),
        paymentRef,
      ]);

      await postDoubleEntry({
        businessReference: `PAY-${paymentRef}`,
        entryType: 'payment_received',
        debitAccount: '1002_cash',
        creditAccount: '2003_share_capital',
        amountCents: Number(paymentRow.amount_cents),
        entityId: paymentRow.id,
        entityType: 'payment',
        metadata: { paymentRef, memberId: paymentRow.member_id, amountCents: paymentRow.amount_cents, type: paymentRow.type },
      }, db);

      if (paymentRow.type === 'share_purchase') {
        const shares = Math.floor(Number(paymentRow.amount_cents) / 50); // KSh 0.50 per share
        await confirmSharePurchase({
          memberId: paymentRow.member_id,
          shares,
          amountCents: Number(paymentRow.amount_cents),
          paymentReference: paymentRef,
        }, db);
      }
    }
  }

  return { processed: true, status: 'confirmed', resultCode: 0 };
}

module.exports = { handleMpesaCallback, createPaymentIntent };
