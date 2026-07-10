import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import api, { errorMessage } from '../api/client';

const EMPTY_FORM = { code: '', name: '', description: '', scope_type: 'GLOBAL', priority: 0 };

export default function Roles() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // "Manage users" modal state
  const [accessRole, setAccessRole] = useState(null); // the role row being managed
  const [assignedUsers, setAssignedUsers] = useState([]);
  const [accessLoading, setAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState([]);
  const [searching, setSearching] = useState(false);

  async function load(page = pagination.page) {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/roles', { page, limit: pagination.limit, search: search || undefined });
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(1); }, [search]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(row) {
    setEditingId(row.id);
    setForm({
      code: row.code, name: row.name, description: row.description || '',
      scope_type: row.scope_type, priority: row.priority,
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editingId) {
        const { code, ...updatable } = form;
        await api.put(`/roles/${editingId}`, updatable);
      } else {
        await api.post('/roles', form);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(row) {
    if (row.is_system_role) return;
    if (!window.confirm(`Delete role "${row.name}"?`)) return;
    try {
      await api.del(`/roles/${row.id}`);
      load();
    } catch (err) {
      alert(errorMessage(err));
    }
  }

  async function openAccess(row) {
    setAccessRole(row);
    setUserQuery('');
    setUserResults([]);
    setAccessError('');
    await loadAssignedUsers(row.id);
  }

  async function loadAssignedUsers(roleId) {
    setAccessLoading(true);
    setAccessError('');
    try {
      const res = await api.get(`/roles/${roleId}/users`);
      setAssignedUsers(res.data);
    } catch (err) {
      setAccessError(errorMessage(err));
    } finally {
      setAccessLoading(false);
    }
  }

  async function handleUserSearch(q) {
    setUserQuery(q);
    if (!q.trim()) { setUserResults([]); return; }
    setSearching(true);
    try {
      const res = await api.get('/users/search', { q });
      setUserResults(res.data);
    } catch (err) {
      // silent - search box stays usable
    } finally {
      setSearching(false);
    }
  }

  async function handleAssign(userId) {
    try {
      await api.post(`/roles/${accessRole.id}/users`, { user_id: userId });
      setUserQuery('');
      setUserResults([]);
      loadAssignedUsers(accessRole.id);
    } catch (err) {
      setAccessError(errorMessage(err));
    }
  }

  async function handleRevoke(userRoleId) {
    if (!window.confirm('Revoke this role from the user?')) return;
    try {
      await api.del(`/roles/${accessRole.id}/users/${userRoleId}`);
      loadAssignedUsers(accessRole.id);
    } catch (err) {
      setAccessError(errorMessage(err));
    }
  }

  return (
    <Layout title="Roles">
      <DataTable
        loading={loading}
        error={error}
        rows={rows}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name or code…"
        pagination={pagination}
        onPageChange={load}
        emptyLabel="No roles yet — add your first one"
        headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add role</button>}
        columns={[
          {
            key: 'code', label: 'Code',
            render: (r) => (
              <span className="manifest-tag">
                {r.code} {r.is_system_role && <span className="pill inactive" style={{ marginLeft: 6 }}>System</span>}
              </span>
            ),
          },
          { key: 'name', label: 'Name' },
          { key: 'scope_type', label: 'Scope' },
          { key: 'priority', label: 'Priority' },
          {
            key: 'is_active', label: 'Status',
            render: (r) => <span className={`pill ${r.is_active ? 'active' : 'inactive'}`}>{r.is_active ? 'Active' : 'Inactive'}</span>,
          },
          {
            key: 'actions', label: '',
            render: (r) => (
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => openAccess(r)}>Manage users</button>
                {!r.is_system_role && <button className="btn btn-secondary btn-sm" onClick={() => openEdit(r)}>Edit</button>}
                {!r.is_system_role && <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r)}>Delete</button>}
              </div>
            ),
          },
        ]}
      />

      {modalOpen && (
        <Modal
          title={editingId ? 'Edit role' : 'Add role'}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" form="role-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          {formError && <div className="form-error">{formError}</div>}
          <form id="role-form" onSubmit={handleSubmit}>
            {!editingId && (
              <div className="field">
                <label>Code</label>
                <input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s+/g, '_') })}
                  required
                />
              </div>
            )}
            <div className="field"><label>Name</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div className="field"><label>Description</label><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="field-row">
              <div className="field">
                <label>Scope</label>
                <select value={form.scope_type} onChange={(e) => setForm({ ...form, scope_type: e.target.value })}>
                  <option value="GLOBAL">Global</option>
                  <option value="WAREHOUSE">Warehouse</option>
                </select>
              </div>
              <div className="field"><label>Priority</label><input type="number" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} /></div>
            </div>
          </form>
        </Modal>
      )}

      {accessRole && (
        <Modal title={`Manage users — ${accessRole.name}`} onClose={() => setAccessRole(null)}>
          {accessError && <div className="form-error">{accessError}</div>}

          <div className="field">
            <label>Assign a user</label>
            <input
              placeholder="Search by name or email…"
              value={userQuery}
              onChange={(e) => handleUserSearch(e.target.value)}
            />
          </div>
          {searching && <div style={{ color: 'var(--steel)', fontSize: 13 }}>Searching…</div>}
          {userResults.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              {userResults.map((u) => (
                <div key={u.user_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderBottom: '1px solid var(--line)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{u.display_name?.trim() || u.email}</div>
                    <div style={{ fontSize: 12, color: 'var(--steel)' }}>{u.email} · {u.user_type}</div>
                  </div>
                  <button className="btn btn-primary btn-sm" onClick={() => handleAssign(u.user_id)}>Assign</button>
                </div>
              ))}
            </div>
          )}

          <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>Currently assigned</label>
          {accessLoading ? (
            <div style={{ color: 'var(--steel)' }}>Loading…</div>
          ) : assignedUsers.length === 0 ? (
            <div className="empty-state"><div className="glyph">▭</div>No users hold this role yet</div>
          ) : (
            <div className="card">
              {assignedUsers.map((u) => (
                <div key={u.user_role_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderBottom: '1px solid var(--line)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{u.email}</div>
                    <div style={{ fontSize: 12, color: 'var(--steel)' }}>{u.user_type}</div>
                  </div>
                  <button className="btn btn-danger btn-sm" onClick={() => handleRevoke(u.user_role_id)}>Revoke</button>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}
    </Layout>
  );
}
