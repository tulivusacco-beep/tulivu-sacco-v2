// Tulivu SACCO API — domain route modules
const express = require('express');
const router = express.Router();

router.use('/auth', require('./auth.routes'));
router.use('/members', require('./members.routes'));
router.use('/kyc', require('./kyc.routes'));
router.use('/shares', require('./shares.routes'));
router.use('/payments', require('./payments.routes'));
router.use('/loans', require('./loans.routes'));
router.use('/admin', require('./admin.routes'));
router.use('/accounting', require('./accounting.routes'));
router.use('/reports', require('./reporting.routes'));
router.use('/marketing', require('./marketing.routes'));
router.use('/support', require('./support.routes'));

module.exports = router;
