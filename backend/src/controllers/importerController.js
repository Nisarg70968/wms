const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { hashPassword } = require('../utils/password');
const { parsePagination } = require('../utils/pagination');

const BASE_SELECT = `
  SELECT i.*, u.email AS login_email, u.is_active AS login_is_active
  FROM importers i
  JOIN users u ON u.id = i.user_id
`;

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req);
  const { search, is_active } = req.query;

  const params = [];
  const clauses = ['i.deleted_at IS NULL'];

  if (search) {
    params.push(`%${search}%`);
    clauses.push(`(i.company_name ILIKE $${params.length} OR i.contact_person ILIKE $${params.length})`);
  }
  if (is_active !== undefined) {
    params.push(is_active === 'true');
    clauses.push(`i.is_active = $${params.length}`);
  }
  const where = `WHERE ${clauses.join(' AND ')}`;

  const countResult = await db.query(`SELECT COUNT(*)::int AS total FROM importers i ${where}`, params);
  const { rows } = await db.query(
    `${BASE_SELECT} ${where} ORDER BY i.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  res.json({ success: true, data: rows, pagination: { page, limit, total: countResult.rows[0].total } });
});

const getById = asyncHandler(async (req, res) => {
  const { rows } = await db.query(`${BASE_SELECT} WHERE i.id = $1 AND i.deleted_at IS NULL`, [req.params.id]);
  if (!rows[0]) throw new AppError('Importer not found', 404);
  res.json({ success: true, data: rows[0] });
});

const create = asyncHandler(async (req, res) => {
  const {
    email, password, company_name, legal_name, contact_person, phone,
    alternate_phone, website, tax_id, gst_number, pan_number, address,
    country_id, state_id, city_id, postal_code,
  } = req.body;

  if (!email || !password || !company_name) {
    throw new AppError('email, password and company_name are required', 400);
  }

  const result = await db.withTransaction(async (client) => {
    const { rows: typeRows } = await client.query(
      `SELECT id FROM user_types WHERE name = 'Importer' AND deleted_at IS NULL LIMIT 1`
    );
    if (!typeRows[0]) {
      throw new AppError("Seed data missing: user_types row for 'Importer' not found", 500);
    }

    const passwordHash = await hashPassword(password);
    const { rows: userRows } = await client.query(
      `INSERT INTO users (user_type_id, email, password_hash, must_change_password, created_by)
       VALUES ($1, $2, $3, TRUE, $4) RETURNING id`,
      [typeRows[0].id, email.toLowerCase().trim(), passwordHash, req.user?.id || null]
    );
    const userId = userRows[0].id;

    const { rows: impRows } = await client.query(
      `INSERT INTO importers (
         user_id, company_name, legal_name, contact_person, email, phone,
         alternate_phone, website, tax_id, gst_number, pan_number, address,
         country_id, state_id, city_id, postal_code, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       RETURNING *`,
      [
        userId, company_name, legal_name || null, contact_person || null,
        email.toLowerCase().trim(), phone || null, alternate_phone || null,
        website || null, tax_id || null, gst_number || null, pan_number || null,
        address || null, country_id || null, state_id || null, city_id || null,
        postal_code || null, req.user?.id || null,
      ]
    );
    return impRows[0];
  });

  res.status(201).json({ success: true, data: result });
});

const update = asyncHandler(async (req, res) => {
  const {
    company_name, legal_name, contact_person, phone, alternate_phone, website,
    tax_id, gst_number, pan_number, address, country_id, state_id, city_id,
    postal_code, is_active,
  } = req.body;

  const { rows } = await db.query(
    `UPDATE importers SET
       company_name = COALESCE($1, company_name),
       legal_name = COALESCE($2, legal_name),
       contact_person = COALESCE($3, contact_person),
       phone = COALESCE($4, phone),
       alternate_phone = COALESCE($5, alternate_phone),
       website = COALESCE($6, website),
       tax_id = COALESCE($7, tax_id),
       gst_number = COALESCE($8, gst_number),
       pan_number = COALESCE($9, pan_number),
       address = COALESCE($10, address),
       country_id = COALESCE($11, country_id),
       state_id = COALESCE($12, state_id),
       city_id = COALESCE($13, city_id),
       postal_code = COALESCE($14, postal_code),
       is_active = COALESCE($15, is_active),
       updated_by = $16
     WHERE id = $17 AND deleted_at IS NULL
     RETURNING *`,
    [
      company_name, legal_name, contact_person, phone, alternate_phone, website,
      tax_id, gst_number, pan_number, address, country_id, state_id, city_id,
      postal_code, is_active, req.user?.id || null, req.params.id,
    ]
  );
  if (!rows[0]) throw new AppError('Importer not found', 404);
  res.json({ success: true, data: rows[0] });
});

const remove = asyncHandler(async (req, res) => {
  await db.withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE importers SET deleted_at = now(), deleted_by = $1, is_active = FALSE
       WHERE id = $2 AND deleted_at IS NULL RETURNING user_id`,
      [req.user?.id || null, req.params.id]
    );
    if (!rows[0]) throw new AppError('Importer not found', 404);
    await client.query(`UPDATE users SET is_active = FALSE, updated_by = $1 WHERE id = $2`, [
      req.user?.id || null,
      rows[0].user_id,
    ]);
  });
  res.json({ success: true, message: 'Importer deleted' });
});

module.exports = { list, getById, create, update, remove };
