// Tulivu SACCO API — core Express application
const express = require('express');
const config = require('./config');

const app = express();

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Security headers (baseline; tighten with helmet in production deployment)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://api.safaricom.co.ke");
  next();
});

// Health check
app.get('/api/v1/health', (req, res) => {
  res.json({ status: 'ok', service: 'tulivu-sacco-api', env: config.NODE_ENV });
});

// API versioning prefix
app.use('/api/v1', require('./routes/index'));

// 404 for unknown API routes
app.use('/api/v1', (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API endpoint not found' } });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[API Error]', err.message, err.stack || '');
  const status = err.status || 500;
  res.status(status).json({ error: { code: status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR', message: err.message || 'Internal server error' } });
});

// Vercel imports this module as a serverless handler. Only start a listener
// when this file is executed directly for local development.
if (require.main === module) {
  app.listen(config.PORT, () => {
    console.log(`Tulivu SACCO API listening on port ${config.PORT} (${config.NODE_ENV})`);
  });
}

module.exports = app;
