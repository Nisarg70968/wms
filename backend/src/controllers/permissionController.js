const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

/* ----------------------------- Permission actions ---------------------------- */

const listActions = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT * FROM permission_actions WHERE deleted_at IS NULL ORDER BY sort_order, name`
  );
  res.json({ success: true, data: rows });
});

const createAction = asyncHandler(async (req, res) => {
  const { name, description, sort_order } = req.body;
  if (!name) throw new AppError('name is required', 400);
  const { rows } = await db.query(
    `INSERT INTO permission_actions (name, description, sort_order, created_by)
     VALUES ($1, $2, COALESCE($3, 0), $4) RETURNING *`,
    [name, description || null, sort_order, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

const updateAction = asyncHandler(async (req, res) => {
  const { name, description, sort_order, is_active } = req.body;
  const { rows } = await db.query(
    `UPDATE permission_actions SET
       name = COALESCE($1, name), description = COALESCE($2, description),
       sort_order = COALESCE($3, sort_order), is_active = COALESCE($4, is_active),
       updated_by = $5
     WHERE id = $6 AND deleted_at IS NULL RETURNING *`,
    [name, description, sort_order, is_active, req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('Permission action not found', 404);
  res.json({ success: true, data: rows[0] });
});

const removeAction = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `UPDATE permission_actions SET deleted_at = now(), deleted_by = $1, is_active = FALSE
     WHERE id = $2 AND deleted_at IS NULL RETURNING id`,
    [req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('Permission action not found', 404);
  res.json({ success: true, message: 'Permission action deleted' });
});

/* --------------------------------- Permissions -------------------------------- */

const BASE_SELECT = `
  SELECT p.id, p.module_id, p.action_id, p.name, p.description, p.is_active,
         p.created_at, p.updated_at,
         m.name AS module_name, pa.name AS action_name
  FROM permissions p
  JOIN modules m ON m.id = p.module_id
  JOIN permission_actions pa ON pa.id = p.action_id
`;

const listPermissions = asyncHandler(async (req, res) => {
  const { module_id } = req.query;
  const params = [];
  let where = 'WHERE p.deleted_at IS NULL';
  if (module_id) {
    params.push(module_id);
    where += ` AND p.module_id = $${params.length}`;
  }
  const { rows } = await db.query(`${BASE_SELECT} ${where} ORDER BY m.sort_order, m.name, pa.sort_order`, params);
  res.json({ success: true, data: rows });
});

const createPermission = asyncHandler(async (req, res) => {
  const { module_id, action_id, name, description } = req.body;
  if (!module_id || !action_id || !name) {
    throw new AppError('module_id, action_id and name are required', 400);
  }
  const { rows } = await db.query(
    `INSERT INTO permissions (module_id, action_id, name, description, created_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [module_id, action_id, name, description || null, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

const removePermission = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `UPDATE permissions SET deleted_at = now(), deleted_by = $1, is_active = FALSE
     WHERE id = $2 AND deleted_at IS NULL RETURNING id`,
    [req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('Permission not found', 404);
  res.json({ success: true, message: 'Permission deleted' });
});

/* ------------------------------ Role permission matrix ------------------------------ */

// Full permission matrix for a role: every permission, flagged with whether the role has it.
const getRoleMatrix = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT p.id AS permission_id, p.name AS permission_name,
            m.id AS module_id, m.name AS module_name, m.sort_order AS module_sort_order,
            pa.id AS action_id, pa.name AS action_name,
            rp.id AS role_permission_id, COALESCE(rp.is_allowed, FALSE) AS is_allowed
     FROM permissions p
     JOIN modules m ON m.id = p.module_id
     JOIN permission_actions pa ON pa.id = p.action_id
     LEFT JOIN role_permissions rp
       ON rp.permission_id = p.id AND rp.role_id = $1 AND rp.deleted_at IS NULL
     WHERE p.deleted_at IS NULL
     ORDER BY m.sort_order, m.name, pa.sort_order`,
    [req.params.roleId]
  );
  res.json({ success: true, data: rows });
});

// Grants or revokes a single permission for a role (upsert on the unique (role_id, permission_id) pair).
const setRolePermission = asyncHandler(async (req, res) => {
  const { permission_id, is_allowed } = req.body;
  if (!permission_id) throw new AppError('permission_id is required', 400);

  const { rows } = await db.query(
    `INSERT INTO role_permissions (role_id, permission_id, is_allowed, granted_by)
     VALUES ($1, $2, COALESCE($3, TRUE), $4)
     ON CONFLICT (role_id, permission_id)
     DO UPDATE SET is_allowed = COALESCE($3, TRUE), deleted_at = NULL, deleted_by = NULL,
                   granted_at = now(), granted_by = $4, updated_by = $4
     RETURNING *`,
    [req.params.roleId, permission_id, is_allowed, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

module.exports = {
  listActions,
  createAction,
  updateAction,
  removeAction,
  listPermissions,
  createPermission,
  removePermission,
  getRoleMatrix,
  setRolePermission,
};
