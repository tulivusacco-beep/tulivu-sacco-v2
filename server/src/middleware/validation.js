// Small shared validation helpers
function isEmail(v) { return typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
function isPhone(v) { return typeof v === 'string' && /^[0-9+]{9,15}$/.test(v); }
function isPassword(v) { return typeof v === 'string' && v.length >= 8; }
function isPositiveInt(v) { const n = Number(v); return Number.isInteger(n) && n > 0; }

function validate(res, errors) {
  if (errors && Object.keys(errors).length > 0) {
    return res.status(422).json({ error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: errors } });
  }
  return null;
}

module.exports = { isEmail, isPhone, isPassword, isPositiveInt, validate };
