import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import api, { errorMessage } from '../api/client';

const EMPTY_FORM = {
  code: '', name: '', warehouse_type: '', country_id: '', state_id: '', city_id: '',
  address: '', postal_code: '', contact_person: '', phone: '', email: '',
  manager_user_id: '', total_area: '', operational_from: '',
};

export default function Warehouses() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // manager picker
  const [managerQuery, setManagerQuery] = useState('');
  const [managerResults, setManagerResults] = useState([]);
  const [managerLabel, setManagerLabel] = useState('');

  // access modal
  const [accessWarehouse, setAccessWarehouse] = useState(null);
  const [accessList, setAccessList] = useState([]);
  const [accessLoading, setAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState([]);
  const [pickedUser, setPickedUser] = useState(null);
  const [userRoles, setUserRoles] = useState([]);
  const [pickedUserRoleId, setPickedUserRoleId] = useState('');

  async function load(page = pagination.page) {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/warehouses', { page, limit: pagination.limit, search: search || undefined });
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(1); }, [search]);
  useEffect(() => { api.get('/geo/countries').then((r) => setCountries(r.data)); }, []);

  useEffect(() => {
    if (form.country_id) api.get('/geo/states', { country_id: form.country_id }).then((r) => setStates(r.data));
    else setStates([]);
  }, [form.country_id]);

  useEffect(() => {
    if (form.state_id) api.get('/geo/cities', { state_id: form.state_id }).then((r) => setCities(r.data));
    else setCities([]);
  }, [form.state_id]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setManagerQuery(''); setManagerResults([]); setManagerLabel('');
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(row) {
    setEditingId(row.id);
    setForm({
      code: row.code, name: row.name, warehouse_type: row.warehouse_type || '',
      country_id: row.country_id || '', state_id: row.state_id || '', city_id: row.city_id || '',
      address: row.address || '', postal_code: row.postal_code || '', contact_person: row.contact_person || '',
      phone: row.phone || '', email: row.email || '', manager_user_id: row.manager_user_id || '',
      total_area: row.total_area || '', operational_from: row.operational_from ? row.operational_from.slice(0, 10) : '',
    });
    setManagerQuery(''); setManagerResults([]);
    setManagerLabel(row.manager_email || '');
    setFormError('');
    setModalOpen(true);
  }

  async function handleManagerSearch(q) {
    setManagerQuery(q);
    if (!q.trim()) { setManagerResults([]); return; }
    try {
      const res = await api.get('/users/search', { q });
      setManagerResults(res.data);
    } catch (err) { /* ignore */ }
  }

  function pickManager(u) {
    setForm({ ...form, manager_user_id: u.user_id });
    setManagerLabel(`${u.display_name?.trim() || u.email} (${u.email})`);
    setManagerQuery('');
    setManagerResults([]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const payload = { ...form, manager_user_id: form.manager_user_id || null };
      if (editingId) {
        const { code, ...updatable } = payload;
        await api.put(`/warehouses/${editingId}`, updatable);
      } else {
        await api.post('/warehouses', payload);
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
    if (!window.confirm(`Delete warehouse "${row.name}"?`)) return;
    try { await api.del(`/warehouses/${row.id}`); load(); } catch (err) { alert(errorMessage(err)); }
  }

  async function openAccess(row) {
    setAccessWarehouse(row);
    setUserQuery(''); setUserResults([]); setPickedUser(null); setUserRoles([]); setPickedUserRoleId('');
    setAccessError('');
    await loadAccess(row.id);
  }

  async function loadAccess(warehouseId) {
    setAccessLoading(true);
    setAccessError('');
    try {
      const res = await api.get(`/warehouses/${warehouseId}/access`);
      setAccessList(res.data);
    } catch (err) {
      setAccessError(errorMessage(err));
    } finally {
      setAccessLoading(false);
    }
  }

  async function handleUserSearch(q) {
    setUserQuery(q);
    if (!q.trim()) { setUserResults([]); return; }
    try {
      const res = await api.get('/users/search', { q });
      setUserResults(res.data);
    } catch (err) { /* ignore */ }
  }

  // After picking a user we still need to know which role (of the roles
  // they hold) should be scoped to this warehouse.
  async function pickUserForAccess(u) {
    setPickedUser(u);
    setUserQuery(''); setUserResults([]);
    // Offer every WAREHOUSE-scope role; assigning is idempotent so picking
    // one here both grants the role (if the user didn't already hold it)
    // and scopes it to this warehouse in a single flow.
    try {
      const res = await api.get('/roles', { limit: 100, scope_type: 'WAREHOUSE' });
      setUserRoles(res.data);
    } catch (err) {
      setAccessError(errorMessage(err));
    }
  }

  async function handleGrantAccess() {
    if (!pickedUser || !pickedUserRoleId) return;
    try {
      // Ensure the user actually holds this role (assign is idempotent),
      // then scope that user_role to the warehouse.
      const assignRes = await api.post(`/roles/${pickedUserRoleId}/users`, { user_id: pickedUser.user_id });
      await api.post(`/warehouses/${accessWarehouse.id}/access`, { user_role_id: assignRes.data.id });
      setPickedUser(null); setPickedUserRoleId(''); setUserRoles([]);
      loadAccess(accessWarehouse.id);
    } catch (err) {
      setAccessError(errorMessage(err));
    }
  }

  async function handleRevokeAccess(accessId) {
    if (!window.confirm('Revoke this access?')) return;
    try {
      await api.del(`/warehouses/${accessWarehouse.id}/access/${accessId}`);
      loadAccess(accessWarehouse.id);
    } catch (err) {
      setAccessError(errorMessage(err));
    }
  }

  return (
    <Layout title="Warehouses">
      <DataTable
        loading={loading}
        error={error}
        rows={rows}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name or code…"
        pagination={pagination}
        onPageChange={load}
        emptyLabel="No warehouses yet — add your first one"
        headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add warehouse</button>}
        columns={[
          { key: 'code', label: 'Code', render: (r) => <span className="manifest-tag">{r.code}</span> },
          { key: 'name', label: 'Name' },
          { key: 'warehouse_type', label: 'Type' },
          { key: 'manager_email', label: 'Manager' },
          {
            key: 'is_active', label: 'Status',
            render: (r) => <span className={`pill ${r.is_active ? 'active' : 'inactive'}`}>{r.is_active ? 'Active' : 'Inactive'}</span>,
          },
          {
            key: 'actions', label: '',
            render: (r) => (
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => openAccess(r)}>Manage access</button>
                <button className="btn btn-secondary btn-sm" onClick={() => openEdit(r)}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r)}>Delete</button>
              </div>
            ),
          },
        ]}
      />

      {modalOpen && (
        <Modal
          title={editingId ? 'Edit warehouse' : 'Add warehouse'}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" form="warehouse-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          {formError && <div className="form-error">{formError}</div>}
          <form id="warehouse-form" onSubmit={handleSubmit}>
            <div className="field-row">
              {!editingId && <div className="field"><label>Code</label><input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required /></div>}
              <div className="field"><label>Name</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            </div>
            <div className="field-row">
              <div className="field">
                <label>Type</label>
                <select value={form.warehouse_type} onChange={(e) => setForm({ ...form, warehouse_type: e.target.value })}>
                  <option value="">—</option>
                  <option value="OWNED">Owned</option>
                  <option value="RENTED">Rented</option>
                  <option value="BONDED">Bonded</option>
                  <option value="COLD_STORAGE">Cold storage</option>
                </select>
              </div>
              <div className="field"><label>Total area (sq. ft.)</label><input type="number" value={form.total_area} onChange={(e) => setForm({ ...form, total_area: e.target.value })} /></div>
            </div>

            <div className="field-row">
              <div className="field">
                <label>Country</label>
                <select value={form.country_id} onChange={(e) => setForm({ ...form, country_id: e.target.value, state_id: '', city_id: '' })}>
                  <option value="">—</option>
                  {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>State</label>
                <select value={form.state_id} onChange={(e) => setForm({ ...form, state_id: e.target.value, city_id: '' })} required>
                  <option value="" disabled>Select a state</option>
                  {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>
            <div className="field">
              <label>City</label>
              <select value={form.city_id} onChange={(e) => setForm({ ...form, city_id: e.target.value })} disabled={!form.state_id}>
                <option value="">—</option>
                {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field"><label>Address</label><textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
            <div className="field-row">
              <div className="field"><label>Postal code</label><input value={form.postal_code} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} /></div>
              <div className="field"><label>Operational from</label><input type="date" value={form.operational_from} onChange={(e) => setForm({ ...form, operational_from: e.target.value })} /></div>
            </div>

            <div className="field-row">
              <div className="field"><label>Contact person</label><input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></div>
              <div className="field"><label>Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
            <div className="field"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>

            <div className="field">
              <label>Manager</label>
              <input
                placeholder="Search by name or email…"
                value={managerQuery}
                onChange={(e) => handleManagerSearch(e.target.value)}
              />
              {managerLabel && !managerQuery && (
                <div style={{ fontSize: 12.5, color: 'var(--steel)', marginTop: 4 }}>Selected: {managerLabel}</div>
              )}
              {managerResults.length > 0 && (
                <div className="card" style={{ marginTop: 6 }}>
                  {managerResults.map((u) => (
                    <div
                      key={u.user_id}
                      style={{ padding: '6px 10px', cursor: 'pointer', borderBottom: '1px solid var(--line)' }}
                      onClick={() => pickManager(u)}
                    >
                      {u.display_name?.trim() || u.email} <span style={{ color: 'var(--steel)', fontSize: 12 }}>({u.email})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </form>
        </Modal>
      )}

      {accessWarehouse && (
        <Modal title={`Manage access — ${accessWarehouse.name}`} onClose={() => setAccessWarehouse(null)}>
          {accessError && <div className="form-error">{accessError}</div>}

          <div className="field">
            <label>Grant access to a user</label>
            <input
              placeholder="Search by name or email…"
              value={userQuery}
              onChange={(e) => handleUserSearch(e.target.value)}
            />
          </div>
          {userResults.length > 0 && (
            <div className="card" style={{ marginBottom: 12 }}>
              {userResults.map((u) => (
                <div
                  key={u.user_id}
                  style={{ padding: '6px 10px', cursor: 'pointer', borderBottom: '1px solid var(--line)' }}
                  onClick={() => pickUserForAccess(u)}
                >
                  {u.display_name?.trim() || u.email} <span style={{ color: 'var(--steel)', fontSize: 12 }}>({u.email})</span>
                </div>
              ))}
            </div>
          )}
          {pickedUser && (
            <div className="field-row" style={{ marginBottom: 16, alignItems: 'flex-end' }}>
              <div className="field">
                <label>Role for {pickedUser.email}</label>
                <select value={pickedUserRoleId} onChange={(e) => setPickedUserRoleId(e.target.value)}>
                  <option value="">Select a warehouse-scope role…</option>
                  {userRoles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <button className="btn btn-primary btn-sm" disabled={!pickedUserRoleId} onClick={handleGrantAccess}>Grant</button>
            </div>
          )}

          <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>Currently assigned</label>
          {accessLoading ? (
            <div style={{ color: 'var(--steel)' }}>Loading…</div>
          ) : accessList.length === 0 ? (
            <div className="empty-state"><div className="glyph">▭</div>No one has access yet</div>
          ) : (
            <div className="card">
              {accessList.map((a) => (
                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderBottom: '1px solid var(--line)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{a.email}</div>
                    <div style={{ fontSize: 12, color: 'var(--steel)' }}>{a.role_name}</div>
                  </div>
                  <button className="btn btn-danger btn-sm" onClick={() => handleRevokeAccess(a.id)}>Revoke</button>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}
    </Layout>
  );
}
