import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { errorMessage } from '../api/client';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        if (user.userType === 'Employee') {
          const [emp, imp, agents, types] = await Promise.all([
            api.get('/employees', { limit: 1 }),
            api.get('/importers', { limit: 1 }),
            api.get('/marketing-agents', { limit: 1 }),
            api.get('/user-types'),
          ]);
          setStats({
            employees: emp.pagination.total,
            importers: imp.pagination.total,
            agents: agents.pagination.total,
            userTypes: types.data.length,
          });
        } else if (user.userType === 'Importer') {
          const agents = await api.get('/marketing-agents', { limit: 1, importer_id: user.profile?.id });
          setStats({ agents: agents.pagination.total });
        }
      } catch (err) {
        setError(errorMessage(err));
      }
    }
    load();
  }, [user]);

  return (
    <Layout title="Dashboard">
      {user.mustChangePassword && (
        <div className="form-error" style={{ marginBottom: 18 }}>
          Your password was set by an administrator. Please change it from the sidebar before continuing.
        </div>
      )}
      {error && <div className="form-error">{error}</div>}

      <div className="stat-grid">
        {user.userType === 'Employee' && stats && (
          <>
            <StatCard label="Employees" value={stats.employees} />
            <StatCard label="Importers" value={stats.importers} />
            <StatCard label="Marketing Agents" value={stats.agents} />
            <StatCard label="User Types" value={stats.userTypes} />
          </>
        )}
        {user.userType === 'Importer' && stats && (
          <StatCard label="My Marketing Agents" value={stats.agents} />
        )}
        {user.userType === 'Marketing Agent' && (
          <StatCard label="Signed in as" value={user.profile?.agent_code || '—'} />
        )}
      </div>

      <div className="card">
        <div className="card-header"><h3>Account</h3></div>
        <div className="card-body">
          <p style={{ margin: '0 0 8px', color: 'var(--steel)' }}>Email</p>
          <p style={{ margin: '0 0 14px' }}>{user.email}</p>
          <p style={{ margin: '0 0 8px', color: 'var(--steel)' }}>Role</p>
          <p style={{ margin: 0 }}>{user.userType}</p>
        </div>
      </div>
    </Layout>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="stat-card">
      <div className="label">{label}</div>
      <div className="value">{value ?? '—'}</div>
    </div>
  );
}
