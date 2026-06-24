import React, { useCallback, useEffect, useState } from 'react';
import userService from '../../services/userService';
import Button from '../../components/common/Button';
import './SecurityCenter.css';

const SecurityCenter = () => {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('open');
  const [noteByAlert, setNoteByAlert] = useState({});

  const fetchAlerts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await userService.getSecurityAlerts({ incidentStatus: statusFilter, page: 1, limit: 50 });
      setAlerts(response.logs || []);
    } catch (error) {
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const updateAlertStatus = async (alertId, incidentStatus) => {
    try {
      await userService.updateSecurityAlertStatus(alertId, {
        incidentStatus,
        incidentNotes: noteByAlert[alertId] || ''
      });
      fetchAlerts();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to update alert status');
    }
  };

  const handleBlockUnblock = async (alert) => {
    const targetUserId = alert.targetUser?._id || alert.userId?._id;
    if (!targetUserId) {
      alert('No target user attached to this alert');
      return;
    }

    try {
      await userService.toggleUserStatus(targetUserId);
      alert('User status updated');
      fetchAlerts();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to change user status');
    }
  };

  const handleForceLogout = async (alert) => {
    const targetUserId = alert.targetUser?._id || alert.userId?._id;
    if (!targetUserId) {
      alert('No target user attached to this alert');
      return;
    }

    try {
      await userService.forceLogoutUser(targetUserId);
      alert('Sessions revoked successfully');
      fetchAlerts();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to force logout');
    }
  };

  return (
    <div className="security-center">
      <div className="security-header">
        <h1>Security Center</h1>
        <p>Triage suspicious alerts and execute account containment actions.</p>
      </div>

      <div className="security-toolbar">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="open">Open</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option>
        </select>
        <Button variant="outline" onClick={fetchAlerts}>Refresh</Button>
      </div>

      {loading ? (
        <div className="security-empty">Loading alerts...</div>
      ) : alerts.length === 0 ? (
        <div className="security-empty">No alerts found for selected status.</div>
      ) : (
        <div className="security-list">
          {alerts.map((alertItem) => (
            <div key={alertItem._id} className="security-card">
              <div className="security-card-head">
                <div>
                  <strong>{alertItem.description}</strong>
                  <p>
                    Target: {alertItem.targetUser?.email || alertItem.userId?.email || 'Unknown'}
                  </p>
                </div>
                <span className={`incident-badge ${alertItem.incidentStatus || 'open'}`}>
                  {(alertItem.incidentStatus || 'open').toUpperCase()}
                </span>
              </div>

              <div className="security-meta">
                <span>Severity: {alertItem.severity || 'high'}</span>
                <span>IP: {alertItem.ipAddress || 'unknown'}</span>
                <span>Time: {new Date(alertItem.createdAt).toLocaleString()}</span>
              </div>

              <textarea
                placeholder="Investigation notes..."
                value={noteByAlert[alertItem._id] || ''}
                onChange={(e) => setNoteByAlert((prev) => ({ ...prev, [alertItem._id]: e.target.value }))}
              />

              <div className="security-actions">
                <Button variant="outline" onClick={() => updateAlertStatus(alertItem._id, 'acknowledged')}>Acknowledge</Button>
                <Button variant="success" onClick={() => updateAlertStatus(alertItem._id, 'resolved')}>Resolve</Button>
                <Button variant="danger" onClick={() => handleBlockUnblock(alertItem)}>Block/Unblock User</Button>
                <Button variant="outline" onClick={() => handleForceLogout(alertItem)}>Force Logout</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SecurityCenter;
