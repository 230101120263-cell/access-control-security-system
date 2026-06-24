const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { logActivity } = require('../utils/logger');

/**
 * Protect routes - Verify JWT token
 * @description Verifies token from Authorization header and attaches user to request
 */
exports.protect = async (req, res, next) => {
  let token;

  // Check for token in Authorization header (Bearer token)
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    // Extract token from "Bearer <token>"
    token = req.headers.authorization.split(' ')[1];
  }

  // Check if token exists
  if (!token) {
    await logActivity(null, 'access_denied', 'Access denied: missing authentication token', req, {
      severity: 'medium',
      outcome: 'failed'
    });

    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route'
    });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get user from token
    req.user = await User.findUserById(decoded.id);

    if (!req.user) {
      await logActivity(null, 'access_denied', `Access denied: user not found for token subject ${decoded.id}`, req, {
        severity: 'high',
        outcome: 'failed'
      });

      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    if (req.user.forceLogoutAt && decoded.iat * 1000 < new Date(req.user.forceLogoutAt).getTime()) {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please login again.'
      });
    }

    if (req.user.isActive === false) {
      await logActivity(req.user._id.toString(), 'access_denied', 'Access denied: account is deactivated', req, {
        actorId: req.user._id.toString(),
        targetUserId: req.user._id.toString(),
        severity: 'high',
        outcome: 'failed'
      });

      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Contact administrator.'
      });
    }

    req.user.id = req.user._id.toString();

    next();
  } catch (error) {
    await logActivity(null, 'access_denied', 'Access denied: invalid or expired token', req, {
      severity: 'medium',
      outcome: 'failed'
    });

    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route'
    });
  }
};

/**
 * Grant access to specific roles
 * @param {...string} roles - Roles allowed to access the route
 */
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      logActivity(req.user.id, 'access_denied', `Access denied: role '${req.user.role}' cannot access this route`, req, {
        actorId: req.user.id,
        targetUserId: req.user.id,
        severity: 'medium',
        outcome: 'failed',
        metadata: {
          allowedRoles: roles
        }
      });

      return res.status(403).json({
        success: false,
        message: `Role '${req.user.role}' is not authorized to access this route`
      });
    }
    next();
  };
};

