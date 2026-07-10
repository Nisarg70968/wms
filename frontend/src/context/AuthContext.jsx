import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('wms_user');
    return raw ? JSON.parse(raw) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('wms_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        const merged = { ...res.data.user, profile: res.data.profile };
        setUser(merged);
        localStorage.setItem('wms_user', JSON.stringify(merged));
      })
      .catch(() => {
        localStorage.removeItem('wms_token');
        localStorage.removeItem('wms_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    const { token, user: u, profile, mustChangePassword } = res.data;
    localStorage.setItem('wms_token', token);
    const merged = { ...u, profile, mustChangePassword };
    localStorage.setItem('wms_user', JSON.stringify(merged));
    setUser(merged);
    return merged;
  }

  function logout() {
    localStorage.removeItem('wms_token');
    localStorage.removeItem('wms_user');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
