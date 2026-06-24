import React, { useState } from 'react';
import './Input.css';

/**
 * Input Component
 * @param {string} type - Input type
 * @param {string} name - Input name
 * @param {string} value - Input value
 * @param {string} placeholder - Placeholder text
 * @param {string} label - Label text
 * @param {string} error - Error message
 * @param {boolean} required - Required field
 * @param {function} onChange - Change handler
 * @param {function} onBlur - Blur handler
 * @param {ReactNode} icon - Icon component to display
 * @param {boolean} showPasswordToggle - Show password toggle button
 */
const Input = ({
  type = 'text',
  name,
  value,
  placeholder,
  label,
  error,
  required = false,
  onChange,
  onBlur,
  icon,
  showPasswordToggle = false,
  ...props
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = name || props.id;

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const inputType = showPasswordToggle ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className="input-group">
      {label && (
        <label htmlFor={inputId} className="input-label">
          {label}
          {required && <span className="input-required">*</span>}
        </label>
      )}
      
      <div className={`input-wrapper ${error ? 'has-error' : ''}`}>
        {icon && <span className="input-icon">{icon}</span>}
        
        <input
          type={inputType}
          id={inputId}
          name={name}
          value={value}
          placeholder={placeholder}
          onChange={onChange}
          onBlur={onBlur}
          className={`input-field ${error ? 'input-error' : ''} ${icon ? 'has-icon' : ''}`}
          required={required}
          {...props}
        />
        
        {showPasswordToggle && (
          <button
            type="button"
            className="password-toggle"
            onClick={togglePasswordVisibility}
            tabIndex={-1}
          >
            {showPassword ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                <line x1="1" y1="1" x2="23" y2="23"></line>
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            )}
          </button>
        )}
      </div>
      
      {error && <span className="input-error-text">{error}</span>}
    </div>
  );
};

export default Input;

