const { ObjectId } = require('mongodb');
const Log = require('../models/Log');

/**
 * Log an activity
 * @param {string} userId - User ID
 * @param {string} action - Action type
 * @param {string} description - Description of the action
 * @param {object} req - Express request object (optional, for IP and user agent)
 */
const logActivity = async (userId, action, description, req = null, extra = {}) => {
  try {
    if (!Log.ACTIONS.includes(action)) {
      return;
    }

    // Add IP address and user agent if request object is provided
    const ipAddress = req ? (req.ip || req.connection?.remoteAddress || 'unknown') : 'unknown';
    const userAgent = req ? (req.get('user-agent') || 'unknown') : 'unknown';

    await Log.createLog({
      userId,
      action,
      description,
      ipAddress,
      userAgent,
      ...extra
    });
  } catch (error) {
    // Log errors to console but don't throw - logging should not break the app
    console.error('Error logging activity:', error);
  }
};

/**
 * Get activity logs
 * @param {object} options - Query options
 * @returns {Promise<Array>}
 */
const getActivityLogs = async (options = {}) => {
  try {
    const {
      userId,
      action,
      severity,
      outcome,
      incidentStatus,
      startDate,
      endDate,
      limit = 50,
      page = 1
    } = options;
    
    const query = {};
    if (userId && ObjectId.isValid(userId)) query.userId = new ObjectId(userId);
    if (action) query.action = action;
    if (severity) query.severity = severity;
    if (outcome) query.outcome = outcome;
    if (incidentStatus) query.incidentStatus = incidentStatus;

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const logs = await Log.getLogs({
      query,
      page,
      limit
    });

    const total = await Log.countLogs(query);

    return {
      logs,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      query
    };
  } catch (error) {
    console.error('Error getting activity logs:', error);
    throw error;
  }
};

const logSecurityAlert = async ({ userId, actorId, req, description, metadata = {} }) => {
  await logActivity(userId, 'security_alert', description, req, {
    actorId,
    targetUserId: userId,
    severity: 'high',
    outcome: 'warning',
    metadata
  });
};

module.exports = {
  logActivity,
  getActivityLogs,
  logSecurityAlert
};

