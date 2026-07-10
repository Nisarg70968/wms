const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const { parent_module_id } = req.query;
  const params = [];
  let where = 'WHERE deleted_at IS NULL';
  if (parent_module_id !== undefined) {
    if (parent_module_id === '' || parent_module_id === 'null') {
      where += ' AND parent_module_id IS NULL';
    } else {
      params.push(parent_module_id);
      where += ` AND parent_module_id = $${params.length}`;
    }
  }
  const { rows } = await db.query(
    `SELECT * FROM modules ${where} ORDER BY sort_order, name`,
    params
  );
  res.json({ success: true, data: rows });
});

const getById = asyncHandler(async (req, res) => {
  const { rows } = await db.query(`SELECT * FROM modules WHERE id = $1 AND deleted_at IS NULL`, [req.params.id]);
  if (!rows[0]) throw new AppError('Module not found', 404);
  res.json({ success: true, data: rows[0] });
});

const create = asyncHandler(async (req, res) => {
  const { parent_module_id, name, description, route, icon, sort_order } = req.body;
  if (!name) throw new AppError('name is required', 400);

  const { rows } = await db.query(
    `INSERT INTO modules (parent_module_id, name, description, route, icon, sort_order, created_by)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6, 0), $7)
     RETURNING *`,
    [parent_module_id || null, name, description || null, route || null, icon || null, sort_order, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

const update = asyncHandler(async (req, res) => {
  const { parent_module_id, name, description, route, icon, sort_order, is_active } = req.body;
  const { rows } = await db.query(
    `UPDATE modules SET
       parent_module_id = COALESCE($1, parent_module_id),
       name = COALESCE($2, name),
       description = COALESCE($3, description),
       route = COALESCE($4, route),
       icon = COALESCE($5, icon),
       sort_order = COALESCE($6, sort_order),
       is_active = COALESCE($7, is_active),
       updated_by = $8
     WHERE id = $9 AND deleted_at IS NULL
     RETURNING *`,
    [parent_module_id, name, description, route, icon, sort_order, is_active, req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('Module not found', 404);
  res.json({ success: true, data: rows[0] });
});

const remove = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `UPDATE modules SET deleted_at = now(), deleted_by = $1, is_active = FALSE
     WHERE id = $2 AND deleted_at IS NULL RETURNING id`,
    [req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('Module not found', 404);
  res.json({ success: true, message: 'Module deleted' });
});

module.exports = { list, getById, create, update, remove };
