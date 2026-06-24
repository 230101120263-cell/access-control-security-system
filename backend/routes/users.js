const express = require('express');
const router = express.Router();
const {
  getUsers,
  getUser,
  createUser,
  updateUser,
  deleteUser,
  updateUserRole,
  updateProfile,
  updateOwnPassword,
  toggleOwn2FA,
  getOwnActiveDevices,
  revokeOwnDevice,
  getMyAccess,
  getDashboardStats,
  toggleUserStatus,
  resetUserPassword,
  forceLogoutUser
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createUserRules,
  updateUserRules,
  userIdRules,
  updateRoleRules,
  updateProfileRules,
  updateOwnPasswordRules,
  toggle2FARules,
  listUsersRules
} = require('../validators/userValidator');

/**
 * All routes require authentication
 */
router.use(protect);

/**
 * @route   PUT /api/users/profile
 * @desc    Update current user profile
 * @access  Private (All authenticated users)
 */
router.put('/profile', updateProfileRules, validate, updateProfile);
router.put('/profile/password', updateOwnPasswordRules, validate, updateOwnPassword);
router.put('/profile/2fa', toggle2FARules, validate, toggleOwn2FA);
router.get('/profile/devices', getOwnActiveDevices);
router.delete('/profile/devices/:deviceId', revokeOwnDevice);
router.get('/profile/access', getMyAccess);

/**
 * @route   GET /api/users/stats
 * @desc    Get dashboard statistics
 * @access  Private (Admin, Manager, Security)
 */
router.get('/stats', authorize('admin', 'manager', 'security'), getDashboardStats);

/**
 * @route   GET /api/users
 * @desc    Get all users
 * @access  Private (Admin, Manager, Security)
 */
router.get('/', authorize('admin', 'manager', 'security'), listUsersRules, validate, getUsers);

/**
 * @route   POST /api/users
 * @desc    Create a new user
 * @access  Private (Admin)
 */
router.post('/', authorize('admin'), createUserRules, validate, createUser);

/**
 * @route   GET /api/users/:id
 * @desc    Get single user
 * @access  Private (Admin, Manager, Security)
 */
router.get('/:id', authorize('admin', 'manager', 'security'), userIdRules, validate, getUser);

/**
 * @route   PUT /api/users/:id
 * @desc    Update user
 * @access  Private (Admin, Manager)
 */
router.put('/:id', authorize('admin', 'manager'), updateUserRules, validate, updateUser);

/**
 * @route   DELETE /api/users/:id
 * @desc    Delete user
 * @access  Private (Admin)
 */
router.delete('/:id', authorize('admin'), userIdRules, validate, deleteUser);

/**
 * @route   PUT /api/users/:id/role
 * @desc    Update user role
 * @access  Private (Admin)
 */
router.put('/:id/role', authorize('admin'), updateRoleRules, validate, updateUserRole);

/**
 * @route   PUT /api/users/:id/toggle-status
 * @desc    Toggle user active status
 * @access  Private (Admin, Manager, Security)
 */
router.put('/:id/toggle-status', authorize('admin', 'manager', 'security'), userIdRules, validate, toggleUserStatus);
router.post('/:id/reset-password', authorize('admin'), userIdRules, validate, resetUserPassword);
router.post('/:id/force-logout', authorize('admin', 'manager', 'security'), userIdRules, validate, forceLogoutUser);

module.exports = router;

