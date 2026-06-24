const express = require('express');
const router = express.Router();
const { register, login, getMe, logout } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { validate } = require('../middleware/validate');
const { registerRules, loginRules } = require('../validators/authValidator');

const authRateLimit = createRateLimiter({ keyPrefix: 'auth', windowMs: 10 * 60 * 1000, maxRequests: 120 });
const loginRateLimit = createRateLimiter({ keyPrefix: 'login', windowMs: 10 * 60 * 1000, maxRequests: 15 });

router.use(authRateLimit);

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', registerRules, validate, register);

/**
 * @route   POST /api/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post('/login', loginRateLimit, loginRules, validate, login);

/**
 * @route   GET /api/auth/me
 * @desc    Get current user
 * @access  Private
 */
router.get('/me', protect, getMe);

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user
 * @access  Private
 */
router.post('/logout', protect, logout);

module.exports = router;

