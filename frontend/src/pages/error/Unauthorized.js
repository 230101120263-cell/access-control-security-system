import React from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/common/Button';
import './Error.css';

const Unauthorized = () => {
  return (
    <div className="error-page">
      <div className="error-container">
        <div className="error-icon">🚫</div>
        <h1>Access Denied</h1>
        <p>
          You don't have permission to access this page.
        </p>
        <div className="error-actions">
          <Link to="/dashboard">
            <Button variant="primary">Go to Dashboard</Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Unauthorized;

