import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import userService from '../../services/userService';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import './UserProfile.css';

const UserProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user: currentUser, setUser: setAuthUser } = useAuth();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [devices, setDevices] = useState([]);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'user',
    isActive: true,
    profilePhoto: ''
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: ''
  });

  const isOwnProfile = !id || id === currentUser?.id;
  const isAdminView = currentUser?.role === 'admin' && !isOwnProfile;
  const isManagerView = currentUser?.role === 'manager' && !isOwnProfile;
  const canManagerManageProfile = isManagerView && user?.role === 'user';

  const fetchUser = useCallback(async () => {
    try {
      setLoading(true);
      let userData;

      if (isOwnProfile) {
        const meResponse = await api.get('/auth/me');
        userData = meResponse.data.user;
      } else {
        const response = await userService.getUser(id);
        userData = response.user;
      }

      setUser(userData);
      setFormData({
        name: userData.name,
        email: userData.email,
        role: userData.role,
        isActive: userData.isActive !== false,
        profilePhoto: userData.profilePhoto || ''
      });
      setError(null);
    } catch (err) {
      setError('Failed to fetch user details');
      console.error('Error fetching user:', err);
    } finally {
      setLoading(false);
    }
  }, [id, isOwnProfile]);

  const fetchOwnDevices = useCallback(async () => {
    if (!isOwnProfile) return;

    try {
      const response = await userService.getOwnDevices();
      setDevices(response.devices || []);
    } catch (err) {
      setDevices([]);
    }
  }, [isOwnProfile]);

  useEffect(() => {
    if (currentUser) {
      fetchUser();
      fetchOwnDevices();
    }
  }, [currentUser, fetchOwnDevices, fetchUser]);

  useEffect(() => {
    if (loading || !location.hash) {
      return;
    }

    const targetId = location.hash.replace('#', '');
    const targetElement = document.getElementById(targetId);

    if (!targetElement) {
      return;
    }

    targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    targetElement.classList.remove('anchor-highlight');
    void targetElement.offsetWidth;
    targetElement.classList.add('anchor-highlight');

    const timeoutId = setTimeout(() => {
      targetElement.classList.remove('anchor-highlight');
    }, 1800);

    return () => clearTimeout(timeoutId);
  }, [loading, location.hash]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      if (isOwnProfile) {
        const response = await api.put('/users/profile', formData);
        if (response.data?.user) {
          setAuthUser(response.data.user);
        }
      } else {
        const updatePayload = {
          name: formData.name,
          email: formData.email,
          profilePhoto: formData.profilePhoto
        };

        if (currentUser?.role === 'admin') {
          updatePayload.role = formData.role;
        }

        await userService.updateUser(id, updatePayload);
      }
      setSuccess('Profile updated successfully');
      setIsEditing(false);
      fetchUser();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (newRole) => {
    if (!window.confirm(`Change role to ${newRole}?`)) {
      return;
    }

    try {
      await userService.updateUserRole(id, newRole);
      setSuccess('Role updated successfully');
      fetchUser();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update role');
    }
  };

  const handleToggleStatus = async () => {
    try {
      await userService.toggleUserStatus(id);
      setSuccess('Status updated successfully');
      fetchUser();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to toggle status');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      await userService.updateOwnPassword(passwordData);
      setPasswordData({ currentPassword: '', newPassword: '' });
      setSuccess('Password updated. Please login again after token expiry or manual logout.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update password');
    }
  };

  const handleToggle2FA = async (enabled) => {
    try {
      const response = await userService.toggleOwn2FA(enabled);
      setUser(response.user);
      setAuthUser(response.user);
      setSuccess(`2FA ${enabled ? 'enabled' : 'disabled'} successfully`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update 2FA');
    }
  };

  const handleRevokeDevice = async (deviceId) => {
    if (!window.confirm('Revoke this device session?')) {
      return;
    }

    try {
      await userService.revokeOwnDevice(deviceId);
      setSuccess('Device revoked successfully');
      fetchOwnDevices();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to revoke device');
    }
  };

  const getRoleBadgeClass = (role) => {
    if (role === 'admin') return 'badge-admin';
    if (role === 'manager' || role === 'security') return 'badge-manager';
    return 'badge-user';
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString();
  };

  if (loading) {
    return (
      <div className="user-profile-page">
        <div className="loading-container">
          <div className="spinner-large"></div>
          <p>Loading profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="user-profile-page">
      <div className="page-header">
        <div>
          {isAdminView ? (
            <Button variant="outline" onClick={() => navigate('/users')}>
              ← Back to Users
            </Button>
          ) : (
            <h1>{isOwnProfile ? 'My Profile' : 'Profile'}</h1>
          )}
        </div>
        {!isEditing && (isOwnProfile || isAdminView || canManagerManageProfile) && (
          <Button variant="primary" onClick={() => setIsEditing(true)}>
            Edit Profile
          </Button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="profile-content">
        <div className="profile-card" id="profile-overview">
          <div className="profile-header">
            <div className="profile-avatar" style={{ overflow: 'hidden' }}>
              {user?.profilePhoto ? (
                <img src={user.profilePhoto} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                user?.name?.charAt(0)?.toUpperCase() || 'U'
              )}
            </div>
            <div className="profile-title">
              <h2>{user?.name}</h2>
              <span className={`badge ${getRoleBadgeClass(user?.role)}`}>{user?.role}</span>
              {isAdminView && (
                <span className={`status-badge ${user?.isActive ? 'active' : 'inactive'}`}>
                  {user?.isActive ? 'Active' : 'Blocked'}
                </span>
              )}
            </div>
          </div>

          {!isEditing ? (
            <div className="profile-details">
              <div className="detail-row"><span className="detail-label">Email</span><span className="detail-value">{user?.email}</span></div>
              <div className="detail-row"><span className="detail-label">Role</span><span className="detail-value">{user?.role}</span></div>
              <div className="detail-row"><span className="detail-label">2FA</span><span className="detail-value">{user?.twoFactorEnabled ? 'Enabled' : 'Disabled'}</span></div>
              <div className="detail-row"><span className="detail-label">Member Since</span><span className="detail-value">{formatDate(user?.createdAt)}</span></div>
              {user?.lastLogin && (
                <div className="detail-row"><span className="detail-label">Last Login</span><span className="detail-value">{formatDate(user.lastLogin)}</span></div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="profile-form">
              <Input name="name" label="Name" value={formData.name} onChange={handleChange} required />
              <Input name="email" type="email" label="Email" value={formData.email} onChange={handleChange} required />
              <Input name="profilePhoto" label="Profile Photo URL" value={formData.profilePhoto} onChange={handleChange} />

              <div className="form-actions">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsEditing(false);
                    setFormData({
                      name: user.name,
                      email: user.email,
                      role: user.role,
                      isActive: user.isActive,
                      profilePhoto: user.profilePhoto || ''
                    });
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" loading={saving}>Save Changes</Button>
              </div>
            </form>
          )}
        </div>

        {isAdminView && (
          <div className="actions-card">
            <h3>Admin Actions</h3>

            <div className="action-section">
              <h4>Change Role</h4>
              <div className="role-buttons">
                {['admin', 'manager', 'security', 'user'].map((role) => (
                  <Button
                    key={role}
                    variant={user?.role === role ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => handleRoleChange(role)}
                    disabled={user?.role === role}
                  >
                    {role.charAt(0).toUpperCase() + role.slice(1)}
                  </Button>
                ))}
              </div>
            </div>

            <div className="action-section">
              <h4>Account Status</h4>
              <Button variant={user?.isActive ? 'danger' : 'success'} onClick={handleToggleStatus}>
                {user?.isActive ? 'Block Account' : 'Unblock Account'}
              </Button>
            </div>
          </div>
        )}
      </div>

      {isOwnProfile && (
        <div style={{ display: 'grid', gap: '16px', marginTop: '16px' }}>
          <div className="actions-card" id="security-settings">
            <h3>Security Settings</h3>
            <div className="action-section" id="two-factor-settings">
              <h4>Two-Factor Authentication</h4>
              <div style={{ display: 'flex', gap: '8px' }}>
                <Button variant={user?.twoFactorEnabled ? 'primary' : 'outline'} onClick={() => handleToggle2FA(true)}>
                  Enable 2FA
                </Button>
                <Button variant={!user?.twoFactorEnabled ? 'primary' : 'outline'} onClick={() => handleToggle2FA(false)}>
                  Disable 2FA
                </Button>
              </div>
            </div>
            <div className="action-section" id="password-settings">
              <h4>Change Password</h4>
              <form onSubmit={handlePasswordChange} style={{ display: 'grid', gap: '10px' }}>
                <Input
                  type="password"
                  name="currentPassword"
                  label="Current Password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData((prev) => ({ ...prev, currentPassword: e.target.value }))}
                  required
                />
                <Input
                  type="password"
                  name="newPassword"
                  label="New Password"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData((prev) => ({ ...prev, newPassword: e.target.value }))}
                  required
                />
                <Button type="submit" variant="primary">Update Password</Button>
              </form>
            </div>
          </div>

          <div className="actions-card" id="active-devices">
            <h3>Active Devices</h3>
            {devices.length === 0 ? (
              <p>No active devices found.</p>
            ) : (
              <div style={{ display: 'grid', gap: '10px' }}>
                {devices.map((device) => (
                  <div key={device.deviceId} style={{ border: '1px solid #e5e7eb', borderRadius: '8px', padding: '10px' }}>
                    <div><strong>Device ID:</strong> {device.deviceId}</div>
                    <div><strong>IP:</strong> {device.ipAddress || 'unknown'}</div>
                    <div><strong>Last Seen:</strong> {formatDate(device.lastSeen)}</div>
                    <div style={{ marginTop: '8px' }}>
                      <Button size="sm" variant="outline" onClick={() => handleRevokeDevice(device.deviceId)}>Revoke</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UserProfile;

