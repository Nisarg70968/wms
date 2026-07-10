const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, name, description, is_active, created_at, updated_at
     FROM user_types
     WHERE deleted_at IS NULL
     ORDER BY name`
  );
  res.json({ success: true, data: rows });
});

const getById = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT * FROM user_types WHERE id = $1 AND deleted_at IS NULL`,
    [req.params.id]
  );
  if (!rows[0]) throw new AppError('User type not found', 404);
  res.json({ success: true, data: rows[0] });
});

const create = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name) throw new AppError('name is required', 400);

  const { rows } = await db.query(
    `INSERT INTO user_types (name, description, created_by)
     VALUES ($1, $2, $3) RETURNING *`,
    [name, description || null, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

const update = asyncHandler(async (req, res) => {
  const { name, description, is_active } = req.body;
  const { rows } = await db.query(
    `UPDATE user_types
     SET name = COALESCE($1, name),
         description = COALESCE($2, description),
         is_active = COALESCE($3, is_active),
         updated_by = $4
     WHERE id = $5 AND deleted_at IS NULL
     RETURNING *`,
    [name, description, is_active, req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('User type not found', 404);
  res.json({ success: true, data: rows[0] });
});

const remove = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `UPDATE user_types
     SET deleted_at = now(), deleted_by = $1, is_active = FALSE
     WHERE id = $2 AND deleted_at IS NULL
     RETURNING id`,
    [req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('User type not found', 404);
  res.json({ success: true, message: 'User type deleted' });
});

module.exports = { list, getById, create, update, remove };
