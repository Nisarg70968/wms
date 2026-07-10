const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT * FROM vehicle_types WHERE deleted_at IS NULL ORDER BY name`
  );
  res.json({ success: true, data: rows });
});

const getById = asyncHandler(async (req, res) => {
  const { rows } = await db.query(`SELECT * FROM vehicle_types WHERE id = $1 AND deleted_at IS NULL`, [req.params.id]);
  if (!rows[0]) throw new AppError('Vehicle type not found', 404);
  res.json({ success: true, data: rows[0] });
});

const create = asyncHandler(async (req, res) => {
  const { name, description, min_capacity, max_capacity } = req.body;
  if (!name) throw new AppError('name is required', 400);
  if (min_capacity != null && max_capacity != null && Number(max_capacity) < Number(min_capacity)) {
    throw new AppError('max_capacity must be greater than or equal to min_capacity', 400);
  }

  const { rows } = await db.query(
    `INSERT INTO vehicle_types (name, description, min_capacity, max_capacity, created_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [name, description || null, min_capacity || null, max_capacity || null, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

const update = asyncHandler(async (req, res) => {
  const { name, description, min_capacity, max_capacity, is_active } = req.body;
  const { rows } = await db.query(
    `UPDATE vehicle_types SET
       name = COALESCE($1, name),
       description = COALESCE($2, description),
       min_capacity = COALESCE($3, min_capacity),
       max_capacity = COALESCE($4, max_capacity),
       is_active = COALESCE($5, is_active),
       updated_by = $6
     WHERE id = $7 AND deleted_at IS NULL
     RETURNING *`,
    [name, description, min_capacity, max_capacity, is_active, req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('Vehicle type not found', 404);
  res.json({ success: true, data: rows[0] });
});

const remove = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `UPDATE vehicle_types SET deleted_at = now(), deleted_by = $1, is_active = FALSE
     WHERE id = $2 AND deleted_at IS NULL RETURNING id`,
    [req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('Vehicle type not found', 404);
  res.json({ success: true, message: 'Vehicle type deleted' });
});

module.exports = { list, getById, create, update, remove };
