import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import api, { errorMessage } from '../api/client';

const EMPTY_FORM = {
  email: '', password: '', employee_code: '', first_name: '', last_name: '',
  gender: '', designation: '', department: '', phone: '',
  country_id: '', state_id: '', city_id: '',
};

export default function Employees() {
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

  async function load(page = pagination.page) {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/employees', { page, limit: pagination.limit, search: search || undefined });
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
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(row) {
    setEditingId(row.id);
    setForm({
      email: row.login_email, password: '', employee_code: row.employee_code,
      first_name: row.first_name, last_name: row.last_name || '', gender: row.gender || '',
      designation: row.designation || '', department: row.department || '', phone: row.phone || '',
      country_id: row.country_id || '', state_id: row.state_id || '', city_id: row.city_id || '',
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
        const { email, password, employee_code, ...updatable } = form;
        await api.put(`/employees/${editingId}`, updatable);
      } else {
        await api.post('/employees', form);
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
      await api.del(`/employees/${row.id}`);
      load();
    } catch (err) {
      alert(errorMessage(err));
    }
  }

  return (
    <Layout title="Employees">
      <DataTable
        loading={loading}
        error={error}
        rows={rows}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name or employee code…"
        pagination={pagination}
        onPageChange={load}
        emptyLabel="No employees yet — add your first one"
        headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add employee</button>}
        columns={[
          { key: 'employee_code', label: 'Code', render: (r) => <span className="manifest-tag">{r.employee_code}</span> },
          { key: 'name', label: 'Name', render: (r) => `${r.first_name} ${r.last_name || ''}`.trim() },
          { key: 'designation', label: 'Designation' },
          { key: 'department', label: 'Department' },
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
          title={editingId ? 'Edit employee' : 'Add employee'}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" form="employee-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          {formError && <div className="form-error">{formError}</div>}
          <form id="employee-form" onSubmit={handleSubmit}>
            {!editingId && (
              <>
                <div className="field-row">
                  <div className="field"><label>Login email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
                  <div className="field"><label>Temporary password</label><input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} /></div>
                </div>
                <div className="field"><label>Employee code</label><input value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} required /></div>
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
            <div className="field-row">
              <div className="field"><label>Designation</label><input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
              <div className="field"><label>Department</label><input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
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
                <select value={form.state_id} onChange={(e) => setForm({ ...form, state_id: e.target.value, city_id: '' })} disabled={!form.country_id}>
                  <option value="">—</option>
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
          </form>
        </Modal>
      )}
    </Layout>
  );
}
