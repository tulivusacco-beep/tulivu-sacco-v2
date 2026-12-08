// Tulivu SACCO API — PostgreSQL connection pool
const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool({
  ...(config.database.connectionString ? { connectionString: config.database.connectionString } : {
  host: config.database.host,
  port: config.database.port,
  database: config.database.database,
  user: config.database.user,
  password: config.database.password,
  }),
  ssl: config.database.ssl,
  // Keep per-instance connections low for serverless execution.
  max: 3,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 5000,
});

module.exports = { pool, config };
