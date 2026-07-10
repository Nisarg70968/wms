const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { hashPassword } = require('../utils/password');
const { parsePagination } = require('../utils/pagination');

const BASE_SELECT = `
  SELECT e.id, e.user_id, e.employee_code, e.first_name, e.last_name, e.gender,
         e.date_of_birth, e.email, e.phone, e.alternate_phone, e.designation,
         e.department, e.date_of_joining, e.date_of_leaving, e.address,
         e.country_id, e.state_id, e.city_id, e.postal_code, e.is_active,
         e.created_at, e.updated_at,
         u.email AS login_email, u.is_active AS login_is_active
  FROM employees e
  JOIN users u ON u.id = e.user_id
`;

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req);
  const { search, department, is_active } = req.query;

  const params = [];
  const clauses = ['e.deleted_at IS NULL'];

  if (search) {
    params.push(`%${search}%`);
    clauses.push(
      `(e.first_name ILIKE $${params.length} OR e.last_name ILIKE $${params.length} OR e.employee_code ILIKE $${params.length})`
    );
  }
  if (department) {
    params.push(department);
    clauses.push(`e.department = $${params.length}`);
  }
  if (is_active !== undefined) {
    params.push(is_active === 'true');
    clauses.push(`e.is_active = $${params.length}`);
  }

  const where = `WHERE ${clauses.join(' AND ')}`;

  const countResult = await db.query(`SELECT COUNT(*)::int AS total FROM employees e ${where}`, params);
  const dataParams = [...params, limit, offset];
  const { rows } = await db.query(
    `${BASE_SELECT} ${where} ORDER BY e.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    dataParams
  );

  res.json({
    success: true,
    data: rows,
    pagination: { page, limit, total: countResult.rows[0].total },
  });
});

const getById = asyncHandler(async (req, res) => {
  const { rows } = await db.query(`${BASE_SELECT} WHERE e.id = $1 AND e.deleted_at IS NULL`, [
    req.params.id,
  ]);
  if (!rows[0]) throw new AppError('Employee not found', 404);
  res.json({ success: true, data: rows[0] });
});

/**
 * Creates a users row (login) and an employees row (profile) atomically.
 * Body: { email, password, employee_code, first_name, last_name, ... }
 */
const create = asyncHandler(async (req, res) => {
  const {
    email, password, employee_code, first_name, last_name, gender,
    date_of_birth, phone, alternate_phone, designation, department,
    date_of_joining, address, country_id, state_id, city_id, postal_code,
  } = req.body;

  if (!email || !password || !employee_code || !first_name) {
    throw new AppError('email, password, employee_code and first_name are required', 400);
  }

  const result = await db.withTransaction(async (client) => {
    const { rows: typeRows } = await client.query(
      `SELECT id FROM user_types WHERE name = 'Employee' AND deleted_at IS NULL LIMIT 1`
    );
    if (!typeRows[0]) {
      throw new AppError("Seed data missing: user_types row for 'Employee' not found", 500);
    }

    const passwordHash = await hashPassword(password);
    const { rows: userRows } = await client.query(
      `INSERT INTO users (user_type_id, email, password_hash, must_change_password, created_by)
       VALUES ($1, $2, $3, TRUE, $4) RETURNING id, email`,
      [typeRows[0].id, email.toLowerCase().trim(), passwordHash, req.user?.id || null]
    );
    const userId = userRows[0].id;

    const { rows: empRows } = await client.query(
      `INSERT INTO employees (
         user_id, employee_code, first_name, last_name, gender, date_of_birth,
         email, phone, alternate_phone, designation, department, date_of_joining,
         address, country_id, state_id, city_id, postal_code, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       RETURNING *`,
      [
        userId, employee_code, first_name, last_name || null, gender || null,
        date_of_birth || null, email.toLowerCase().trim(), phone || null,
        alternate_phone || null, designation || null, department || null,
        date_of_joining || null, address || null, country_id || null,
        state_id || null, city_id || null, postal_code || null, req.user?.id || null,
      ]
    );

    return empRows[0];
  });

  res.status(201).json({ success: true, data: result });
});

const update = asyncHandler(async (req, res) => {
  const {
    first_name, last_name, gender, date_of_birth, phone, alternate_phone,
    designation, department, date_of_joining, date_of_leaving, address,
    country_id, state_id, city_id, postal_code, is_active,
  } = req.body;

  const { rows } = await db.query(
    `UPDATE employees SET
       first_name = COALESCE($1, first_name),
       last_name = COALESCE($2, last_name),
       gender = COALESCE($3, gender),
       date_of_birth = COALESCE($4, date_of_birth),
       phone = COALESCE($5, phone),
       alternate_phone = COALESCE($6, alternate_phone),
       designation = COALESCE($7, designation),
       department = COALESCE($8, department),
       date_of_joining = COALESCE($9, date_of_joining),
       date_of_leaving = COALESCE($10, date_of_leaving),
       address = COALESCE($11, address),
       country_id = COALESCE($12, country_id),
       state_id = COALESCE($13, state_id),
       city_id = COALESCE($14, city_id),
       postal_code = COALESCE($15, postal_code),
       is_active = COALESCE($16, is_active),
       updated_by = $17
     WHERE id = $18 AND deleted_at IS NULL
     RETURNING *`,
    [
      first_name, last_name, gender, date_of_birth, phone, alternate_phone,
      designation, department, date_of_joining, date_of_leaving, address,
      country_id, state_id, city_id, postal_code, is_active,
      req.user?.id || null, req.params.id,
    ]
  );
  if (!rows[0]) throw new AppError('Employee not found', 404);
  res.json({ success: true, data: rows[0] });
});

// Soft-deletes the employee profile AND deactivates the login (does not hard delete).
const remove = asyncHandler(async (req, res) => {
  await db.withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE employees
       SET deleted_at = now(), deleted_by = $1, is_active = FALSE
       WHERE id = $2 AND deleted_at IS NULL
       RETURNING user_id`,
      [req.user?.id || null, req.params.id]
    );
    if (!rows[0]) throw new AppError('Employee not found', 404);

    await client.query(
      `UPDATE users SET is_active = FALSE, updated_by = $1 WHERE id = $2`,
      [req.user?.id || null, rows[0].user_id]
    );
  });
  res.json({ success: true, message: 'Employee deleted' });
});

module.exports = { list, getById, create, update, remove };
