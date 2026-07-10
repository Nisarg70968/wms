const db = require('../db/pool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { hashPassword } = require('../utils/password');
const { parsePagination } = require('../utils/pagination');

const BASE_SELECT = `
  SELECT a.*, u.email AS login_email, u.is_active AS login_is_active,
         i.company_name AS importer_company_name
  FROM marketing_agents a
  JOIN users u ON u.id = a.user_id
  JOIN importers i ON i.id = a.importer_id
`;

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req);
  const { search, importer_id, is_active } = req.query;

  const params = [];
  const clauses = ['a.deleted_at IS NULL'];

  if (search) {
    params.push(`%${search}%`);
    clauses.push(`(a.first_name ILIKE $${params.length} OR a.last_name ILIKE $${params.length} OR a.agent_code ILIKE $${params.length})`);
  }
  if (importer_id) {
    params.push(importer_id);
    clauses.push(`a.importer_id = $${params.length}`);
  }
  if (is_active !== undefined) {
    params.push(is_active === 'true');
    clauses.push(`a.is_active = $${params.length}`);
  }
  const where = `WHERE ${clauses.join(' AND ')}`;

  const countResult = await db.query(`SELECT COUNT(*)::int AS total FROM marketing_agents a ${where}`, params);
  const { rows } = await db.query(
    `${BASE_SELECT} ${where} ORDER BY a.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  res.json({ success: true, data: rows, pagination: { page, limit, total: countResult.rows[0].total } });
});

const getById = asyncHandler(async (req, res) => {
  const { rows } = await db.query(`${BASE_SELECT} WHERE a.id = $1 AND a.deleted_at IS NULL`, [req.params.id]);
  if (!rows[0]) throw new AppError('Marketing agent not found', 404);
  res.json({ success: true, data: rows[0] });
});

const create = asyncHandler(async (req, res) => {
  const {
    email, password, importer_id, agent_code, first_name, last_name, gender,
    phone, alternate_phone, address, country_id, state_id, city_id,
    postal_code, marketing_area,
  } = req.body;

  if (!email || !password || !importer_id || !agent_code || !first_name) {
    throw new AppError('email, password, importer_id, agent_code and first_name are required', 400);
  }

  const result = await db.withTransaction(async (client) => {
    const { rows: typeRows } = await client.query(
      `SELECT id FROM user_types WHERE name = 'Marketing Agent' AND deleted_at IS NULL LIMIT 1`
    );
    if (!typeRows[0]) {
      throw new AppError("Seed data missing: user_types row for 'Marketing Agent' not found", 500);
    }

    const { rows: importerRows } = await client.query(
      `SELECT id FROM importers WHERE id = $1 AND deleted_at IS NULL`,
      [importer_id]
    );
    if (!importerRows[0]) {
      throw new AppError('importer_id does not reference an existing importer', 400);
    }

    const passwordHash = await hashPassword(password);
    const { rows: userRows } = await client.query(
      `INSERT INTO users (user_type_id, email, password_hash, must_change_password, created_by)
       VALUES ($1, $2, $3, TRUE, $4) RETURNING id`,
      [typeRows[0].id, email.toLowerCase().trim(), passwordHash, req.user?.id || null]
    );
    const userId = userRows[0].id;

    const { rows: agentRows } = await client.query(
      `INSERT INTO marketing_agents (
         user_id, importer_id, agent_code, first_name, last_name, gender,
         email, phone, alternate_phone, address, country_id, state_id,
         city_id, postal_code, marketing_area, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       RETURNING *`,
      [
        userId, importer_id, agent_code, first_name, last_name || null,
        gender || null, email.toLowerCase().trim(), phone || null,
        alternate_phone || null, address || null, country_id || null,
        state_id || null, city_id || null, postal_code || null,
        marketing_area ? JSON.stringify(marketing_area) : null, req.user?.id || null,
      ]
    );
    return agentRows[0];
  });

  res.status(201).json({ success: true, data: result });
});

const update = asyncHandler(async (req, res) => {
  const {
    first_name, last_name, gender, phone, alternate_phone, address,
    country_id, state_id, city_id, postal_code, marketing_area, is_active,
  } = req.body;

  const { rows } = await db.query(
    `UPDATE marketing_agents SET
       first_name = COALESCE($1, first_name),
       last_name = COALESCE($2, last_name),
       gender = COALESCE($3, gender),
       phone = COALESCE($4, phone),
       alternate_phone = COALESCE($5, alternate_phone),
       address = COALESCE($6, address),
       country_id = COALESCE($7, country_id),
       state_id = COALESCE($8, state_id),
       city_id = COALESCE($9, city_id),
       postal_code = COALESCE($10, postal_code),
       marketing_area = COALESCE($11, marketing_area),
       is_active = COALESCE($12, is_active),
       updated_by = $13
     WHERE id = $14 AND deleted_at IS NULL
     RETURNING *`,
    [
      first_name, last_name, gender, phone, alternate_phone, address,
      country_id, state_id, city_id, postal_code,
      marketing_area ? JSON.stringify(marketing_area) : null,
      is_active, req.user?.id || null, req.params.id,
    ]
  );
  if (!rows[0]) throw new AppError('Marketing agent not found', 404);
  res.json({ success: true, data: rows[0] });
});

const remove = asyncHandler(async (req, res) => {
  await db.withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE marketing_agents SET deleted_at = now(), deleted_by = $1, is_active = FALSE
       WHERE id = $2 AND deleted_at IS NULL RETURNING user_id`,
      [req.user?.id || null, req.params.id]
    );
    if (!rows[0]) throw new AppError('Marketing agent not found', 404);
    await client.query(`UPDATE users SET is_active = FALSE, updated_by = $1 WHERE id = $2`, [
      req.user?.id || null,
      rows[0].user_id,
    ]);
  });
  res.json({ success: true, message: 'Marketing agent deleted' });
});

module.exports = { list, getById, create, update, remove };
