import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import api, { errorMessage } from '../api/client';

const TABS = [
  { key: 'countries', label: 'Countries' },
  { key: 'states', label: 'States' },
  { key: 'cities', label: 'Cities' },
];

export default function Geography() {
  const [tab, setTab] = useState('countries');
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [c, s, ci] = await Promise.all([
        api.get('/geo/countries'),
        api.get('/geo/states', stateFilterParams()),
        api.get('/geo/cities', cityFilterParams()),
      ]);
      setCountries(c.data);
      setStates(s.data);
      setCities(ci.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function stateFilterParams() {
    return countryFilter ? { country_id: countryFilter } : undefined;
  }
  function cityFilterParams() {
    return stateFilter ? { state_id: stateFilter } : undefined;
  }

  useEffect(() => { loadAll(); }, [countryFilter, stateFilter]);

  function openCreate() {
    setFormError('');
    if (tab === 'countries') setForm({ name: '', iso_code2: '', iso_code3: '', currency_code: '' });
    if (tab === 'states') setForm({ name: '', code: '', country_id: countryFilter || countries[0]?.id || '' });
    if (tab === 'cities') setForm({ name: '', state_id: stateFilter || states[0]?.id || '' });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (tab === 'countries') await api.post('/geo/countries', form);
      if (tab === 'states') await api.post('/geo/states', form);
      if (tab === 'cities') await api.post('/geo/cities', form);
      setModalOpen(false);
      loadAll();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout title="Geography">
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

      {tab === 'countries' && (
        <DataTable
          loading={loading}
          error={error}
          rows={countries}
          emptyLabel="No countries added yet"
          headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add country</button>}
          columns={[
            { key: 'name', label: 'Name' },
            { key: 'iso_code2', label: 'ISO-2' },
            { key: 'iso_code3', label: 'ISO-3' },
            { key: 'currency_code', label: 'Currency' },
          ]}
        />
      )}

      {tab === 'states' && (
        <>
          <div className="field" style={{ maxWidth: 280, marginBottom: 12 }}>
            <label>Filter by country</label>
            <select value={countryFilter} onChange={(e) => setCountryFilter(e.target.value)}>
              <option value="">All countries</option>
              {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <DataTable
            loading={loading}
            error={error}
            rows={states}
            emptyLabel="No states added yet"
            headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add state</button>}
            columns={[
              { key: 'name', label: 'Name' },
              { key: 'code', label: 'Code' },
              { key: 'country_id', label: 'Country', render: (r) => countries.find((c) => c.id === r.country_id)?.name || r.country_id },
            ]}
          />
        </>
      )}

      {tab === 'cities' && (
        <>
          <div className="field" style={{ maxWidth: 280, marginBottom: 12 }}>
            <label>Filter by state</label>
            <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
              <option value="">All states</option>
              {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <DataTable
            loading={loading}
            error={error}
            rows={cities}
            emptyLabel="No cities added yet"
            headerActions={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ Add city</button>}
            columns={[
              { key: 'name', label: 'Name' },
              { key: 'state_id', label: 'State', render: (r) => states.find((s) => s.id === r.state_id)?.name || r.state_id },
            ]}
          />
        </>
      )}

      {modalOpen && (
        <Modal
          title={`Add ${tab.slice(0, -1)}`}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" form="geo-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          {formError && <div className="form-error">{formError}</div>}
          <form id="geo-form" onSubmit={handleSubmit}>
            {tab === 'countries' && (
              <>
                <div className="field"><label>Name</label><input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                <div className="field-row">
                  <div className="field"><label>ISO-2</label><input maxLength={2} value={form.iso_code2 || ''} onChange={(e) => setForm({ ...form, iso_code2: e.target.value.toUpperCase() })} /></div>
                  <div className="field"><label>ISO-3</label><input maxLength={3} value={form.iso_code3 || ''} onChange={(e) => setForm({ ...form, iso_code3: e.target.value.toUpperCase() })} /></div>
                </div>
                <div className="field"><label>Currency code</label><input maxLength={3} value={form.currency_code || ''} onChange={(e) => setForm({ ...form, currency_code: e.target.value.toUpperCase() })} /></div>
              </>
            )}
            {tab === 'states' && (
              <>
                <div className="field">
                  <label>Country</label>
                  <select value={form.country_id || ''} onChange={(e) => setForm({ ...form, country_id: e.target.value })} required>
                    <option value="" disabled>Select a country</option>
                    {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="field"><label>Name</label><input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                <div className="field"><label>Code</label><input value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
              </>
            )}
            {tab === 'cities' && (
              <>
                <div className="field">
                  <label>State</label>
                  <select value={form.state_id || ''} onChange={(e) => setForm({ ...form, state_id: e.target.value })} required>
                    <option value="" disabled>Select a state</option>
                    {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="field"><label>Name</label><input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
              </>
            )}
          </form>
        </Modal>
      )}
    </Layout>
  );
}
