import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import PrivateRoute from './components/protected/PrivateRoute';

// Layouts
import MainLayout from './components/layout/MainLayout';

// Auth Pages
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';

// Dashboard Pages
import Dashboard from './pages/dashboard/Dashboard';
import UsersList from './pages/dashboard/UsersList';
import UserProfile from './pages/dashboard/UserProfile';
import ActivityLogs from './pages/dashboard/ActivityLogs';
import UserAccessCenter from './pages/dashboard/UserAccessCenter';
import SecurityCenter from './pages/dashboard/SecurityCenter';
import Unauthorized from './pages/error/Unauthorized';
import NotFound from './pages/error/NotFound';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/unauthorized" element={<Unauthorized />} />
          
          {/* Protected Routes */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route 
              path="/dashboard" 
              element={
                <PrivateRoute>
                  <Dashboard />
                </PrivateRoute>
              } 
            />
            
            {/* Profile - All authenticated users */}
            <Route 
              path="/profile" 
              element={
                <PrivateRoute>
                  <UserProfile />
                </PrivateRoute>
              } 
            />

            <Route
              path="/my-access"
              element={
                <PrivateRoute>
                  <UserAccessCenter />
                </PrivateRoute>
              }
            />

            <Route
              path="/security-center"
              element={
                <PrivateRoute allowedRoles={['admin', 'security']}>
                  <SecurityCenter />
                </PrivateRoute>
              }
            />
            
            {/* Activity Logs - Manager only */}
            <Route 
              path="/activity" 
              element={
                <PrivateRoute allowedRoles={['admin', 'manager', 'security']}>
                  <ActivityLogs />
                </PrivateRoute>
              } 
            />
            
            {/* Admin Only Routes - User Management */}
            <Route 
              path="/users" 
              element={
                <PrivateRoute allowedRoles={['admin', 'manager']}>
                  <UsersList />
                </PrivateRoute>
              } 
            />
            
            {/* Admin/Manager Routes - User Profile */}
            <Route 
              path="/users/:id" 
              element={
                <PrivateRoute allowedRoles={['admin', 'manager']}>
                  <UserProfile />
                </PrivateRoute>
              } 
            />
          </Route>
          
          {/* 404 Route */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;

