// Digital SACCO API — Support routes (tickets)

const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { createTicket, listTicketsForMember, listAllTickets } = require('../services/support.service');

// Member raises a support ticket
router.post('/tickets', requireAuth, async (req, res, next) => {
  try {
    const errors = {};
    if (!req.body.subject) errors.subject = 'Subject is required';
    if (!req.body.category) errors.category = 'Category is required';
    const { validate } = require('../middleware/validation');
    const err = validate(res, errors);
    if (err) return err;
    const ticket = await createTicket({
      memberId: req.user.id,
      subject: req.body.subject,
      category: req.body.category,
      priority: req.body.priority,
      description: req.body.description,
    });
    return res.status(201).json({ status: 'open', ticket });
  } catch (err) {
    return next(err);
  }
});

// Member lists own tickets
router.get('/tickets/mine', requireAuth, async (req, res, next) => {
  try {
    const tickets = await listTicketsForMember();
    return res.json({ tickets });
  } catch (err) {
    return next(err);
  }
});

// Admin lists all tickets
router.get('/tickets', requireAuth, requireRole('admin', 'compliance_officer'), async (req, res, next) => {
  try {
    const tickets = await listAllTickets();
    return res.json({ tickets });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
