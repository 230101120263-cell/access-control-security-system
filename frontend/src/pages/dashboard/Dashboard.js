import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import userService from '../../services/userService';
import './Dashboard.css';

const UserPersonalDashboard = ({ user }) => {
  const [accessSummary, setAccessSummary] = useState({ canAccess: [], canAccessActions: [], restricted: [] });

  useEffect(() => {
    const fetchAccess = async () => {
      try {
        const response = await userService.getMyAccess();
        setAccessSummary({
          canAccess: response.canAccess || [],
          canAccessActions: response.canAccessActions || [],
          restricted: response.restricted || []
        });
      } catch (error) {
        setAccessSummary({ canAccess: [], canAccessActions: [], restricted: [] });
      }
    };

    fetchAccess();
  }, []);

  return (
    <div className="dashboard user-dashboard">
      <div className="dashboard-header">
        <div className="header-content">
          <h1>My Workspace</h1>
          <p className="welcome-text">Hi <strong>{user?.name}</strong>, your personal security and account center is ready.</p>
        </div>
      </div>

      <div className="role-card" style={{ background: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)' }}>
        <div className="role-icon">👤</div>
        <div className="role-content">
          <h2>Standard User Access</h2>
          <p>You can manage your profile, password, two-factor authentication, and active devices.</p>
        </div>
        <div className="role-badge">USER</div>
      </div>

      <div className="dashboard-section">
        <h3 className="section-title"><span className="section-icon">🚀</span> Quick Actions</h3>
        <div className="quick-actions">
          <Link to="/profile" className="action-card">
            <div className="action-icon" style={{ backgroundColor: '#ccfbf1' }}><span style={{ color: '#0f766e' }}>👤</span></div>
            <span className="action-label">My Profile</span>
          </Link>
          <Link to="/my-access" className="action-card">
            <div className="action-icon" style={{ backgroundColor: '#e9d5ff' }}><span style={{ color: '#7c3aed' }}>🔐</span></div>
            <span className="action-label">My Access</span>
          </Link>
        </div>
      </div>

      <div className="dashboard-section">
        <h3 className="section-title"><span className="section-icon">✅</span> You Can Do</h3>
        <div className="activity-list">
          {(accessSummary.canAccessActions.length > 0 ? accessSummary.canAccessActions : accessSummary.canAccess.map((item) => ({ label: item, path: '/profile' }))).map((item) => (
            <Link key={`${item.label}-${item.path}`} to={item.path} className="activity-item" style={{ textDecoration: 'none' }}>
              <div className="activity-icon" style={{ backgroundColor: '#dcfce7', color: '#15803d' }}>✓</div>
              <div className="activity-content">
                <p className="activity-description">{item.label}</p>
                <span className="activity-user">Click to open</span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="dashboard-section">
        <h3 className="section-title"><span className="section-icon">🚫</span> Restricted</h3>
        <div className="activity-list">
          {accessSummary.restricted.map((item) => (
            <div key={item} className="activity-item">
              <div className="activity-icon" style={{ backgroundColor: '#fee2e2', color: '#b91c1c' }}>!</div>
              <div className="activity-content">
                <p className="activity-description">{item}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const ManagerOperationsDashboard = ({ user, stats, activities, loading }) => {
  const [accessSummary, setAccessSummary] = useState({ canAccess: [], canAccessActions: [] });
  const [blockedUsers, setBlockedUsers] = useState(0);

  useEffect(() => {
    const fetchManagerContext = async () => {
      try {
        const [accessResponse, blockedResponse] = await Promise.all([
          userService.getMyAccess(),
          userService.getUsers({ page: 1, limit: 1, isActive: 'false' })
        ]);

        setAccessSummary({
          canAccess: accessResponse.canAccess || [],
          canAccessActions: accessResponse.canAccessActions || []
        });
        setBlockedUsers(blockedResponse.total || 0);
      } catch (error) {
        setAccessSummary({ canAccess: [], canAccessActions: [] });
        setBlockedUsers(0);
      }
    };

    fetchManagerContext();
  }, []);

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleDateString();
  };

  const managerStats = [
    { label: 'Team Users', value: stats?.totalUsers || 0, icon: '👥' },
    { label: 'Regular Users', value: stats?.userCount || 0, icon: '🧑' },
    { label: 'Blocked Users', value: blockedUsers, icon: '⛔' },
    { label: 'Access Denied (24h)', value: stats?.accessDeniedCount || 0, icon: '🛡️' }
  ];

  return (
    <div className="dashboard manager-dashboard">
      <div className="dashboard-header">
        <div className="header-content">
          <h1>Team Operations</h1>
          <p className="welcome-text">Welcome <strong>{user?.name}</strong>, monitor your team and keep access clean.</p>
        </div>
      </div>

      <div className="role-card" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1d4ed8 60%, #f59e0b 100%)' }}>
        <div className="role-icon">💼</div>
        <div className="role-content">
          <h2>Manager Control Center</h2>
          <p>Review team users, control account status, and respond to security events from one place.</p>
        </div>
        <div className="role-badge">MANAGER</div>
      </div>

      <div className="stats-section">
        <h3 className="section-title"><span className="section-icon">📌</span> Team Snapshot</h3>
        <div className="quick-actions">
          {managerStats.map((item) => (
            <div key={item.label} className="action-card">
              <div className="action-icon" style={{ backgroundColor: '#dbeafe' }}>
                <span>{item.icon}</span>
              </div>
              <span className="action-label">{item.label}</span>
              <strong>{loading ? '...' : item.value}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="dashboard-section">
        <h3 className="section-title"><span className="section-icon">⚡</span> Manager Actions</h3>
        <div className="quick-actions">
          <Link to="/users" className="action-card">
            <div className="action-icon" style={{ backgroundColor: '#ede9fe' }}><span style={{ color: '#7c3aed' }}>👥</span></div>
            <span className="action-label">Manage Team Users</span>
          </Link>
          <Link to="/activity" className="action-card">
            <div className="action-icon" style={{ backgroundColor: '#fef3c7' }}><span style={{ color: '#b45309' }}>📋</span></div>
            <span className="action-label">Review Activity Logs</span>
          </Link>
          <Link to="/my-access" className="action-card">
            <div className="action-icon" style={{ backgroundColor: '#dcfce7' }}><span style={{ color: '#15803d' }}>🔐</span></div>
            <span className="action-label">Role Access Summary</span>
          </Link>
          <Link to="/profile#security-settings" className="action-card">
            <div className="action-icon" style={{ backgroundColor: '#cffafe' }}><span style={{ color: '#0e7490' }}>⚙️</span></div>
            <span className="action-label">Security Settings</span>
          </Link>
        </div>
      </div>

      <div className="dashboard-section">
        <h3 className="section-title"><span className="section-icon">✅</span> What You Can Do</h3>
        <div className="activity-list">
          {(accessSummary.canAccessActions.length > 0
            ? accessSummary.canAccessActions
            : accessSummary.canAccess.map((item) => ({ label: item, path: '/dashboard' }))
          ).map((item) => (
            <Link key={`${item.label}-${item.path}`} to={item.path} className="activity-item" style={{ textDecoration: 'none' }}>
              <div className="activity-icon" style={{ backgroundColor: '#dcfce7', color: '#15803d' }}>✓</div>
              <div className="activity-content">
                <p className="activity-description">{item.label}</p>
                <span className="activity-user">Open</span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="dashboard-section">
        <h3 className="section-title"><span className="section-icon">🕒</span> Recent Activity</h3>
        <div className="activity-list">
          {(activities || []).length > 0 ? activities.map((activity) => (
            <div key={activity._id || activity.createdAt} className="activity-item">
              <div className="activity-icon" style={{ backgroundColor: '#dbeafe', color: '#1d4ed8' }}>•</div>
              <div className="activity-content">
                <p className="activity-description">{activity.description}</p>
                <span className="activity-user">{activity.userId?.name || 'System'}</span>
              </div>
              <span className="activity-time">{formatTime(activity.createdAt)}</span>
            </div>
          )) : (
            <div className="activity-empty"><span>📋</span><p>No recent team activity found</p></div>
          )}
        </div>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const { user, hasRole } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState([]);
  const [trend, setTrend] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const isSecurityRole = user?.role === 'security';

  const canViewSecurityStats = hasRole(['admin', 'manager', 'security']);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!canViewSecurityStats) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const response = await userService.getDashboardStats();
        setStats(response.stats || null);
        setActivities(response.recentActivities || []);
        setTrend(response.todayActivityTrend || []);
        setAlerts(response.recentAlerts || []);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [canViewSecurityStats]);

  const getRoleInfo = (role) => {
    const roles = {
      admin: {
        title: 'Administrator',
        description: 'Full governance access: users, policy and security operations',
        icon: '👑',
        color: '#8b5cf6'
      },
      manager: {
        title: 'Manager',
        description: 'Operational visibility with team oversight and activity monitoring',
        icon: '💼',
        color: '#f59e0b'
      },
      security: {
        title: 'Security Analyst',
        description: 'Threat monitoring and incident-response level visibility',
        icon: '🛡️',
        color: '#ef4444'
      },
      user: {
        title: 'User',
        description: 'Standard access with profile and personal security controls',
        icon: '👤',
        color: '#22c55e'
      }
    };

    return roles[role] || roles.user;
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleDateString();
  };

  const maxTrendCount = Math.max(...trend.map((item) => item.count), 1);
  const roleInfo = getRoleInfo(user?.role);

  const primaryStats = canViewSecurityStats && stats
    ? isSecurityRole
      ? [
          {
            label: 'Open Alerts',
            value: alerts.length || 0,
            icon: '🚨',
            color: '#f97316',
            bgColor: '#ffedd5'
          },
          {
            label: 'Access Denied (24h)',
            value: stats.accessDeniedCount || 0,
            icon: '⛔',
            color: '#ef4444',
            bgColor: '#fee2e2'
          },
          {
            label: 'Active Sessions',
            value: stats.activeSessions || 0,
            icon: '🛰️',
            color: '#0ea5e9',
            bgColor: '#e0f2fe'
          },
          {
            label: 'Users Monitored',
            value: stats.totalUsers || 0,
            icon: '👁️',
            color: '#8b5cf6',
            bgColor: '#ede9fe'
          }
        ]
      : [
          {
            label: 'Total Users',
            value: stats.totalUsers || 0,
            icon: '👥',
            color: '#3b82f6',
            bgColor: '#dbeafe'
          },
          {
            label: 'Active Sessions',
            value: stats.activeSessions || 0,
            icon: '🟢',
            color: '#16a34a',
            bgColor: '#dcfce7'
          },
          {
            label: 'Access Denied (24h)',
            value: stats.accessDeniedCount || 0,
            icon: '⛔',
            color: '#ef4444',
            bgColor: '#fee2e2'
          }
        ]
    : [];

  const incidentSummary = alerts.reduce(
    (acc, item) => {
      const status = item.incidentStatus || 'open';
      if (acc[status] !== undefined) {
        acc[status] += 1;
      }

      return acc;
    },
    { open: 0, acknowledged: 0, resolved: 0 }
  );

  const roleDistribution = canViewSecurityStats && stats ? [
    { label: 'Admins', value: stats.adminCount || 0, color: '#8b5cf6' },
    { label: 'Managers', value: stats.managerCount || 0, color: '#f59e0b' },
    { label: 'Security', value: stats.securityCount || 0, color: '#ef4444' },
    { label: 'Users', value: stats.userCount || 0, color: '#22c55e' }
  ] : [];

  const getQuickActions = () => {
    const actions = [{ path: '/profile', label: 'My Profile', icon: '👤', color: '#3b82f6' }];

    if (['admin', 'manager'].includes(user?.role)) {
      actions.unshift({ path: '/users', label: 'User Management', icon: '👥', color: '#8b5cf6' });
    }

    if (['admin', 'security'].includes(user?.role)) {
      actions.unshift({ path: '/security-center', label: 'Security Center', icon: '🚨', color: '#ef4444' });
    }

    if (['admin', 'manager', 'security'].includes(user?.role)) {
      actions.unshift({ path: '/activity', label: 'Activity Logs', icon: '📋', color: '#f59e0b' });
    }

    return actions;
  };

  if (user?.role === 'user') {
    return <UserPersonalDashboard user={user} />;
  }

  if (user?.role === 'manager') {
    return <ManagerOperationsDashboard user={user} stats={stats} activities={activities} loading={loading} />;
  }

  return (
    <div className={`dashboard ${isSecurityRole ? 'security-dashboard' : ''}`.trim()}>
      <div className="dashboard-header">
        <div className="header-content">
          <h1>{isSecurityRole ? 'Security Operations Dashboard' : 'Security Dashboard'}</h1>
          <p className="welcome-text">
            {isSecurityRole
              ? <>Analyst <strong>{user?.name}</strong>, monitor threats and close incidents fast.</>
              : <>Welcome back, <strong>{user?.name}</strong>!</>}
          </p>
        </div>
        <div className="header-date">
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
        </div>
      </div>

      <div className="role-card" style={{ background: `linear-gradient(135deg, ${roleInfo.color} 0%, ${roleInfo.color}dd 100%)` }}>
        <div className="role-icon">{roleInfo.icon}</div>
        <div className="role-content">
          <h2>{roleInfo.title}</h2>
          <p>{roleInfo.description}</p>
        </div>
        <div className="role-badge">{user?.role?.toUpperCase()}</div>
      </div>

      {canViewSecurityStats && (
        <>
          <div className="stats-section">
            <h3 className="section-title"><span className="section-icon">📊</span> Core Metrics</h3>
            <div className="stats-grid">
              {loading ? (
                [...Array(3)].map((_, i) => (
                  <div key={i} className="stat-card skeleton">
                    <div className="skeleton-icon"></div>
                    <div className="skeleton-content">
                      <div className="skeleton-value"></div>
                      <div className="skeleton-label"></div>
                    </div>
                  </div>
                ))
              ) : (
                primaryStats.map((stat) => (
                  <div key={stat.label} className="stat-card">
                    <div className="stat-icon" style={{ backgroundColor: stat.bgColor }}>
                      <span style={{ fontSize: '1.5rem' }}>{stat.icon}</span>
                    </div>
                    <div className="stat-content">
                      <span className="stat-value" style={{ color: stat.color }}>{stat.value}</span>
                      <span className="stat-label">{stat.label}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="stats-section">
            <h3 className="section-title"><span className="section-icon">📈</span> Today Activity Trend</h3>
            <div className="trend-chart" style={{ display: 'grid', gridTemplateColumns: 'repeat(24, minmax(8px, 1fr))', gap: '4px', alignItems: 'end', height: '120px' }}>
              {(trend.length ? trend : Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }))).map((point) => {
                const height = `${Math.max((point.count / maxTrendCount) * 100, 4)}%`;
                return (
                  <div
                    key={point.hour}
                    title={`${point.hour}:00 - ${point.count} events`}
                    style={{
                      height,
                      background: point.count > 0 ? '#3b82f6' : '#d1d5db',
                      borderRadius: '4px 4px 0 0'
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="stats-section">
            <h3 className="section-title"><span className="section-icon">🧭</span> Role Distribution</h3>
            <div className="quick-actions">
              {roleDistribution.map((item) => (
                <div key={item.label} className="action-card" style={{ borderLeft: `4px solid ${item.color}` }}>
                  <span className="action-label">{item.label}</span>
                  <strong style={{ color: item.color }}>{item.value}</strong>
                </div>
              ))}
            </div>
          </div>

          {isSecurityRole && (
            <div className="stats-section">
              <h3 className="section-title"><span className="section-icon">🧯</span> Incident Queue</h3>
              <div className="incident-board">
                <div className="incident-status-card open">
                  <span className="incident-title">Open</span>
                  <strong>{incidentSummary.open}</strong>
                </div>
                <div className="incident-status-card acknowledged">
                  <span className="incident-title">Acknowledged</span>
                  <strong>{incidentSummary.acknowledged}</strong>
                </div>
                <div className="incident-status-card resolved">
                  <span className="incident-title">Resolved</span>
                  <strong>{incidentSummary.resolved}</strong>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <div className="dashboard-section">
        <h3 className="section-title"><span className="section-icon">⚡</span> Quick Actions</h3>
        <div className="quick-actions">
          {getQuickActions().map((action) => (
            <Link key={action.path} to={action.path} className="action-card">
              <div className="action-icon" style={{ backgroundColor: `${action.color}15` }}>
                <span style={{ color: action.color }}>{action.icon}</span>
              </div>
              <span className="action-label">{action.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {canViewSecurityStats && (
        <div className="dashboard-section">
          <h3 className="section-title"><span className="section-icon">🚨</span> Recent Alerts</h3>
          <div className="activity-list">
            {alerts.length > 0 ? alerts.map((alert) => (
              <div key={alert._id} className="activity-item">
                <div className="activity-icon" style={{ backgroundColor: '#fee2e2', color: '#ef4444' }}>⚠️</div>
                <div className="activity-content">
                  <p className="activity-description">{alert.description}</p>
                  <span className="activity-user">{alert.userId?.name || alert.targetUser?.name || 'System'}</span>
                </div>
                <span className="activity-time">{formatTime(alert.createdAt)}</span>
              </div>
            )) : (
              <div className="activity-empty"><span>✅</span><p>No high severity alerts in last 24h</p></div>
            )}
          </div>
        </div>
      )}

      {canViewSecurityStats && (
        <div className="dashboard-section">
          <h3 className="section-title"><span className="section-icon">📝</span> Recent Activity</h3>
          <div className="activity-list">
            {activities.length > 0 ? activities.map((activity) => (
              <div key={activity._id || activity.createdAt} className="activity-item">
                <div className="activity-icon" style={{ backgroundColor: '#e0e7ff', color: '#4f46e5' }}>•</div>
                <div className="activity-content">
                  <p className="activity-description">{activity.description}</p>
                  <span className="activity-user">{activity.userId?.name || 'System'}</span>
                </div>
                <span className="activity-time">{formatTime(activity.createdAt)}</span>
              </div>
            )) : (
              <div className="activity-empty"><span>📋</span><p>No recent activity</p></div>
            )}
          </div>
        </div>
      )}

      {!canViewSecurityStats && (
        <div className="user-info-card">
          <div className="info-icon">ℹ️</div>
          <div className="info-content">
            <h4>Access Control System</h4>
            <p>You have <strong>{roleInfo.title}</strong> access. Contact your administrator for elevated permissions.</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
