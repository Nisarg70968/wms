import React from 'react';
import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Employees from './pages/Employees.jsx';
import Importers from './pages/Importers.jsx';
import MarketingAgents from './pages/MarketingAgents.jsx';
import Geography from './pages/Geography.jsx';
import UserTypes from './pages/UserTypes.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import Roles from './pages/Roles.jsx';
import Permissions from './pages/Permissions.jsx';
import Warehouses from './pages/Warehouses.jsx';
import Transporters from './pages/Transporters.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/change-password" element={<ProtectedRoute><ChangePassword /></ProtectedRoute>} />

      <Route path="/employees" element={<ProtectedRoute allow={['Employee']}><Employees /></ProtectedRoute>} />
      <Route path="/importers" element={<ProtectedRoute allow={['Employee']}><Importers /></ProtectedRoute>} />
      <Route
        path="/marketing-agents"
        element={<ProtectedRoute allow={['Employee', 'Importer']}><MarketingAgents /></ProtectedRoute>}
      />
      <Route path="/geography" element={<ProtectedRoute allow={['Employee']}><Geography /></ProtectedRoute>} />
      <Route path="/user-types" element={<ProtectedRoute allow={['Employee']}><UserTypes /></ProtectedRoute>} />
      <Route path="/roles" element={<ProtectedRoute allow={['Employee']}><Roles /></ProtectedRoute>} />
      <Route path="/permissions" element={<ProtectedRoute allow={['Employee']}><Permissions /></ProtectedRoute>} />
      <Route path="/warehouses" element={<ProtectedRoute allow={['Employee']}><Warehouses /></ProtectedRoute>} />
      <Route path="/transporters" element={<ProtectedRoute allow={['Employee']}><Transporters /></ProtectedRoute>} />

      <Route path="*" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
    </Routes>
  );
}
