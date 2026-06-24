import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import userService from '../../services/userService';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import './UsersList.css';

const initialForm = {
  name: '',
  email: '',
  password: '',
  role: 'user',
  isActive: true,
  profilePhoto: ''
};

const UsersList = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';
  const isManager = currentUser?.role === 'manager';
  const isSecurity = currentUser?.role === 'security';
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [myTeamOnly, setMyTeamOnly] = useState(searchParams.get('myTeamOnly') === 'true');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  });
  const [showForm, setShowForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [formData, setFormData] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const response = await userService.getUsers({
        page: pagination.page,
        limit: pagination.limit,
        search,
        role: roleFilter || undefined,
        isActive: statusFilter || undefined,
        myTeamOnly: isManager ? String(myTeamOnly) : undefined
      });

      setUsers(response.users || []);
      setPagination((prev) => ({
        ...prev,
        total: response.total,
        totalPages: response.totalPages
      }));
      setError(null);
    } catch (err) {
      setError('Failed to fetch users');
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, roleFilter, search, statusFilter, isManager, myTeamOnly]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    if (!isManager) {
      return;
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('myTeamOnly', myTeamOnly ? 'true' : 'false');
    setSearchParams(nextParams, { replace: true });
  }, [isManager, myTeamOnly, searchParams, setSearchParams]);

  const openCreateForm = () => {
    setEditingUserId(null);
    setFormData(initialForm);
    setShowForm(true);
  };

  const openEditForm = (selectedUser) => {
    setEditingUserId(selectedUser._id);
    setFormData({
      name: selectedUser.name,
      email: selectedUser.email,
      password: '',
      role: selectedUser.role,
      isActive: Boolean(selectedUser.isActive),
      profilePhoto: selectedUser.profilePhoto || ''
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingUserId(null);
    setFormData(initialForm);
  };

  const handleFormChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      if (editingUserId) {
        const updatePayload = {
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          profilePhoto: formData.profilePhoto
        };

        if (isAdmin) {
          updatePayload.role = formData.role;
        }

        await userService.updateUser(editingUserId, {
          ...updatePayload
        });
      } else {
        const payload = {
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
          role: formData.role || 'user',
          isActive: formData.isActive,
          profilePhoto: formData.profilePhoto || ''
        };

        const response = await userService.createUser(payload);
        if (response?.temporaryPassword) {
          alert(`User created successfully. Temporary password: ${response.temporaryPassword}`);
        }
      }
      closeForm();
      fetchUsers();
    } catch (err) {
      const apiMessage = err.response?.data?.message;
      const validationErrors = err.response?.data?.errors;

      if (Array.isArray(validationErrors) && validationErrors.length > 0) {
        const formattedErrors = validationErrors.map((item) => item.message).join('\n');
        alert(formattedErrors);
      } else {
        alert(apiMessage || 'Unable to save user');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user?')) {
      return;
    }

    try {
      await userService.deleteUser(userId);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete user');
    }
  };

  const handleToggleStatus = async (userId) => {
    try {
      await userService.toggleUserStatus(userId);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to toggle user status');
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      await userService.updateUserRole(userId, role);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update role');
    }
  };

  const handleResetPassword = async (userId) => {
    if (!window.confirm('Reset password for this user?')) {
      return;
    }

    try {
      const response = await userService.resetUserPassword(userId);
      const tempPassword = response.temporaryPassword || 'Not provided';
      alert(`Temporary password: ${tempPassword}`);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reset password');
    }
  };

  const handleForceLogout = async (userId) => {
    if (!window.confirm('Force logout all active sessions for this user?')) {
      return;
    }

    try {
      await userService.forceLogoutUser(userId);
      alert('All sessions revoked for this user');
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to force logout');
    }
  };

  const getRoleBadgeClass = (role) => {
    if (role === 'admin') return 'badge-admin';
    if (role === 'manager') return 'badge-manager';
    if (role === 'security') return 'badge-manager';
    return 'badge-user';
  };

  const canManagerManageUser = (targetUser) => {
    return isManager && targetUser?.role === 'user' && targetUser?._id !== currentUser?.id;
  };

  const canSecurityManageUser = (targetUser) => {
    return isSecurity && ['user', 'manager'].includes(targetUser?.role) && targetUser?._id !== currentUser?.id;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading && users.length === 0) {
    return (
      <div className="users-list-page">
        <div className="loading-container">
          <div className="spinner-large"></div>
          <p>Loading users...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="users-list-page">
      <div className="page-header" style={{ alignItems: 'center', gap: '12px' }}>
        <h1>User Management</h1>
        {isAdmin && <Button variant="primary" onClick={openCreateForm}>+ Add New User</Button>}
      </div>

      <div className="users-filters" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '12px', marginBottom: '16px' }}>
        <Input name="search" placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="">All Roles</option>
          <option value="admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="security">Security</option>
          <option value="user">User</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
        <Button variant="outline" onClick={() => setPagination((prev) => ({ ...prev, page: 1 }))}>Apply</Button>
      </div>

      {isManager && (
        <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Button
            variant={myTeamOnly ? 'primary' : 'outline'}
            onClick={() => {
              setMyTeamOnly((prev) => !prev);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
          >
            {myTeamOnly ? 'My Team Only: ON' : 'My Team Only: OFF'}
          </Button>
          <span style={{ fontSize: '0.85rem', color: '#475569' }}>
            ON karne par sirf tumhare assigned users dikhenge.
          </span>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="users-form" style={{ border: '1px solid #e5e7eb', borderRadius: '8px', padding: '16px', marginBottom: '16px', background: '#fff' }}>
          <h3>{editingUserId ? 'Edit User' : 'Create User'}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input name="name" label="Name" value={formData.name} onChange={handleFormChange} required />
            <Input name="email" label="Email" type="email" value={formData.email} onChange={handleFormChange} required />
            {!editingUserId && (
              <Input name="password" label="Password" type="password" value={formData.password} onChange={handleFormChange} required />
            )}
            {isAdmin && (
              <div>
                <label>Role</label>
                <select name="role" value={formData.role} onChange={handleFormChange}>
                  <option value="admin">Admin</option>
                  <option value="manager">Manager</option>
                  <option value="security">Security</option>
                  <option value="user">User</option>
                </select>
              </div>
            )}
            <Input name="profilePhoto" label="Profile Photo URL" value={formData.profilePhoto} onChange={handleFormChange} />
          </div>
          <div style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
            <Button type="button" variant="outline" onClick={closeForm}>Cancel</Button>
            <Button type="submit" variant="primary" loading={saving}>{editingUserId ? 'Save' : 'Create'}</Button>
          </div>
        </form>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="users-table-container">
        <table className="table users-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Sessions</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user._id}>
                <td>
                  <span className="user-name">{user.name}</span>
                </td>
                <td>{user.email}</td>
                <td>
                  <span className={`badge ${getRoleBadgeClass(user.role)}`}>{user.role}</span>
                </td>
                <td>
                  <span className={`status-badge ${user.isActive ? 'active' : 'inactive'}`}>
                    {user.isActive ? 'Active' : 'Blocked'}
                  </span>
                </td>
                <td>{user.activeDevices?.length || 0}</td>
                <td>{formatDate(user.createdAt)}</td>
                <td>
                  <div className="action-buttons" style={{ flexWrap: 'wrap' }}>
                    <Link to={`/users/${user._id}`}>
                      <Button variant="outline" size="sm">View</Button>
                    </Link>
                    {(isAdmin || canManagerManageUser(user)) && (
                      <Button variant="outline" size="sm" onClick={() => openEditForm(user)}>Edit</Button>
                    )}

                    {user._id !== currentUser?.id && (
                      <>
                        {(isAdmin || canManagerManageUser(user) || canSecurityManageUser(user)) && (
                          <Button
                            variant={user.isActive ? 'danger' : 'success'}
                            size="sm"
                            onClick={() => handleToggleStatus(user._id)}
                          >
                            {user.isActive ? 'Block' : 'Unblock'}
                          </Button>
                        )}
                        {isAdmin && <Button variant="outline" size="sm" onClick={() => handleResetPassword(user._id)}>Reset Password</Button>}
                        {(isAdmin || canManagerManageUser(user) || canSecurityManageUser(user)) && <Button variant="outline" size="sm" onClick={() => handleForceLogout(user._id)}>Force Logout</Button>}
                        {isAdmin && <Button variant="danger" size="sm" onClick={() => handleDeleteUser(user._id)}>Delete</Button>}
                      </>
                    )}

                    {isAdmin && (
                      <select
                        value={user.role}
                        onChange={(e) => handleRoleChange(user._id, e.target.value)}
                        style={{ minWidth: '120px' }}
                        disabled={user._id === currentUser?.id}
                      >
                        <option value="admin">Admin</option>
                        <option value="manager">Manager</option>
                        <option value="security">Security</option>
                        <option value="user">User</option>
                      </select>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination.totalPages > 1 && (
        <div className="pagination">
          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page === 1}
            onClick={() => setPagination((prev) => ({ ...prev, page: prev.page - 1 }))}
          >
            Previous
          </Button>

          <span className="pagination-info">
            Page {pagination.page} of {pagination.totalPages}
          </span>

          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page === pagination.totalPages}
            onClick={() => setPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
};

export default UsersList;

