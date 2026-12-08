// Digital SACCO API — Marketing routes (Phase: Facebook acquisition tracking)
const express = require('express');
const router = express.Router();
const { recordMarketingEvent, getMarketingStats } = require('../services/marketing.service');

// Public event ingestion (frontend FB Pixel / Conversions API → backend)
router.post('/events', async (req, res, next) => {
  try {
    const { source, fbCampaignId, fbEventId, visitorId, memberId, eventType, payload } = req.body || {};
    if (!eventType) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'eventType is required' } });
    }
    const event = await recordMarketingEvent({ source, fbCampaignId, fbEventId, visitorId, memberId, eventType, payload });
    return res.status(201).json({ status: 'recorded', event });
  } catch (err) {
    return next(err);
  }
});

// Admin: marketing stats / leads
router.get('/stats', requireAuthAdmin(), (req, res) => {
  // Marketing stats to be wired with admin RBAC
  return res.json({ stats: { events: [], sources: [] } });
});

function requireAuthAdmin() {
  const { requireAuth, requireRole } = require('../middleware/auth');
  return requireRole('admin', 'compliance_officer');
}

module.exports = router;
