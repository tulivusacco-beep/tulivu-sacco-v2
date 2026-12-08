// Digital SACCO API — Share service (Phase 4/8)
// DB-backed share ownership operations.

const { pool } = require('../db');

// Confirm share purchase after verified M-Pesa payment.
// Posts share transaction (confirmed) and updates member share account.
async function confirmSharePurchase({ memberId, shares, amountCents, paymentReference }, db = pool) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const tx = await client.query(
      `INSERT INTO share_transactions (member_id, shares, amount_cents, payment_reference, status)
       VALUES ($1, $2, $3, $4, 'confirmed') RETURNING id, member_id, shares, amount_cents, payment_reference, status`,
      [memberId, shares, amountCents, paymentReference]
    );
    await client.query(
      `UPDATE share_accounts SET total_shares = total_shares + $1, share_capital_value = share_capital_value + $2, updated_at = now()
       WHERE member_id = $3`,
      [shares, amountCents, memberId]
    );
    await client.query('COMMIT');
    return tx.rows[0];
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  }
}

module.exports = { confirmSharePurchase };
