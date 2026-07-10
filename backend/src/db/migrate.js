/**
 * Minimal migration runner.
 * Executes every .sql file in /sql, in filename order, inside its own
 * transaction (the files already wrap themselves in BEGIN/COMMIT so this
 * script just tracks which ones have already run).
 *
 * Usage: npm run migrate
 */
const fs = require('fs');
const path = require('path');
const { pool } = require('./pool');

const SQL_DIR = path.join(__dirname, '..', '..', 'sql');

async function ensureMigrationsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      filename TEXT NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

async function getAppliedMigrations() {
  const { rows } = await pool.query('SELECT filename FROM _migrations');
  return new Set(rows.map((r) => r.filename));
}

async function run() {
  await ensureMigrationsTable();
  const applied = await getAppliedMigrations();

  const files = fs
    .readdirSync(SQL_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort(); // 01_, 02_, 03_... ordering

  if (files.length === 0) {
    console.log('No .sql files found in', SQL_DIR);
    process.exit(0);
  }

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`skip  ${file} (already applied)`);
      continue;
    }
    console.log(`apply ${file} ...`);
    const sql = fs.readFileSync(path.join(SQL_DIR, file), 'utf8');
    try {
      await pool.query(sql);
      await pool.query('INSERT INTO _migrations (filename) VALUES ($1)', [file]);
      console.log(`done  ${file}`);
    } catch (err) {
      console.error(`FAILED ${file}:`, err.message);
      process.exit(1);
    }
  }

  console.log('Migrations complete.');
  await pool.end();
}

run();
