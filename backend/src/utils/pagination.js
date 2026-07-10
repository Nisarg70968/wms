/**
 * Reads ?page=&limit=&sort=&order= from a request and returns safe values.
 * limit is capped at 100 to avoid accidental full-table dumps.
 */
function parsePagination(req, { defaultLimit = 20, maxLimit = 100 } = {}) {
  let page = parseInt(req.query.page, 10);
  let limit = parseInt(req.query.limit, 10);

  if (!Number.isFinite(page) || page < 1) page = 1;
  if (!Number.isFinite(limit) || limit < 1) limit = defaultLimit;
  if (limit > maxLimit) limit = maxLimit;

  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

module.exports = { parsePagination };
