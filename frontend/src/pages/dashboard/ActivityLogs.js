import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import userService from '../../services/userService';
import Button from '../../components/common/Button';
import './ActivityLogs.css';

const ActivityLogs = () => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0
  });
  const [filters, setFilters] = useState({
    action: '',
    severity: '',
    outcome: '',
    userId: '',
    startDate: '',
    endDate: ''
  });
  const [users, setUsers] = useState([]);

  const fetchUsers = useCallback(async () => {
    try {
      const response = await userService.getUsers({ page: 1, limit: 100 });
      setUsers(response.users || []);
    } catch (err) {
      setUsers([]);
    }
  }, []);

  const fetchActivities = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/logs', {
        params: {
          page: pagination.page,
          limit: 20,
          ...filters
        }
      });

      setActivities(response.data.logs || []);
      setPagination({
        page: response.data.page,
        totalPages: response.data.totalPages,
        total: response.data.total
      });
      setError(null);
    } catch (err) {
      setError('Failed to fetch activity logs');
      console.error('Error fetching logs:', err);
      setActivities([]);
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const exportCsv = async () => {
    try {
      const csvBlob = await userService.exportLogsCsv(filters);
      const url = window.URL.createObjectURL(csvBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `activity-logs-${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('Failed to export CSV');
    }
  };

  if (loading) {
    return (
      <div className="activity-logs">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading activity logs...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="activity-logs">
      <div className="page-header">
        <h1>Activity Logs</h1>
        <p>Login/logout, failed login, permission and profile security events</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(180px, 1fr))', gap: '10px', marginBottom: '16px' }}>
        <select name="action" value={filters.action} onChange={handleFilterChange}>
          <option value="">All Actions</option>
          <option value="login">Login</option>
          <option value="logout">Logout</option>
          <option value="failed_login">Failed Login</option>
          <option value="access_denied">Access Denied</option>
          <option value="role_changed">Permission Changes</option>
          <option value="user_updated">User Updated</option>
          <option value="security_alert">Security Alert</option>
        </select>
        <select name="severity" value={filters.severity} onChange={handleFilterChange}>
          <option value="">All Severity</option>
          <option value="info">Info</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
        <select name="outcome" value={filters.outcome} onChange={handleFilterChange}>
          <option value="">All Outcomes</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="warning">Warning</option>
        </select>
        <select name="userId" value={filters.userId} onChange={handleFilterChange}>
          <option value="">All Users</option>
          {users.map((u) => (
            <option key={u._id} value={u._id}>{u.name} ({u.email})</option>
          ))}
        </select>
        <input type="date" name="startDate" value={filters.startDate} onChange={handleFilterChange} />
        <input type="date" name="endDate" value={filters.endDate} onChange={handleFilterChange} />
      </div>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
        <Button variant="outline" onClick={() => setPagination((p) => ({ ...p, page: 1 }))}>Apply Filters</Button>
        <Button variant="primary" onClick={exportCsv}>Export CSV</Button>
      </div>

      {error && <div className="alert alert-warning">{error}</div>}

      <div className="logs-stats">
        <div className="stat-card">
          <span className="stat-number">{pagination.total}</span>
          <span className="stat-label">Total Events</span>
        </div>
        <div className="stat-card">
          <span className="stat-number">{activities.filter((a) => a.action === 'failed_login').length}</span>
          <span className="stat-label">Failed Logins (page)</span>
        </div>
        <div className="stat-card">
          <span className="stat-number">{activities.filter((a) => a.action === 'role_changed').length}</span>
          <span className="stat-label">Permission Changes (page)</span>
        </div>
      </div>

      <div className="logs-table-container">
        <table className="logs-table">
          <thead>
            <tr>
              <th>Action</th>
              <th>Actor</th>
              <th>Target</th>
              <th>Severity</th>
              <th>Outcome</th>
              <th>Description</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {activities.map((activity) => (
              <tr key={activity._id || activity.id}>
                <td>{String(activity.action || '').replaceAll('_', ' ')}</td>
                <td>{activity.actor?.name || activity.userId?.name || 'Unknown'}</td>
                <td>{activity.targetUser?.email || activity.userId?.email || 'Unknown'}</td>
                <td>{activity.severity || 'info'}</td>
                <td>{activity.outcome || 'success'}</td>
                <td>{activity.description}</td>
                <td>{formatTimestamp(activity.createdAt)}</td>
              </tr>
            ))}
            {activities.length === 0 && (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>
                  No activity logs found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pagination.totalPages > 1 && (
        <div className="pagination">
          <button
            className="btn btn-outline"
            onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
            disabled={pagination.page === 1}
          >
            Previous
          </button>
          <span>Page {pagination.page} of {pagination.totalPages}</span>
          <button
            className="btn btn-outline"
            onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
            disabled={pagination.page === pagination.totalPages}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

export default ActivityLogs;

