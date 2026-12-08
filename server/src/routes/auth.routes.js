// Digital SACCO API — Authentication routes (Phase 3 scaffold)
const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { isEmail, isPhone, isPassword, validate } = require('../middleware/validation');

router.post('/register', (req, res) => {
  const errors = {};
  if (!req.body.fullName || req.body.fullName.trim().length < 2) errors.fullName = 'Full name is required';
  if (!isPhone(req.body.phone)) errors.phone = 'Valid phone number is required';
  if (!isEmail(req.body.email)) errors.email = 'Valid email is required';
  if (!req.body.nationalId || req.body.nationalId.trim().length < 4) errors.nationalId = 'National ID is required';
  if (!isPassword(req.body.password)) errors.password = 'Password must be at least 8 characters';
  const err = validate(res, errors);
  if (err) return err;

  // DB integration (PostgreSQL) + audit logging to follow in deployment phase
  return res.status(201).json({
    message: 'Membership application received. Identity verification and membership decision are pending.',
    status: 'pending',
  });
});

router.post('/login', (req, res) => {
  const errors = {};
  if (!req.body.identifier) errors.identifier = 'Identifier is required';
  if (!req.body.password) errors.password = 'Password is required';
  const err = validate(res, errors);
  if (err) return err;

  // Credential check + MFA challenge to be wired to database
  return res.json({ status: 'mfa_required', mfaRequired: true });
});

router.post('/mfa/verify', (req, res) => {
  const errors = {};
  if (!req.body.mfaCode) errors.mfaCode = 'MFA code is required';
  const err = validate(res, errors);
  if (err) return err;
  // MFA verification to be wired to database
  return res.json({ status: 'mfa_verified', accessToken: 'stub-access-token', refreshToken: 'stub-refresh-token' });
});

router.post('/refresh', (req, res) => {
  const errors = {};
  if (!req.body.refreshToken) errors.refreshToken = 'Refresh token is required';
  const err = validate(res, errors);
  if (err) return err;
  // Token rotation to be wired to database
  return res.json({ accessToken: 'stub-access-token' });
});

router.post('/logout', requireAuth, (req, res) => {
  // Session revocation to be wired to database
  return res.json({ status: 'logged_out' });
});

router.post('/password/forgot', (req, res) => {
  const errors = {};
  if (!isEmail(req.body.email)) errors.email = 'Valid email is required';
  const err = validate(res, errors);
  if (err) return err;
  // Reset flow to be wired to database
  return res.json({ status: 'reset_link_sent' });
});

router.post('/password/reset', (req, res) => {
  const errors = {};
  if (!req.body.token) errors.token = 'Reset token is required';
  if (!isPassword(req.body.password)) errors.password = 'Password must be at least 8 characters';
  const err = validate(res, errors);
  if (err) return err;
  // Reset to be wired to database
  return res.json({ status: 'password_reset_successful' });
});

module.exports = router;
