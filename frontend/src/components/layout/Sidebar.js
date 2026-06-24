import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Sidebar.css';

/**
 * Sidebar - Navigation sidebar with role-based menu items
 */
const Sidebar = () => {
  const { user } = useAuth();

  const menuItems = [
    {
      path: '/dashboard',
      label: 'Dashboard',
      icon: '📊',
      roles: ['admin', 'manager', 'security', 'user']
    },
    {
      path: '/profile',
      label: 'My Profile',
      icon: '👤',
      roles: ['admin', 'manager', 'security', 'user']
    },
    {
      path: '/my-access',
      label: 'My Access',
      icon: '🔐',
      roles: ['admin', 'manager', 'security', 'user']
    },
    {
      path: '/users',
      label: 'User Management',
      icon: '👥',
      roles: ['admin', 'manager']
    },
    {
      path: '/activity',
      label: 'Activity Logs',
      icon: '📋',
      roles: ['admin', 'manager', 'security']
    },
    {
      path: '/security-center',
      label: 'Security Center',
      icon: '🚨',
      roles: ['admin', 'security']
    }
  ];

  // Filter menu items based on user role
  const filteredMenuItems = menuItems.filter(item => 
    item.roles.includes(user?.role)
  );

  return (
    <aside className="sidebar">
      <nav className="sidebar-nav">
        <ul className="sidebar-menu">
          {filteredMenuItems.map((item) => (
            <li key={item.path} className="sidebar-item">
              <NavLink 
                to={item.path} 
                className={({ isActive }) => 
                  `sidebar-link ${isActive ? 'active' : ''}`
                }
              >
                <span className="sidebar-icon">{item.icon}</span>
                <span className="sidebar-label">{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-footer">
        <div className="user-info-mini">
          <span className="user-role-label">Logged in as:</span>
          <span className="user-role-value">{user?.role}</span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;

