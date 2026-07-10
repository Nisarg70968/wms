import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import api, { errorMessage } from '../api/client';

const TABS = [
  { key: 'modules', label: 'Modules' },
  { key: 'actions', label: 'Actions' },
  { key: 'permissions', label: 'Permissions' },
  { key: 'matrix', label: 'Role Matrix' },
];

export default function Permissions() {
  const [tab, setTab] = useState('modules');

  const [modules, setModules] = useState([]);
  const [actions, setActions] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Role matrix state
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [matrix, setMatrix] = useState([]);
  const [matrixLoading, setMatrixLoading] = useState(false);
  const [matrixError, setMatrixError] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [m, a, p, r] = await Promise.all([
        api.get('/modules'),
        api.get('/permissions/actions'),
        api.get('/permissions'),
        api.get('/roles', { limit: 100 }),
      ]);
      setModules(m.data);
      setActions(a.data);
      setPermissions(p.data);
      setRoles(r.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAll(); }, []);

  async function loadMatrix(roleId) {
    if (!roleId) { setMatrix([]); return; }
    setMatrixLoading(true);
    setMatrixError('');
    try {
      const res = await api.get(`/permissions/roles/${roleId}/matrix`);
      setMatrix(res.data);
    } catch (err) {
      setMatrixError(errorMessage(err));
    } finally {
      setMatrixLoading(false);
    }
  }

  function handleRoleSelect(roleId) {
    setSelectedRoleId(roleId);
    loadMatrix(roleId);
  }

  async function toggleMatrixCell(permissionId, currentlyAllowed) {
    // optimistic update
    setMatrix((prev) => prev.map((row) => row.permission_id === permissionId ? { ...row, is_allowed: !currentlyAllowed } : row));
    try {
      await api.post(`/permissions/roles/${selectedRoleId}/matrix`, {
        permission_id: permissionId,
        is_allowed: !currentlyAllowed,
      });
    } catch (err) {
      setMatrixError(errorMessage(err));
      loadMatrix(selectedRoleId); // revert on failure
    }
  }

  function openCreate() {
    setFormError('');
    if (tab === 'modules') setForm({ name: '', description: '', parent_module_id: '', route: '', icon: '', sort_order: 0 });
    if (tab === 'actions') setForm({ name: '', description: '', sort_order: 0 });
    if (tab === 'permissions') setForm({ module_id: modules[0]?.id || '', action_id: actions[0]?.id || '', name: '', description: '' });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (tab === 'modules') await api.post('/modules', { ...form, parent_module_id: form.parent_module_id || null });
      if (tab === 'actions') await api.post('/permissions/actions', form);
      if (tab === 'permissions') await api.post('/permissions', form);
      setModalOpen(false);
      loadAll();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteModule(row) {
    if (!window.confirm(`Delete module "${row.name}"?`)) return;
    try { await api.del(`/modules/${row.id}`); loadAll(); } catch (err) { alert(errorMessage(err)); }
  }
  async function handleDeleteAction(row) {
    if (!window.confirm(`Delete action "${row.name}"?`)) return;
    try { await api.del(`/permissions/actions/${row.id}`); loadAll(); } catch (err) { alert(errorMessage(err)); }
  }
  async function handleDeletePermission(row) {
    if (!window.confirm(`Delete permission "${row.name}"?`)) return;
    try { await api.del(`/permissions/${row.id}`); loadAll(); } catch (err) { alert(errorMessage(err)); }
  }

  // Group matrix rows by module for display
  const groupedMatrix = matrix.reduce((acc, row) => {
    acc[row.module_id] = acc[row.module_id] || { module_name: row.module_name, items: [] };
    acc[row.module_id].items.push(row);
    return acc;
  }, {});

  return (
    <Layout title="Permissions">
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`btn btn-sm ${tab === t.key ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'modules' && (
        <DataTable
          loading={loading}
          error={error}
          rows={modules}
          emptyLabel="No modules defined yet"
          headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add module</button>}
          columns={[
            { key: 'name', label: 'Name' },
            { key: 'route', label: 'Route' },
            { key: 'parent_module_id', label: 'Parent', render: (r) => modules.find((m) => m.id === r.parent_module_id)?.name || '—' },
            { key: 'sort_order', label: 'Sort' },
            {
              key: 'actions', label: '',
              render: (r) => <button className="btn btn-danger btn-sm" onClick={() => handleDeleteModule(r)}>Delete</button>,
            },
          ]}
        />
      )}

      {tab === 'actions' && (
        <DataTable
          loading={loading}
          error={error}
          rows={actions}
          emptyLabel="No permission actions defined yet"
          headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add action</button>}
          columns={[
            { key: 'name', label: 'Name', render: (r) => <span className="manifest-tag">{r.name}</span> },
            { key: 'description', label: 'Description' },
            { key: 'sort_order', label: 'Sort' },
            {
              key: 'actions', label: '',
              render: (r) => <button className="btn btn-danger btn-sm" onClick={() => handleDeleteAction(r)}>Delete</button>,
            },
          ]}
        />
      )}

      {tab === 'permissions' && (
        <DataTable
          loading={loading}
          error={error}
          rows={permissions}
          emptyLabel="No permissions defined yet"
          headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add permission</button>}
          columns={[
            { key: 'name', label: 'Name' },
            { key: 'module_name', label: 'Module' },
            { key: 'action_name', label: 'Action' },
            {
              key: 'actions', label: '',
              render: (r) => <button className="btn btn-danger btn-sm" onClick={() => handleDeletePermission(r)}>Delete</button>,
            },
          ]}
        />
      )}

      {tab === 'matrix' && (
        <div className="card">
          <div className="card-header">
            <div className="field" style={{ maxWidth: 320, marginBottom: 0 }}>
              <select value={selectedRoleId} onChange={(e) => handleRoleSelect(e.target.value)}>
                <option value="">Select a role…</option>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
          </div>

          <div className="card-body">
            {matrixError && <div className="form-error">{matrixError}</div>}
            {!selectedRoleId && <div className="empty-state"><div className="glyph">▭</div>Select a role to view its permissions</div>}
            {selectedRoleId && matrixLoading && <div style={{ color: 'var(--steel)' }}>Loading…</div>}
            {selectedRoleId && !matrixLoading && Object.values(groupedMatrix).map((group) => (
              <div key={group.module_name} style={{ marginBottom: 20 }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>{group.module_name}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  {group.items.map((item) => (
                    <label key={item.permission_id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5 }}>
                      <input
                        type="checkbox"
                        checked={item.is_allowed}
                        onChange={() => toggleMatrixCell(item.permission_id, item.is_allowed)}
                      />
                      {item.action_name}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {modalOpen && (
        <Modal
          title={`Add ${tab.slice(0, -1)}`}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" form="perm-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          {formError && <div className="form-error">{formError}</div>}
          <form id="perm-form" onSubmit={handleSubmit}>
            {tab === 'modules' && (
              <>
                <div className="field"><label>Name</label><input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                <div className="field"><label>Description</label><textarea rows={2} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
                <div className="field-row">
                  <div className="field"><label>Route</label><input value={form.route || ''} onChange={(e) => setForm({ ...form, route: e.target.value })} placeholder="/warehouses" /></div>
                  <div className="field"><label>Sort order</label><input type="number" value={form.sort_order || 0} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} /></div>
                </div>
                <div className="field">
                  <label>Parent module</label>
                  <select value={form.parent_module_id || ''} onChange={(e) => setForm({ ...form, parent_module_id: e.target.value })}>
                    <option value="">— none (top level) —</option>
                    {modules.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
              </>
            )}
            {tab === 'actions' && (
              <>
                <div className="field"><label>Name</label><input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value.toUpperCase() })} required /></div>
                <div className="field"><label>Description</label><textarea rows={2} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
                <div className="field"><label>Sort order</label><input type="number" value={form.sort_order || 0} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} /></div>
              </>
            )}
            {tab === 'permissions' && (
              <>
                <div className="field-row">
                  <div className="field">
                    <label>Module</label>
                    <select value={form.module_id || ''} onChange={(e) => setForm({ ...form, module_id: e.target.value })} required>
                      <option value="" disabled>Select a module</option>
                      {modules.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label>Action</label>
                    <select value={form.action_id || ''} onChange={(e) => setForm({ ...form, action_id: e.target.value })} required>
                      <option value="" disabled>Select an action</option>
                      {actions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="field"><label>Name</label><input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                <div className="field"><label>Description</label><textarea rows={2} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
              </>
            )}
          </form>
        </Modal>
      )}
    </Layout>
  );
}
