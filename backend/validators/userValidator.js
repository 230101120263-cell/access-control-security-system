const { body, param, query } = require('express-validator');

const allowedRoles = ['admin', 'manager', 'security', 'user'];

/**
 * Validation rules for creating a user
 */
exports.createUserRules = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),

  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Full name must be between 2 and 50 characters'),
  
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  
  body('password')
    .optional()
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  
  body('role')
    .optional()
    .isIn(allowedRoles)
    .withMessage('Invalid role. Must be admin, manager, security, or user'),

  body().custom((value) => {
    const providedName = value?.name || value?.fullName;
    if (!providedName || String(providedName).trim().length < 2) {
      throw new Error('Name is required');
    }
    return true;
  }),

  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),

  body('profilePhoto')
    .optional()
    .isString()
    .withMessage('profilePhoto must be a string')
];

/**
 * Validation rules for updating a user
 */
exports.updateUserRules = [
  param('id')
    .isMongoId()
    .withMessage('Invalid user ID'),
  
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  
  body('role')
    .optional()
    .isIn(allowedRoles)
    .withMessage('Invalid role'),
  
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),

  body('profilePhoto')
    .optional()
    .isString()
    .withMessage('profilePhoto must be a string')
];

/**
 * Validation rules for user ID parameter
 */
exports.userIdRules = [
  param('id')
    .isMongoId()
    .withMessage('Invalid user ID')
];

/**
 * Validation rules for role update
 */
exports.updateRoleRules = [
  param('id')
    .isMongoId()
    .withMessage('Invalid user ID'),
  
  body('role')
    .notEmpty()
    .withMessage('Role is required')
    .isIn(allowedRoles)
    .withMessage('Invalid role')
];

/**
 * Validation rules for current profile update
 */
exports.updateProfileRules = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),

  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),

  body('profilePhoto')
    .optional()
    .isString()
    .withMessage('profilePhoto must be a string')
];

exports.updateOwnPasswordRules = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),

  body('newPassword')
    .notEmpty()
    .withMessage('New password is required')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters')
    .matches(/(?=.*[A-Z])(?=.*[a-z])(?=.*\d)/)
    .withMessage('New password must include uppercase, lowercase, and a number')
];

exports.toggle2FARules = [
  body('enabled')
    .isBoolean()
    .withMessage('enabled must be a boolean')
];

/**
 * Validation for users listing query params
 */
exports.listUsersRules = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit must be an integer between 1 and 100'),

  query('role')
    .optional()
    .isIn(allowedRoles)
    .withMessage('Invalid role filter'),

  query('isActive')
    .optional()
    .isIn(['true', 'false'])
    .withMessage('isActive must be true or false'),

  query('myTeamOnly')
    .optional()
    .isIn(['true', 'false'])
    .withMessage('myTeamOnly must be true or false')
];

