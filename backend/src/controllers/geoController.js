const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

/* ---------------------------- Countries ---------------------------- */

const listCountries = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, iso_code2, iso_code3, name, currency_code, is_active
     FROM countries WHERE deleted_at IS NULL ORDER BY name`
  );
  res.json({ success: true, data: rows });
});

const createCountry = asyncHandler(async (req, res) => {
  const { name, iso_code2, iso_code3, currency_code } = req.body;
  if (!name) throw new AppError('name is required', 400);
  const { rows } = await db.query(
    `INSERT INTO countries (name, iso_code2, iso_code3, currency_code, created_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [name, iso_code2 || null, iso_code3 || null, currency_code || null, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

/* ------------------------------ States ------------------------------ */

const listStates = asyncHandler(async (req, res) => {
  const { country_id } = req.query;
  const params = [];
  let where = 'WHERE deleted_at IS NULL';
  if (country_id) {
    params.push(country_id);
    where += ` AND country_id = $${params.length}`;
  }
  const { rows } = await db.query(
    `SELECT id, country_id, code, name, is_active FROM states ${where} ORDER BY name`,
    params
  );
  res.json({ success: true, data: rows });
});

const createState = asyncHandler(async (req, res) => {
  const { country_id, name, code } = req.body;
  if (!country_id || !name) throw new AppError('country_id and name are required', 400);
  const { rows } = await db.query(
    `INSERT INTO states (country_id, name, code, created_by)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [country_id, name, code || null, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

/* ------------------------------ Cities ------------------------------ */

const listCities = asyncHandler(async (req, res) => {
  const { state_id } = req.query;
  const params = [];
  let where = 'WHERE deleted_at IS NULL';
  if (state_id) {
    params.push(state_id);
    where += ` AND state_id = $${params.length}`;
  }
  const { rows } = await db.query(
    `SELECT id, state_id, name, is_active FROM cities ${where} ORDER BY name`,
    params
  );
  res.json({ success: true, data: rows });
});

const createCity = asyncHandler(async (req, res) => {
  const { state_id, name } = req.body;
  if (!state_id || !name) throw new AppError('state_id and name are required', 400);
  const { rows } = await db.query(
    `INSERT INTO cities (state_id, name, created_by)
     VALUES ($1, $2, $3) RETURNING *`,
    [state_id, name, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

module.exports = {
  listCountries,
  createCountry,
  listStates,
  createState,
  listCities,
  createCity,
};
