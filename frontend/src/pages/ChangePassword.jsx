import React, { useState } from 'react';
import Layout from '../components/Layout.jsx';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

export default function ChangePassword() {
  const { user, setUser } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setSuccess('Password updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      const updated = { ...user, mustChangePassword: false };
      setUser(updated);
      localStorage.setItem('wms_user', JSON.stringify(updated));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout title="Change password">
      <div className="card" style={{ maxWidth: 460 }}>
        <div className="card-header"><h3>Update your password</h3></div>
        <div className="card-body">
          {error && <div className="form-error">{error}</div>}
          {success && (
            <div className="form-error" style={{ background: 'rgba(92,122,94,0.1)', borderColor: 'rgba(92,122,94,0.3)', color: 'var(--moss)' }}>
              {success}
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Current password</label>
              <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
            </div>
            <div className="field">
              <label>New password</label>
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} />
            </div>
            <div className="field">
              <label>Confirm new password</label>
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} />
            </div>
            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting ? 'Updating…' : 'Update password'}
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
