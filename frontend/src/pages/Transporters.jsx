import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import api, { errorMessage } from '../api/client';

const TABS = [
  { key: 'transporters', label: 'Transporters' },
  { key: 'vehicle_types', label: 'Vehicle Types' },
  { key: 'vehicles', label: 'Vehicles' },
];

const EMPTY_TRANSPORTER = {
  code: '', name: '', company_name: '', contact_person: '', email: '', phone: '',
  gst_number: '', pan_number: '', address: '', country_id: '', state_id: '', city_id: '', postal_code: '',
};
const EMPTY_VEHICLE_TYPE = { name: '', description: '', min_capacity: '', max_capacity: '' };
const EMPTY_VEHICLE = { transporter_id: '', vehicle_type_id: '', registration_number: '', model: '', fuel_type: '' };

export default function Transporters() {
  const [tab, setTab] = useState('transporters');

  const [transporters, setTransporters] = useState([]);
  const [transportersPagination, setTransportersPagination] = useState({ page: 1, limit: 10, total: 0 });
  const [vehicleTypes, setVehicleTypes] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [vehiclesPagination, setVehiclesPagination] = useState({ page: 1, limit: 10, total: 0 });

  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadTransporters(page = transportersPagination.page) {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/transporters', { page, limit: transportersPagination.limit, search: search || undefined });
      setTransporters(res.data);
      setTransportersPagination(res.pagination);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function loadVehicleTypes() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/vehicle-types');
      setVehicleTypes(res.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function loadVehicles(page = vehiclesPagination.page) {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/vehicles', { page, limit: vehiclesPagination.limit, search: search || undefined });
      setVehicles(res.data);
      setVehiclesPagination(res.pagination);
      if (vehicleTypes.length === 0) {
        const vt = await api.get('/vehicle-types');
        setVehicleTypes(vt.data);
      }
      if (transporters.length === 0) {
        const t = await api.get('/transporters', { limit: 100 });
        setTransporters(t.data);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setSearch('');
    if (tab === 'transporters') loadTransporters(1);
    if (tab === 'vehicle_types') loadVehicleTypes();
    if (tab === 'vehicles') loadVehicles(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    if (tab === 'transporters') loadTransporters(1);
    if (tab === 'vehicles') loadVehicles(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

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
    setFormError('');
    if (tab === 'transporters') setForm(EMPTY_TRANSPORTER);
    if (tab === 'vehicle_types') setForm(EMPTY_VEHICLE_TYPE);
    if (tab === 'vehicles') setForm({ ...EMPTY_VEHICLE, transporter_id: transporters[0]?.id || '', vehicle_type_id: vehicleTypes[0]?.id || '' });
    setModalOpen(true);
  }

  function openEdit(row) {
    setEditingId(row.id);
    setFormError('');
    if (tab === 'transporters') {
      setForm({
        code: row.code, name: row.name, company_name: row.company_name || '', contact_person: row.contact_person || '',
        email: row.email || '', phone: row.phone || '', gst_number: row.gst_number || '', pan_number: row.pan_number || '',
        address: row.address || '', country_id: row.country_id || '', state_id: row.state_id || '',
        city_id: row.city_id || '', postal_code: row.postal_code || '',
      });
    }
    if (tab === 'vehicle_types') {
      setForm({ name: row.name, description: row.description || '', min_capacity: row.min_capacity || '', max_capacity: row.max_capacity || '' });
    }
    if (tab === 'vehicles') {
      setForm({
        transporter_id: row.transporter_id, vehicle_type_id: row.vehicle_type_id,
        registration_number: row.registration_number, model: row.model || '', fuel_type: row.fuel_type || '',
        insurance_number: row.insurance_number || '', insurance_expiry: row.insurance_expiry ? row.insurance_expiry.slice(0, 10) : '',
        fitness_number: row.fitness_number || '', fitness_expiry: row.fitness_expiry ? row.fitness_expiry.slice(0, 10) : '',
        permit_number: row.permit_number || '', permit_expiry: row.permit_expiry ? row.permit_expiry.slice(0, 10) : '',
      });
    }
    setModalOpen(true);
  }

  function reload() {
    if (tab === 'transporters') loadTransporters();
    if (tab === 'vehicle_types') loadVehicleTypes();
    if (tab === 'vehicles') loadVehicles();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (tab === 'transporters') {
        if (editingId) { const { code, ...updatable } = form; await api.put(`/transporters/${editingId}`, updatable); }
        else await api.post('/transporters', form);
      }
      if (tab === 'vehicle_types') {
        if (editingId) await api.put(`/vehicle-types/${editingId}`, form);
        else await api.post('/vehicle-types', form);
      }
      if (tab === 'vehicles') {
        if (editingId) { const { transporter_id, registration_number, ...updatable } = form; await api.put(`/vehicles/${editingId}`, updatable); }
        else await api.post('/vehicles', form);
      }
      setModalOpen(false);
      reload();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(row) {
    if (!window.confirm(`Delete this record?`)) return;
    try {
      if (tab === 'transporters') await api.del(`/transporters/${row.id}`);
      if (tab === 'vehicle_types') await api.del(`/vehicle-types/${row.id}`);
      if (tab === 'vehicles') await api.del(`/vehicles/${row.id}`);
      reload();
    } catch (err) {
      alert(errorMessage(err));
    }
  }

  return (
    <Layout title="Transporters">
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

      {tab === 'transporters' && (
        <DataTable
          loading={loading}
          error={error}
          rows={transporters}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search name, code or company…"
          pagination={transportersPagination}
          onPageChange={loadTransporters}
          emptyLabel="No transporters yet — add your first one"
          headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add transporter</button>}
          columns={[
            { key: 'code', label: 'Code', render: (r) => <span className="manifest-tag">{r.code}</span> },
            { key: 'name', label: 'Name' },
            { key: 'company_name', label: 'Company' },
            { key: 'phone', label: 'Phone' },
            {
              key: 'is_active', label: 'Status',
              render: (r) => <span className={`pill ${r.is_active ? 'active' : 'inactive'}`}>{r.is_active ? 'Active' : 'Inactive'}</span>,
            },
            {
              key: 'actions', label: '',
              render: (r) => (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => openEdit(r)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r)}>Delete</button>
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === 'vehicle_types' && (
        <DataTable
          loading={loading}
          error={error}
          rows={vehicleTypes}
          emptyLabel="No vehicle types yet — add your first one"
          headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add vehicle type</button>}
          columns={[
            { key: 'name', label: 'Name', render: (r) => <span className="manifest-tag">{r.name}</span> },
            { key: 'min_capacity', label: 'Min capacity' },
            { key: 'max_capacity', label: 'Max capacity' },
            {
              key: 'actions', label: '',
              render: (r) => (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => openEdit(r)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r)}>Delete</button>
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === 'vehicles' && (
        <DataTable
          loading={loading}
          error={error}
          rows={vehicles}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search registration or model…"
          pagination={vehiclesPagination}
          onPageChange={loadVehicles}
          emptyLabel="No vehicles yet — add your first one"
          headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add vehicle</button>}
          columns={[
            { key: 'registration_number', label: 'Registration', render: (r) => <span className="manifest-tag">{r.registration_number}</span> },
            { key: 'transporter_name', label: 'Transporter' },
            { key: 'vehicle_type_name', label: 'Type' },
            { key: 'model', label: 'Model' },
            {
              key: 'is_active', label: 'Status',
              render: (r) => <span className={`pill ${r.is_active ? 'active' : 'inactive'}`}>{r.is_active ? 'Active' : 'Inactive'}</span>,
            },
            {
              key: 'actions', label: '',
              render: (r) => (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => openEdit(r)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r)}>Delete</button>
                </div>
              ),
            },
          ]}
        />
      )}

      {modalOpen && (
        <Modal
          title={`${editingId ? 'Edit' : 'Add'} ${tab === 'vehicle_types' ? 'vehicle type' : tab.slice(0, -1)}`}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" form="transporter-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          {formError && <div className="form-error">{formError}</div>}
          <form id="transporter-form" onSubmit={handleSubmit}>
            {tab === 'transporters' && (
              <>
                <div className="field-row">
                  {!editingId && <div className="field"><label>Code</label><input value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required /></div>}
                  <div className="field"><label>Name</label><input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                </div>
                <div className="field"><label>Company name</label><input value={form.company_name || ''} onChange={(e) => setForm({ ...form, company_name: e.target.value })} /></div>
                <div className="field-row">
                  <div className="field"><label>Contact person</label><input value={form.contact_person || ''} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></div>
                  <div className="field"><label>Phone</label><input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                </div>
                <div className="field"><label>Email</label><input type="email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                <div className="field-row">
                  <div className="field"><label>GST number</label><input value={form.gst_number || ''} onChange={(e) => setForm({ ...form, gst_number: e.target.value.toUpperCase() })} /></div>
                  <div className="field"><label>PAN number</label><input value={form.pan_number || ''} onChange={(e) => setForm({ ...form, pan_number: e.target.value.toUpperCase() })} /></div>
                </div>
                <div className="field"><label>Address</label><textarea rows={2} value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
                <div className="field-row">
                  <div className="field">
                    <label>Country</label>
                    <select value={form.country_id || ''} onChange={(e) => setForm({ ...form, country_id: e.target.value, state_id: '', city_id: '' })}>
                      <option value="">—</option>
                      {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label>State</label>
                    <select value={form.state_id || ''} onChange={(e) => setForm({ ...form, state_id: e.target.value, city_id: '' })} required>
                      <option value="" disabled>Select a state</option>
                      {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="field-row">
                  <div className="field">
                    <label>City</label>
                    <select value={form.city_id || ''} onChange={(e) => setForm({ ...form, city_id: e.target.value })} disabled={!form.state_id}>
                      <option value="">—</option>
                      {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="field"><label>Postal code</label><input value={form.postal_code || ''} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} /></div>
                </div>
              </>
            )}

            {tab === 'vehicle_types' && (
              <>
                <div className="field"><label>Name</label><input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                <div className="field"><label>Description</label><textarea rows={2} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
                <div className="field-row">
                  <div className="field"><label>Min capacity</label><input type="number" step="0.01" value={form.min_capacity || ''} onChange={(e) => setForm({ ...form, min_capacity: e.target.value })} /></div>
                  <div className="field"><label>Max capacity</label><input type="number" step="0.01" value={form.max_capacity || ''} onChange={(e) => setForm({ ...form, max_capacity: e.target.value })} /></div>
                </div>
              </>
            )}

            {tab === 'vehicles' && (
              <>
                <div className="field-row">
                  <div className="field">
                    <label>Transporter</label>
                    <select value={form.transporter_id || ''} onChange={(e) => setForm({ ...form, transporter_id: e.target.value })} required disabled={!!editingId}>
                      <option value="" disabled>Select a transporter</option>
                      {transporters.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label>Vehicle type</label>
                    <select value={form.vehicle_type_id || ''} onChange={(e) => setForm({ ...form, vehicle_type_id: e.target.value })} required>
                      <option value="" disabled>Select a type</option>
                      {vehicleTypes.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="field-row">
                  <div className="field"><label>Registration number</label><input value={form.registration_number || ''} onChange={(e) => setForm({ ...form, registration_number: e.target.value.toUpperCase() })} required disabled={!!editingId} /></div>
                  <div className="field"><label>Model</label><input value={form.model || ''} onChange={(e) => setForm({ ...form, model: e.target.value })} /></div>
                </div>
                <div className="field">
                  <label>Fuel type</label>
                  <select value={form.fuel_type || ''} onChange={(e) => setForm({ ...form, fuel_type: e.target.value })}>
                    <option value="">—</option>
                    <option value="DIESEL">Diesel</option>
                    <option value="PETROL">Petrol</option>
                    <option value="CNG">CNG</option>
                    <option value="ELECTRIC">Electric</option>
                  </select>
                </div>
                <div className="field-row">
                  <div className="field"><label>Insurance number</label><input value={form.insurance_number || ''} onChange={(e) => setForm({ ...form, insurance_number: e.target.value })} /></div>
                  <div className="field"><label>Insurance expiry</label><input type="date" value={form.insurance_expiry || ''} onChange={(e) => setForm({ ...form, insurance_expiry: e.target.value })} /></div>
                </div>
                <div className="field-row">
                  <div className="field"><label>Fitness number</label><input value={form.fitness_number || ''} onChange={(e) => setForm({ ...form, fitness_number: e.target.value })} /></div>
                  <div className="field"><label>Fitness expiry</label><input type="date" value={form.fitness_expiry || ''} onChange={(e) => setForm({ ...form, fitness_expiry: e.target.value })} /></div>
                </div>
                <div className="field-row">
                  <div className="field"><label>Permit number</label><input value={form.permit_number || ''} onChange={(e) => setForm({ ...form, permit_number: e.target.value })} /></div>
                  <div className="field"><label>Permit expiry</label><input type="date" value={form.permit_expiry || ''} onChange={(e) => setForm({ ...form, permit_expiry: e.target.value })} /></div>
                </div>
              </>
            )}
          </form>
        </Modal>
      )}
    </Layout>
  );
}
