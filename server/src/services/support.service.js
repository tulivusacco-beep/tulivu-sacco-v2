// Digital SACCO API — Support service (tickets)

const { pool } = require('../db');

async function createTicket({ memberId, subject, category, priority, description }) {
  const result = await pool.query(
    `INSERT INTO support_tickets (member_id, subject, category, priority, description, status)
     VALUES ($1, $2, $3, $4, $5, 'open') RETURNING id, member_id, subject, category, priority, status, created_at`,
    [memberId, subject, category || null, priority || 'medium', description || null]
  );
  return result.rows[0];
}

async function listTicketsForMember(db = pool, memberId) {
  const result = await db.query(
    'SELECT id, subject, category, priority, status, description, created_at, updated_at FROM support_tickets WHERE member_id = $1 ORDER BY created_at DESC',
    [memberId]
  );
  return result.rows;
}

async function listAllTickets(db = pool) {
  const result = await db.query('SELECT id, member_id, subject, category, priority, status, created_at, updated_at FROM support_tickets ORDER BY created_at DESC');
  return result.rows;
}

module.exports = { createTicket, listTicketsForMember, listAllTickets };
