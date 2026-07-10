const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');

const BASE_SELECT = `
  SELECT v.*, t.name AS transporter_name, vt.name AS vehicle_type_name
  FROM vehicles v
  JOIN transporters t ON t.id = v.transporter_id
  JOIN vehicle_types vt ON vt.id = v.vehicle_type_id
`;

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req);
  const { search, transporter_id, vehicle_type_id, is_active } = req.query;

  const params = [];
  const clauses = ['v.deleted_at IS NULL'];

  if (search) {
    params.push(`%${search}%`);
    clauses.push(`(v.registration_number ILIKE $${params.length} OR v.model ILIKE $${params.length})`);
  }
  if (transporter_id) {
    params.push(transporter_id);
    clauses.push(`v.transporter_id = $${params.length}`);
  }
  if (vehicle_type_id) {
    params.push(vehicle_type_id);
    clauses.push(`v.vehicle_type_id = $${params.length}`);
  }
  if (is_active !== undefined) {
    params.push(is_active === 'true');
    clauses.push(`v.is_active = $${params.length}`);
  }

  const where = `WHERE ${clauses.join(' AND ')}`;
  const countResult = await db.query(`SELECT COUNT(*)::int AS total FROM vehicles v ${where}`, params);
  const dataParams = [...params, limit, offset];
  const { rows } = await db.query(
    `${BASE_SELECT} ${where} ORDER BY v.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    dataParams
  );

  res.json({ success: true, data: rows, pagination: { page, limit, total: countResult.rows[0].total } });
});

const getById = asyncHandler(async (req, res) => {
  const { rows } = await db.query(`${BASE_SELECT} WHERE v.id = $1 AND v.deleted_at IS NULL`, [req.params.id]);
  if (!rows[0]) throw new AppError('Vehicle not found', 404);
  res.json({ success: true, data: rows[0] });
});

const create = asyncHandler(async (req, res) => {
  const {
    transporter_id, vehicle_type_id, registration_number, model, fuel_type,
    insurance_number, insurance_expiry, fitness_number, fitness_expiry,
    permit_number, permit_expiry, pollution_cert_number, pollution_cert_expiry,
  } = req.body;

  if (!transporter_id || !vehicle_type_id || !registration_number) {
    throw new AppError('transporter_id, vehicle_type_id and registration_number are required', 400);
  }

  const { rows } = await db.query(
    `INSERT INTO vehicles (
       transporter_id, vehicle_type_id, registration_number, model, fuel_type,
       insurance_number, insurance_expiry, fitness_number, fitness_expiry,
       permit_number, permit_expiry, pollution_cert_number, pollution_cert_expiry, created_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     RETURNING *`,
    [
      transporter_id, vehicle_type_id, registration_number.toUpperCase().trim(), model || null,
      fuel_type || null, insurance_number || null, insurance_expiry || null, fitness_number || null,
      fitness_expiry || null, permit_number || null, permit_expiry || null,
      pollution_cert_number || null, pollution_cert_expiry || null, req.user?.id || null,
    ]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

const update = asyncHandler(async (req, res) => {
  const {
    vehicle_type_id, model, fuel_type, insurance_number, insurance_expiry,
    fitness_number, fitness_expiry, permit_number, permit_expiry,
    pollution_cert_number, pollution_cert_expiry, is_active,
  } = req.body;

  const { rows } = await db.query(
    `UPDATE vehicles SET
       vehicle_type_id = COALESCE($1, vehicle_type_id),
       model = COALESCE($2, model),
       fuel_type = COALESCE($3, fuel_type),
       insurance_number = COALESCE($4, insurance_number),
       insurance_expiry = COALESCE($5, insurance_expiry),
       fitness_number = COALESCE($6, fitness_number),
       fitness_expiry = COALESCE($7, fitness_expiry),
       permit_number = COALESCE($8, permit_number),
       permit_expiry = COALESCE($9, permit_expiry),
       pollution_cert_number = COALESCE($10, pollution_cert_number),
       pollution_cert_expiry = COALESCE($11, pollution_cert_expiry),
       is_active = COALESCE($12, is_active),
       updated_by = $13
     WHERE id = $14 AND deleted_at IS NULL
     RETURNING *`,
    [
      vehicle_type_id, model, fuel_type, insurance_number, insurance_expiry,
      fitness_number, fitness_expiry, permit_number, permit_expiry,
      pollution_cert_number, pollution_cert_expiry, is_active, req.user?.id || null, req.params.id,
    ]
  );
  if (!rows[0]) throw new AppError('Vehicle not found', 404);
  res.json({ success: true, data: rows[0] });
});

const remove = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `UPDATE vehicles SET deleted_at = now(), deleted_by = $1, is_active = FALSE
     WHERE id = $2 AND deleted_at IS NULL RETURNING id`,
    [req.user?.id || null, req.params.id]
  );
  if (!rows[0]) throw new AppError('Vehicle not found', 404);
  res.json({ success: true, message: 'Vehicle deleted' });
});

module.exports = { list, getById, create, update, remove };
