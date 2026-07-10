import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import api, { errorMessage } from '../api/client';

const EMPTY_FORM = {
  email: '', password: '', company_name: '', legal_name: '', contact_person: '',
  phone: '', website: '', gst_number: '', pan_number: '',
};

export default function Importers() {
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

  async function load(page = pagination.page) {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/importers', { page, limit: pagination.limit, search: search || undefined });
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
      email: row.login_email, password: '', company_name: row.company_name,
      legal_name: row.legal_name || '', contact_person: row.contact_person || '',
      phone: row.phone || '', website: row.website || '',
      gst_number: row.gst_number || '', pan_number: row.pan_number || '',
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
        const { email, password, ...updatable } = form;
        await api.put(`/importers/${editingId}`, updatable);
      } else {
        await api.post('/importers', form);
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
    if (!window.confirm(`Remove ${row.company_name}? This deactivates their login.`)) return;
    try {
      await api.del(`/importers/${row.id}`);
      load();
    } catch (err) {
      alert(errorMessage(err));
    }
  }

  return (
    <Layout title="Importers">
      <DataTable
        loading={loading}
        error={error}
        rows={rows}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search company or contact…"
        pagination={pagination}
        onPageChange={load}
        emptyLabel="No importers yet — add your first one"
        headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add importer</button>}
        columns={[
          { key: 'company_name', label: 'Company' },
          { key: 'contact_person', label: 'Contact' },
          { key: 'gst_number', label: 'GST No.', render: (r) => r.gst_number ? <span className="mono">{r.gst_number}</span> : '—' },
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
          title={editingId ? 'Edit importer' : 'Add importer'}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" form="importer-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          {formError && <div className="form-error">{formError}</div>}
          <form id="importer-form" onSubmit={handleSubmit}>
            {!editingId && (
              <div className="field-row">
                <div className="field"><label>Login email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
                <div className="field"><label>Temporary password</label><input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} /></div>
              </div>
            )}
            <div className="field"><label>Company name</label><input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} required /></div>
            <div className="field-row">
              <div className="field"><label>Legal name</label><input value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} /></div>
              <div className="field"><label>Contact person</label><input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></div>
            </div>
            <div className="field-row">
              <div className="field"><label>Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div className="field"><label>Website</label><input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
            </div>
            <div className="field-row">
              <div className="field"><label>GST number</label><input value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} /></div>
              <div className="field"><label>PAN number</label><input value={form.pan_number} onChange={(e) => setForm({ ...form, pan_number: e.target.value })} /></div>
            </div>
          </form>
        </Modal>
      )}
    </Layout>
  );
}
