const express = require('express');
const router = express.Router();
const { getLogs, getSecurityAlerts, updateSecurityAlertStatus } = require('../controllers/logController');
const { protect, authorize } = require('../middleware/auth');

/**
 * @route   GET /api/logs
 * @desc    Get activity logs
 * @access  Private (Admin, Manager, Security)
 */
router.get('/', protect, authorize('admin', 'manager', 'security'), getLogs);
router.get('/alerts', protect, authorize('admin', 'security'), getSecurityAlerts);
router.patch('/alerts/:id/status', protect, authorize('admin', 'security'), updateSecurityAlertStatus);

module.exports = router;

