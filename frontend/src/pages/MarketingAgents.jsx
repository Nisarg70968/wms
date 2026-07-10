import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

const EMPTY_FORM = {
  email: '', password: '', importer_id: '', agent_code: '', first_name: '', last_name: '',
  gender: '', phone: '',
};

export default function MarketingAgents() {
  const { user } = useAuth();
  const isImporter = user.userType === 'Importer';

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [importers, setImporters] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function load(page = pagination.page) {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: pagination.limit, search: search || undefined };
      if (isImporter) params.importer_id = user.profile?.id;
      const res = await api.get('/marketing-agents', params);
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(1); }, [search]);
  useEffect(() => {
    if (!isImporter) api.get('/importers', { limit: 100 }).then((r) => setImporters(r.data));
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, importer_id: isImporter ? user.profile?.id : '' });
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(row) {
    setEditingId(row.id);
    setForm({
      email: row.login_email, password: '', importer_id: row.importer_id, agent_code: row.agent_code,
      first_name: row.first_name, last_name: row.last_name || '', gender: row.gender || '', phone: row.phone || '',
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
        const { email, password, importer_id, agent_code, ...updatable } = form;
        await api.put(`/marketing-agents/${editingId}`, updatable);
      } else {
        await api.post('/marketing-agents', form);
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
    if (!window.confirm(`Remove ${row.first_name} ${row.last_name || ''}? This deactivates their login.`)) return;
    try {
      await api.del(`/marketing-agents/${row.id}`);
      load();
    } catch (err) {
      alert(errorMessage(err));
    }
  }

  return (
    <Layout title="Marketing Agents">
      <DataTable
        loading={loading}
        error={error}
        rows={rows}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name or agent code…"
        pagination={pagination}
        onPageChange={load}
        emptyLabel="No marketing agents yet"
        headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add agent</button>}
        columns={[
          { key: 'agent_code', label: 'Code', render: (r) => <span className="manifest-tag">{r.agent_code}</span> },
          { key: 'name', label: 'Name', render: (r) => `${r.first_name} ${r.last_name || ''}`.trim() },
          ...(isImporter ? [] : [{ key: 'importer_company_name', label: 'Importer' }]),
          { key: 'login_email', label: 'Email' },
          {
            key: 'is_active', label: 'Status',
            render: (r) => <span className={`pill ${r.is_active ? 'active' : 'inactive'}`}>{r.is_active ? 'Active' : 'Inactive'}</span>,
          },
          {
            key: 'actions', label: '',
            render: (r) => (
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => openEdit(r)}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r)}>Remove</button>
              </div>
            ),
          },
        ]}
      />

      {modalOpen && (
        <Modal
          title={editingId ? 'Edit agent' : 'Add agent'}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" form="agent-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          {formError && <div className="form-error">{formError}</div>}
          <form id="agent-form" onSubmit={handleSubmit}>
            {!editingId && (
              <>
                {!isImporter && (
                  <div className="field">
                    <label>Importer</label>
                    <select value={form.importer_id} onChange={(e) => setForm({ ...form, importer_id: e.target.value })} required>
                      <option value="" disabled>Select an importer</option>
                      {importers.map((i) => <option key={i.id} value={i.id}>{i.company_name}</option>)}
                    </select>
                  </div>
                )}
                <div className="field-row">
                  <div className="field"><label>Login email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
                  <div className="field"><label>Temporary password</label><input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} /></div>
                </div>
                <div className="field"><label>Agent code</label><input value={form.agent_code} onChange={(e) => setForm({ ...form, agent_code: e.target.value })} required /></div>
              </>
            )}
            <div className="field-row">
              <div className="field"><label>First name</label><input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required /></div>
              <div className="field"><label>Last name</label><input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
            </div>
            <div className="field-row">
              <div className="field">
                <label>Gender</label>
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="">—</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div className="field"><label>Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
          </form>
        </Modal>
      )}
    </Layout>
  );
}
