const { Pool } = require('pg');
const env = require('../config/env');

// Neon and most managed Postgres providers require SSL.
// rejectUnauthorized:false keeps this simple for typical hosted setups;
// tighten this if you manage your own CA.
const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: env.databaseUrl.includes('sslmode=require') || env.nodeEnv === 'production'
    ? { rejectUnauthorized: false }
    : false,
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => {
  // Unexpected errors on idle clients
  console.error('Unexpected PG pool error', err);
});

/**
 * Run a query with automatic client release.
 */
async function query(text, params) {
  const start = Date.now();
  const result = await pool.query(text, params);
  if (env.nodeEnv === 'development') {
    const duration = Date.now() - start;
    console.log('query', { text, duration, rows: result.rowCount });
  }
  return result;
}

/**
 * Get a client for manual transaction control.
 * Caller MUST call client.release() when done.
 */
async function getClient() {
  const client = await pool.connect();
  return client;
}

/**
 * Run a callback inside a transaction. Commits on success,
 * rolls back on any thrown error, always releases the client.
 */
async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, getClient, withTransaction };
