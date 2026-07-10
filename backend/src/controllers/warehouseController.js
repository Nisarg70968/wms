const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');

const BASE_SELECT = `
  SELECT w.*, u.email AS manager_email
  FROM warehouses w
  LEFT JOIN users u ON u.id = w.manager_user_id
`;

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req);
  const { search, state_id, is_active } = req.query;

  const params = [];
  const clauses = ['w.deleted_at IS NULL'];

  if (search) {
    params.push(`%${search}%`);
    clauses.push(`(w.name ILIKE $${params.length} OR w.code ILIKE $${params.length})`);
  }
  if (state_id) {
    params.push(state_id);
    clauses.push(`w.state_id = $${params.length}`);
  }
  if (is_active !== undefined) {
    params.push(is_active === 'true');
    clauses.push(`w.is_active = $${params.length}`);
  }

  const where = `WHERE ${clauses.join(' AND ')}`;
  const countResult = await db.query(`SELECT COUNT(*)::int AS total FROM warehouses w ${where}`, params);
  const dataParams = [...params, limit, offset];
  const { rows } = await db.query(
    `${BASE_SELECT} ${where} ORDER BY w.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    dataParams
  );

  res.json({ success: true, data: rows, pagination: { page, limit, total: countResult.rows[0].total } });
});

const getById = asyncHandler(async (req, res) => {
  const { rows } = await db.query(`${BASE_SELECT} WHERE w.id = $1 AND w.deleted_at IS NULL`, [req.params.id]);
  if (!rows[0]) throw new AppError('Warehouse not found', 404);
  res.json({ success: true, data: rows[0] });
});

const create = asyncHandler(async (req, res) => {
  const {
    code, name, warehouse_type, country_id, state_id, city_id, address,
    postal_code, google_map_url, contact_person, phone, email, manager_user_id,
    total_area, operational_from,
  } = req.body;

  if (!code || !name || !state_id) throw new AppError('code, name and state_id are required', 400);

  const { rows } = await db.query(
    `INSERT INTO warehouses (
       code, name, warehouse_type, country_id, state_id, city_id, address,
       postal_code, google_map_url, contact_person, phone, email, manager_user_id,
       total_area, operational_from, created_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
     RETURNING *`,
    [
      code, name, warehouse_type || null, country_id || null, state_id, city_id || null, address || null,
      postal_code || null, google_map_url || null, contact_person || null, phone || null, email || null,
      manager_user_id || null, total_area || null, operational_from || null, req.user?.id || null,
    ]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

const update = asyncHandler(async (req, res) => {
  const {
    name, warehouse_type, country_id, state_id, city_id, address, postal_code,
    google_map_url, contact_person, phone, email, manager_user_id, total_area,
    operational_from, is_operational, is_active,
  } = req.body;

  const { rows } = await db.query(
    `UPDATE warehouses SET
       name = COALESCE($1, name),
       warehouse_type = COALESCE($2, warehouse_type),
       country_id = COALESCE($3, country_id),
       state_id = COALESCE($4, state_id),
       city_id = COALESCE($5, city_id),
       address = COALESCE($6, address),
       postal_code = COALESCE($7, postal_code),
       google_map_url = COALESCE($8, google_map_url),
       contact_person = COALESCE($9, contact_person),
       phone = COALESCE($10, phone),
       email = COALESCE($11, email),
       manager_user_id = COALESCE($12, manager_user_id),
       total_area = COALESCE($13, total_area),
       operational_from = COALESCE($14, operational_from),
       is_operational = COALESCE($15, is_operational),
       is_active = COALESCE($16, is_active),
       updated_by = $17
     WHERE id = $18 AND deleted_at IS NULL
     RETURNING *`,
    [
      name, warehouse_type, country_id, state_id, city_id, address, postal_code,
      google_map_url, contact_person, phone, email, manager_user_id, total_area,
      operational_from, is_operational, is_active, req.user?.id || null, req.params.id,
    ]
  );
  if (!rows[0]) throw new AppError('Warehouse not found', 404);
  res.json({ success: true, data: rows[0] });
});

const remove = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `UPDATE warehouses SET deleted_at = now(), deleted_by = $1, is_active = FALSE
     WHERE id = $2 AND deleted_at IS NULL RETURNING id`,
    [req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('Warehouse not found', 404);
  res.json({ success: true, message: 'Warehouse deleted' });
});

/* --------------------- warehouse_user_roles (scope junction) --------------------- */

const listAccess = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT wur.id, wur.warehouse_id, wur.user_role_id, wur.assigned_at, wur.is_active,
            ur.user_id, u.email, r.id AS role_id, r.name AS role_name
     FROM warehouse_user_roles wur
     JOIN user_roles ur ON ur.id = wur.user_role_id
     JOIN users u ON u.id = ur.user_id
     JOIN roles r ON r.id = ur.role_id
     WHERE wur.warehouse_id = $1 AND wur.deleted_at IS NULL
     ORDER BY wur.assigned_at DESC`,
    [req.params.id]
  );
  res.json({ success: true, data: rows });
});

// Scopes an existing user_role (a user already holding a WAREHOUSE-scope role) to this warehouse.
const grantAccess = asyncHandler(async (req, res) => {
  const { user_role_id } = req.body;
  if (!user_role_id) throw new AppError('user_role_id is required', 400);

  const { rows } = await db.query(
    `INSERT INTO warehouse_user_roles (warehouse_id, user_role_id, assigned_by)
     VALUES ($1, $2, $3)
     ON CONFLICT (warehouse_id, user_role_id)
     DO UPDATE SET is_active = TRUE, deleted_at = NULL, deleted_by = NULL,
                   assigned_at = now(), assigned_by = $3, updated_by = $3
     RETURNING *`,
    [req.params.id, user_role_id, req.user?.id || null]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

const revokeAccess = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `UPDATE warehouse_user_roles
     SET is_active = FALSE, deleted_at = now(), deleted_by = $1
     WHERE id = $2 AND warehouse_id = $3 AND deleted_at IS NULL
     RETURNING id`,
    [req.user?.id || null, req.params.accessId, req.params.id]
  );
  if (!rows[0]) throw new AppError('Assignment not found', 404);
  res.json({ success: true, message: 'Access revoked' });
});

module.exports = { list, getById, create, update, remove, listAccess, grantAccess, revokeAccess };
