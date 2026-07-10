import React from 'react';

/**
 * columns: [{ key, label, render?(row) }]
 * pagination: { page, limit, total }
 */
export default function DataTable({
  columns,
  rows,
  loading,
  error,
  search,
  onSearchChange,
  searchPlaceholder = 'Search…',
  pagination,
  onPageChange,
  headerActions,
  emptyLabel = 'No records yet',
}) {
  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.total / pagination.limit)) : 1;

  return (
    <div className="card">
      <div className="card-header">
        {onSearchChange ? (
          <input
            className="search-input"
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        ) : <span />}
        <div style={{ display: 'flex', gap: 8 }}>{headerActions}</div>
      </div>

      {error && <div style={{ padding: 16 }}><div className="form-error">{error}</div></div>}

      {!error && (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={columns.length} style={{ textAlign: 'center', padding: 24, color: 'var(--steel)' }}>Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length}>
                    <div className="empty-state">
                      <div className="glyph">▭</div>
                      {emptyLabel}
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    {columns.map((c) => (
                      <td key={c.key}>{c.render ? c.render(row) : row[c.key] ?? '—'}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {pagination && !error && (
        <div className="pagination">
          <span>
            Page {pagination.page} of {totalPages} · {pagination.total} record{pagination.total === 1 ? '' : 's'}
          </span>
          <button
            className="btn btn-secondary btn-sm"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange(pagination.page - 1)}
          >
            Prev
          </button>
          <button
            className="btn btn-secondary btn-sm"
            disabled={pagination.page >= totalPages}
            onClick={() => onPageChange(pagination.page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
