import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import userService from '../../services/userService';
import './UserAccessCenter.css';

const UserAccessCenter = () => {
  const { user } = useAuth();
  const [accessData, setAccessData] = useState({ canAccess: [], canAccessActions: [], restricted: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAccess = async () => {
      try {
        setLoading(true);
        const response = await userService.getMyAccess();
        setAccessData({
          canAccess: response.canAccess || [],
          canAccessActions: response.canAccessActions || [],
          restricted: response.restricted || []
        });
      } catch (error) {
        setAccessData({ canAccess: [], canAccessActions: [], restricted: [] });
      } finally {
        setLoading(false);
      }
    };

    fetchAccess();
  }, []);

  return (
    <div className="user-access-center">
      <div className="uac-hero">
        <div>
          <h1>User Access Center</h1>
          <p>Role-based access overview for your account.</p>
        </div>
        <span className="uac-role">{user?.role?.toUpperCase()}</span>
      </div>

      <div className="uac-grid">
        <section className="uac-card">
          <h3>What You Can Access</h3>
          {loading ? (
            <p>Loading your permissions...</p>
          ) : (
            <div className="uac-action-list">
              {(accessData.canAccessActions.length > 0
                ? accessData.canAccessActions
                : accessData.canAccess.map((item) => ({ label: item, path: '/profile' }))
              ).map((item) => (
                <Link key={`${item.label}-${item.path}`} to={item.path} className="uac-permission-link">
                  <span>{item.label}</span>
                  <span>Open</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="uac-card uac-card-muted">
          <h3>Restricted Areas</h3>
          {loading ? (
            <p>Loading restricted areas...</p>
          ) : (
            <ul>
              {accessData.restricted.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="uac-actions">
        <Link to="/profile" className="uac-action">Manage Profile</Link>
        <Link to="/dashboard" className="uac-action secondary">Back to Dashboard</Link>
      </div>
    </div>
  );
};

export default UserAccessCenter;
