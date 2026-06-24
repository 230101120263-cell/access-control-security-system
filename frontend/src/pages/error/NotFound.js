import React from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/common/Button';
import './Error.css';

/**
 * 404 Not Found Page
 */
const NotFound = () => {
  return (
    <div className="error-page">
      <div className="error-container">
        <div className="error-code">404</div>
        <h1>Page Not Found</h1>
        <p>
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="error-actions">
          <Link to="/dashboard">
            <Button variant="primary">Go to Dashboard</Button>
          </Link>
          <Link to="/">
            <Button variant="outline">Go to Home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;

