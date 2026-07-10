const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req);
  const { search, state_id, is_active } = req.query;

  const params = [];
  const clauses = ['deleted_at IS NULL'];

  if (search) {
    params.push(`%${search}%`);
    clauses.push(`(name ILIKE $${params.length} OR code ILIKE $${params.length} OR company_name ILIKE $${params.length})`);
  }
  if (state_id) {
    params.push(state_id);
    clauses.push(`state_id = $${params.length}`);
  }
  if (is_active !== undefined) {
    params.push(is_active === 'true');
    clauses.push(`is_active = $${params.length}`);
  }

  const where = `WHERE ${clauses.join(' AND ')}`;
  const countResult = await db.query(`SELECT COUNT(*)::int AS total FROM transporters ${where}`, params);
  const dataParams = [...params, limit, offset];
  const { rows } = await db.query(
    `SELECT * FROM transporters ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    dataParams
  );

  res.json({ success: true, data: rows, pagination: { page, limit, total: countResult.rows[0].total } });
});

const getById = asyncHandler(async (req, res) => {
  const { rows } = await db.query(`SELECT * FROM transporters WHERE id = $1 AND deleted_at IS NULL`, [req.params.id]);
  if (!rows[0]) throw new AppError('Transporter not found', 404);
  res.json({ success: true, data: rows[0] });
});

const create = asyncHandler(async (req, res) => {
  const {
    code, name, company_name, contact_person, email, phone, alternate_phone,
    website, gst_number, pan_number, address, country_id, state_id, city_id, postal_code,
  } = req.body;

  if (!code || !name || !state_id) throw new AppError('code, name and state_id are required', 400);

  const { rows } = await db.query(
    `INSERT INTO transporters (
       code, name, company_name, contact_person, email, phone, alternate_phone,
       website, gst_number, pan_number, address, country_id, state_id, city_id, postal_code, created_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
     RETURNING *`,
    [
      code, name, company_name || null, contact_person || null, email || null, phone || null,
      alternate_phone || null, website || null, gst_number || null, pan_number || null,
      address || null, country_id || null, state_id, city_id || null, postal_code || null,
      req.user?.id || null,
    ]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

const update = asyncHandler(async (req, res) => {
  const {
    name, company_name, contact_person, email, phone, alternate_phone, website,
    gst_number, pan_number, address, country_id, state_id, city_id, postal_code, is_active,
  } = req.body;

  const { rows } = await db.query(
    `UPDATE transporters SET
       name = COALESCE($1, name),
       company_name = COALESCE($2, company_name),
       contact_person = COALESCE($3, contact_person),
       email = COALESCE($4, email),
       phone = COALESCE($5, phone),
       alternate_phone = COALESCE($6, alternate_phone),
       website = COALESCE($7, website),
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
      name, company_name, contact_person, email, phone, alternate_phone, website,
      gst_number, pan_number, address, country_id, state_id, city_id, postal_code,
      is_active, req.user?.id || null, req.params.id,
    ]
  );
  if (!rows[0]) throw new AppError('Transporter not found', 404);
  res.json({ success: true, data: rows[0] });
});

const remove = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `UPDATE transporters SET deleted_at = now(), deleted_by = $1, is_active = FALSE
     WHERE id = $2 AND deleted_at IS NULL RETURNING id`,
    [req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('Transporter not found', 404);
  res.json({ success: true, message: 'Transporter deleted' });
});

module.exports = { list, getById, create, update, remove };
