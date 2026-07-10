const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');

/* --------------------------------- Roles --------------------------------- */

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req);
  const { search, scope_type, is_active } = req.query;

  const params = [];
  const clauses = ['deleted_at IS NULL'];

  if (search) {
    params.push(`%${search}%`);
    clauses.push(`(name ILIKE $${params.length} OR code ILIKE $${params.length})`);
  }
  if (scope_type) {
    params.push(scope_type);
    clauses.push(`scope_type = $${params.length}`);
  }
  if (is_active !== undefined) {
    params.push(is_active === 'true');
    clauses.push(`is_active = $${params.length}`);
  }

  const where = `WHERE ${clauses.join(' AND ')}`;
  const countResult = await db.query(`SELECT COUNT(*)::int AS total FROM roles ${where}`, params);
  const dataParams = [...params, limit, offset];
  const { rows } = await db.query(
    `SELECT * FROM roles ${where} ORDER BY priority DESC, name LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    dataParams
  );

  res.json({ success: true, data: rows, pagination: { page, limit, total: countResult.rows[0].total } });
});

const getById = asyncHandler(async (req, res) => {
  const { rows } = await db.query(`SELECT * FROM roles WHERE id = $1 AND deleted_at IS NULL`, [req.params.id]);
  if (!rows[0]) throw new AppError('Role not found', 404);
  res.json({ success: true, data: rows[0] });
});

const create = asyncHandler(async (req, res) => {
  const { code, name, description, scope_type, is_default, priority } = req.body;
  if (!code || !name) throw new AppError('code and name are required', 400);
  if (scope_type && !['GLOBAL', 'WAREHOUSE'].includes(scope_type)) {
    throw new AppError("scope_type must be 'GLOBAL' or 'WAREHOUSE'", 400);
  }

  const { rows } = await db.query(
    `INSERT INTO roles (code, name, description, scope_type, is_default, priority, created_by)
     VALUES ($1, $2, $3, COALESCE($4, 'GLOBAL'), COALESCE($5, FALSE), COALESCE($6, 0), $7)
     RETURNING *`,
    [code, name, description || null, scope_type || null, is_default, priority, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

const update = asyncHandler(async (req, res) => {
  const { rows: existingRows } = await db.query(`SELECT is_system_role FROM roles WHERE id = $1 AND deleted_at IS NULL`, [req.params.id]);
  if (!existingRows[0]) throw new AppError('Role not found', 404);
  if (existingRows[0].is_system_role) throw new AppError('System roles cannot be modified', 403);

  const { name, description, scope_type, is_default, priority, is_active } = req.body;
  if (scope_type && !['GLOBAL', 'WAREHOUSE'].includes(scope_type)) {
    throw new AppError("scope_type must be 'GLOBAL' or 'WAREHOUSE'", 400);
  }

  const { rows } = await db.query(
    `UPDATE roles SET
       name = COALESCE($1, name),
       description = COALESCE($2, description),
       scope_type = COALESCE($3, scope_type),
       is_default = COALESCE($4, is_default),
       priority = COALESCE($5, priority),
       is_active = COALESCE($6, is_active),
       updated_by = $7
     WHERE id = $8 AND deleted_at IS NULL
     RETURNING *`,
    [name, description, scope_type, is_default, priority, is_active, req.user?.id || null, req.params.id]
  );
  res.json({ success: true, data: rows[0] });
});

const remove = asyncHandler(async (req, res) => {
  const { rows: existingRows } = await db.query(`SELECT is_system_role FROM roles WHERE id = $1 AND deleted_at IS NULL`, [req.params.id]);
  if (!existingRows[0]) throw new AppError('Role not found', 404);
  if (existingRows[0].is_system_role) throw new AppError('System roles cannot be deleted', 403);

  await db.query(
    `UPDATE roles SET deleted_at = now(), deleted_by = $1, is_active = FALSE WHERE id = $2`,
    [req.user?.id || null, req.params.id]
  );
  res.json({ success: true, message: 'Role deleted' });
});

/* ------------------------- User <-> Role assignment ------------------------ */

// Users currently holding a given role.
const listUsersForRole = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT ur.id AS user_role_id, ur.user_id, ur.assigned_at, ur.is_active,
            u.email, ut.name AS user_type
     FROM user_roles ur
     JOIN users u ON u.id = ur.user_id
     JOIN user_types ut ON ut.id = u.user_type_id
     WHERE ur.role_id = $1 AND ur.deleted_at IS NULL
     ORDER BY ur.assigned_at DESC`,
    [req.params.id]
  );
  res.json({ success: true, data: rows });
});

// Assigns a role to a user (idempotent: reactivates a soft-deleted assignment if present).
const assignRole = asyncHandler(async (req, res) => {
  const roleId = req.params.id;
  const { user_id } = req.body;
  if (!user_id) throw new AppError('user_id is required', 400);

  const { rows } = await db.query(
    `INSERT INTO user_roles (user_id, role_id, assigned_by)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, role_id)
     DO UPDATE SET is_active = TRUE, deleted_at = NULL, deleted_by = NULL,
                   assigned_at = now(), assigned_by = $3, updated_by = $3
     RETURNING *`,
    [user_id, roleId, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

// Revokes a role from a user (soft delete of the user_roles row).
const revokeRole = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `UPDATE user_roles
     SET is_active = FALSE, deleted_at = now(), deleted_by = $1
     WHERE id = $2 AND role_id = $3 AND deleted_at IS NULL
     RETURNING id`,
    [req.user?.id || null, req.params.userRoleId, req.params.id]
  );
  if (!rows[0]) throw new AppError('Assignment not found', 404);
  res.json({ success: true, message: 'Role revoked' });
});

module.exports = { list, getById, create, update, remove, listUsersForRole, assignRole, revokeRole };
