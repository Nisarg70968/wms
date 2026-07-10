const db = require('../db/pool');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Searches across the three profile tables so admin screens (role
 * assignment, warehouse manager picker, ...) can find "a user" without
 * knowing which user_type they belong to. Returns a flat, displayable list.
 * Query: ?q=search-term (matches email or name), limit optional (default 10).
 */
const search = asyncHandler(async (req, res) => {
  const q = (req.query.q || '').trim();
  const limit = Math.min(parseInt(req.query.limit, 10) || 10, 25);

  if (!q) {
    return res.json({ success: true, data: [] });
  }

  const like = `%${q}%`;
  const { rows } = await db.query(
    `SELECT * FROM (
       SELECT u.id AS user_id, u.email, ut.name AS user_type,
              e.first_name || ' ' || COALESCE(e.last_name, '') AS display_name
       FROM users u
       JOIN user_types ut ON ut.id = u.user_type_id
       JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       WHERE u.deleted_at IS NULL

       UNION ALL

       SELECT u.id AS user_id, u.email, ut.name AS user_type,
              i.company_name AS display_name
       FROM users u
       JOIN user_types ut ON ut.id = u.user_type_id
       JOIN importers i ON i.user_id = u.id AND i.deleted_at IS NULL
       WHERE u.deleted_at IS NULL

       UNION ALL

       SELECT u.id AS user_id, u.email, ut.name AS user_type,
              m.first_name || ' ' || COALESCE(m.last_name, '') AS display_name
       FROM users u
       JOIN user_types ut ON ut.id = u.user_type_id
       JOIN marketing_agents m ON m.user_id = u.id AND m.deleted_at IS NULL
       WHERE u.deleted_at IS NULL
     ) AS people
     WHERE people.email ILIKE $1 OR people.display_name ILIKE $1
     ORDER BY people.display_name
     LIMIT $2`,
    [like, limit]
  );

  res.json({ success: true, data: rows });
});

module.exports = { search };
