const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { logActivity, logSecurityAlert } = require('../utils/logger');
const { sendSecurityAlertEmail } = require('../utils/alertService');

/**
 * Generate JWT Token
 * @param {string} id - User ID
 * @param {string} role - User role
 * @returns {string}
 */
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

/**
 * @desc    Register new user
 * @route   POST /api/auth/register
 * @access  Public
 */
exports.register = async (req, res) => {
  try {
    const { fullName, email, password, role } = req.body;

    // Validate input
    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide full name, email and password'
      });
    }

    // Check if user exists
    const existingUser = await User.findUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered'
      });
    }

    // Validate role if provided
    let userRole = User.ROLES.USER;
    if (role && Object.values(User.ROLES).includes(role)) {
      userRole = role;
    }

    const user = await User.createUser({
      name: fullName,
      email,
      password,
      role: userRole
    });

    // Log user creation
    await logActivity(user._id.toString(), 'user_created', `New user registered with role: ${userRole}`, req);

    // Generate token
    const token = generateToken(user._id.toString(), user.role);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({
      success: false,
      message: 'Error registering user'
    });
  }
};

/**
 * @desc    Login user
 * @route   POST /api/auth/login
 * @access  Public
 */
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email?.toLowerCase().trim();

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    const user = await User.findUserByEmail(normalizedEmail, { includePassword: true });

    if (!user) {
      await logActivity(null, 'failed_login', `Failed login: unknown email ${normalizedEmail}`, req, {
        severity: 'medium',
        outcome: 'failed',
        metadata: {
          email: normalizedEmail
        }
      });

      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    if (user.lockUntil && new Date(user.lockUntil) > new Date()) {
      await logActivity(user._id.toString(), 'failed_login', 'Failed login: account is locked', req, {
        actorId: user._id.toString(),
        targetUserId: user._id.toString(),
        severity: 'high',
        outcome: 'failed',
        metadata: {
          lockUntil: user.lockUntil
        }
      });

      return res.status(423).json({
        success: false,
        message: 'Account temporarily locked due to repeated failed logins. Try again later.',
        lockUntil: user.lockUntil
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Contact administrator.'
      });
    }

    // Check if password matches
    const isMatch = await User.comparePassword(password, user.password);

    if (!isMatch) {
      const lockResult = await User.recordFailedLoginAttempt(user._id.toString());

      await logActivity(user._id.toString(), 'failed_login', 'Failed login: invalid password', req, {
        actorId: user._id.toString(),
        targetUserId: user._id.toString(),
        severity: lockResult.locked ? 'high' : 'medium',
        outcome: 'failed',
        metadata: {
          failedAttempts: lockResult.attempts,
          lockUntil: lockResult.lockUntil
        }
      });

      if (lockResult.locked) {
        await logSecurityAlert({
          userId: user._id.toString(),
          actorId: user._id.toString(),
          req,
          description: 'Account locked due to repeated failed login attempts',
          metadata: {
            lockUntil: lockResult.lockUntil,
            failedAttempts: lockResult.attempts
          }
        });

        await sendSecurityAlertEmail({
          to: user.email,
          subject: 'Security Alert: Account Temporarily Locked',
          message: 'Your account was locked after repeated failed login attempts.'
        });
      }

      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    await User.clearFailedLoginState(user._id.toString());

    const deviceId = req.get('x-device-id') || `${req.ip || 'unknown'}:${req.get('user-agent') || 'unknown'}`;
    const newDevice = await User.upsertActiveDevice(user._id.toString(), {
      deviceId,
      ipAddress: req.ip || req.connection?.remoteAddress || 'unknown',
      userAgent: req.get('user-agent') || 'unknown'
    });

    await User.updateUserById(user._id.toString(), { lastLogin: new Date() });

    // Log successful login
    await logActivity(user._id.toString(), 'login', 'User logged in successfully', req, {
      actorId: user._id.toString(),
      targetUserId: user._id.toString(),
      severity: 'info',
      outcome: 'success',
      metadata: {
        deviceId,
        newDevice: Boolean(newDevice)
      }
    });

    if (newDevice) {
      await logSecurityAlert({
        userId: user._id.toString(),
        actorId: user._id.toString(),
        req,
        description: 'Suspicious login detected from a new device',
        metadata: {
          deviceId,
          ipAddress: newDevice.ipAddress,
          userAgent: newDevice.userAgent
        }
      });

      await sendSecurityAlertEmail({
        to: user.email,
        subject: 'Security Alert: New Device Login',
        message: 'A new device signed in to your account. If this was not you, reset your password immediately.'
      });
    }

    // Generate token
    const token = generateToken(user._id.toString(), user.role);

    res.json({
      success: true,
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        profilePhoto: user.profilePhoto || '',
        twoFactorEnabled: Boolean(user.twoFactorEnabled),
        activeDevicesCount: Array.isArray(user.activeDevices) ? user.activeDevices.length : 0,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Error logging in'
    });
  }
};

/**
 * @desc    Get current user
 * @route   GET /api/auth/me
 * @access  Private
 */
exports.getMe = async (req, res) => {
  try {
    const user = await User.findUserById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        profilePhoto: user.profilePhoto || '',
        twoFactorEnabled: Boolean(user.twoFactorEnabled),
        activeDevices: user.activeDevices || [],
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('GetMe error:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting user'
    });
  }
};

/**
 * @desc    Logout user
 * @route   POST /api/auth/logout
 * @access  Private
 */
exports.logout = async (req, res) => {
  try {
    const deviceId = req.get('x-device-id');
    if (deviceId) {
      await User.removeActiveDevice(req.user.id, deviceId);
    }

    // Log logout activity
    await logActivity(req.user.id, 'logout', 'User logged out', req, {
      actorId: req.user.id,
      targetUserId: req.user.id,
      metadata: {
        deviceId: deviceId || null
      }
    });

    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Error logging out'
    });
  }
};

