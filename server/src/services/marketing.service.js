// Digital SACCO API — Marketing tracking service (Phase: Facebook acquisition)
// Records marketing lead events (PageView, ViewContent, Register, etc.)

const { pool } = require('../db');

async function recordMarketingEvent({ source, fbCampaignId, fbEventId, visitorId, memberId, eventType, payload }) {
  const result = await pool.query(
    `INSERT INTO marketing_leads (source, fb_campaign_id, fb_event_id, visitor_id, member_id, event_type, payload)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     RETURNING id, created_at`,
    [source || null, fbCampaignId || null, fbEventId || null, visitorId || null, memberId || null, eventType || null, JSON.stringify(payload || {})]
  );
  return result.rows[0];
}

async function getMarketingStats(db = pool) {
  const events = await db.query('SELECT event_type, COUNT(*)::int AS count FROM marketing_leads GROUP BY event_type');
  const sources = await db.query('SELECT source, COUNT(*)::int AS count FROM marketing_leads GROUP BY source');
  return { events: events.rows, sources: sources.rows };
}

module.exports = { recordMarketingEvent, getMarketingStats };
