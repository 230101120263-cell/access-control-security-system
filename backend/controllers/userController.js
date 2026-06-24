const crypto = require('crypto');
const { ObjectId } = require('mongodb');
const User = require('../models/User');
const { getActivityLogs, logActivity } = require('../utils/logger');
const { getDB, toObjectId } = require('../config/db');
const { sendSecurityAlertEmail } = require('../utils/alertService');

const isValidId = (id) => ObjectId.isValid(id);

const canManagerManageTarget = (actorUser, targetUser) => {
  if (actorUser?.role !== User.ROLES.MANAGER) {
    return true;
  }

  if (!targetUser) {
    return false;
  }

  return targetUser.role === User.ROLES.USER && String(targetUser._id) !== String(actorUser.id || actorUser._id);
};

const canSecurityManageTarget = (actorUser, targetUser) => {
  if (actorUser?.role !== User.ROLES.SECURITY) {
    return true;
  }

  if (!targetUser) {
    return false;
  }

  return [User.ROLES.USER, User.ROLES.MANAGER].includes(targetUser.role)
    && String(targetUser._id) !== String(actorUser.id || actorUser._id);
};

const toUserResponse = (user) => ({
  id: user._id.toString(),
  _id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  managerId: user.managerId ? user.managerId.toString() : null,
  isActive: user.isActive,
  profilePhoto: user.profilePhoto || '',
  twoFactorEnabled: Boolean(user.twoFactorEnabled),
  activeDevices: user.activeDevices || [],
  lastLogin: user.lastLogin,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt
});

const buildUserFilters = ({ role, isActive, search }) => {
  const filter = {};

  if (role && Object.values(User.ROLES).includes(role)) {
    filter.role = role;
  }

  if (typeof isActive === 'string') {
    if (isActive === 'true') filter.isActive = true;
    if (isActive === 'false') filter.isActive = false;
  }

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];
  }

  return filter;
};

exports.getUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const filter = buildUserFilters(req.query);

    if (req.user.role === User.ROLES.MANAGER) {
      filter.role = User.ROLES.USER;

      if (req.query.myTeamOnly === 'true') {
        filter.managerId = toObjectId(req.user.id);
      }
    }

    if (req.user.role === User.ROLES.SECURITY) {
      filter.role = { $in: [User.ROLES.USER, User.ROLES.MANAGER] };
    }

    const total = await User.countUsers(filter);
    const users = await User.listUsers({ page, limit, filter });

    res.status(200).json({
      success: true,
      count: users.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      users: users.map(toUserResponse)
    });
  } catch (error) {
    console.error('GetUsers error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users'
    });
  }
};

exports.getUser = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const user = await User.findUserById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      user: toUserResponse(user)
    });
  } catch (error) {
    console.error('GetUser error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user'
    });
  }
};

exports.createUser = async (req, res) => {
  try {
    const {
      name,
      fullName,
      email,
      password,
      role,
      isActive,
      profilePhoto = ''
    } = req.body;

    const resolvedName = (name || fullName || '').trim();
    const resolvedRole = role || User.ROLES.USER;
    const resolvedPassword = password && String(password).trim().length > 0
      ? password
      : crypto.randomBytes(6).toString('base64url');

    const existingUser = await User.findUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists'
      });
    }

    if (!Object.values(User.ROLES).includes(resolvedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role'
      });
    }

    const user = await User.createUser({
      name: resolvedName,
      email,
      password: resolvedPassword,
      role: resolvedRole,
      isActive: typeof isActive === 'boolean' ? isActive : true,
      profilePhoto
    });

    await logActivity(req.user.id, 'user_created', `Created new user: ${email} with role: ${resolvedRole}`, req, {
      actorId: req.user.id,
      targetUserId: user._id.toString(),
      severity: 'info',
      outcome: 'success',
      metadata: {
        role: resolvedRole,
        isActive
      }
    });

    res.status(201).json({
      success: true,
      user: toUserResponse(user),
      temporaryPassword: password ? null : resolvedPassword
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Email already in use'
      });
    }

    console.error('CreateUser error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating user'
    });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { name, email, role, profilePhoto } = req.body;

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const user = await User.findUserById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!canManagerManageTarget(req.user, user)) {
      return res.status(403).json({
        success: false,
        message: 'Managers can only update regular users'
      });
    }

    if (req.user.role === User.ROLES.MANAGER && role) {
      return res.status(403).json({
        success: false,
        message: 'Managers are not allowed to change roles'
      });
    }

    if (email && email !== user.email) {
      const existingUser = await User.findUserByEmail(email);
      if (existingUser && existingUser._id.toString() !== req.params.id) {
        return res.status(400).json({
          success: false,
          message: 'Email already in use'
        });
      }
    }

    if (role && !Object.values(User.ROLES).includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role'
      });
    }

    const updateDoc = {};
    if (name) updateDoc.name = name;
    if (email) updateDoc.email = email.toLowerCase().trim();
    if (role) updateDoc.role = role;
    if (typeof profilePhoto === 'string') updateDoc.profilePhoto = profilePhoto;
    if (req.user.role === User.ROLES.MANAGER) updateDoc.managerId = toObjectId(req.user.id);

    const updatedUser = await User.updateUserById(req.params.id, updateDoc);

    await logActivity(req.user.id, 'user_updated', `Updated user ${updatedUser.email}`, req, {
      actorId: req.user.id,
      targetUserId: updatedUser._id.toString(),
      severity: 'info',
      outcome: 'success',
      metadata: {
        updateDoc
      }
    });

    res.status(200).json({
      success: true,
      user: toUserResponse(updatedUser)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Email already in use'
      });
    }

    console.error('UpdateUser error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating user'
    });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const user = await User.findUserById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user._id.toString() === req.user.id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete your own account'
      });
    }

    await User.deleteUserById(req.params.id);
    await logActivity(req.user.id, 'user_deleted', `Deleted user: ${user.email}`, req, {
      actorId: req.user.id,
      targetUserId: user._id.toString(),
      severity: 'high',
      outcome: 'success'
    });

    res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('DeleteUser error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting user'
    });
  }
};

exports.updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;

    if (!Object.values(User.ROLES).includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role'
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const user = await User.updateUserById(req.params.id, { role });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    await logActivity(req.user.id, 'role_changed', `Changed role of ${user.email} to ${role}`, req, {
      actorId: req.user.id,
      targetUserId: user._id.toString(),
      severity: 'high',
      outcome: 'success',
      metadata: {
        role
      }
    });

    res.status(200).json({
      success: true,
      user: toUserResponse(user)
    });
  } catch (error) {
    console.error('UpdateUserRole error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating user role'
    });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, email, profilePhoto } = req.body;

    const user = await User.findUserById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (email && email !== user.email) {
      const existingUser = await User.findUserByEmail(email);
      if (existingUser && existingUser._id.toString() !== req.user.id) {
        return res.status(400).json({
          success: false,
          message: 'Email already in use'
        });
      }
    }

    const updateDoc = {};
    if (name) updateDoc.name = name;
    if (email) updateDoc.email = email.toLowerCase().trim();
    if (typeof profilePhoto === 'string') updateDoc.profilePhoto = profilePhoto;

    const updatedUser = await User.updateUserById(req.user.id, updateDoc);

    await logActivity(req.user.id, 'profile_updated', 'Updated own profile details', req, {
      actorId: req.user.id,
      targetUserId: req.user.id,
      severity: 'info',
      outcome: 'success',
      metadata: {
        updateDoc
      }
    });

    res.status(200).json({
      success: true,
      user: toUserResponse(updatedUser)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Email already in use'
      });
    }

    console.error('UpdateProfile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating profile'
    });
  }
};

exports.updateOwnPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findUserById(req.user.id, { includePassword: true });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const isMatch = await User.comparePassword(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    await User.changePassword(req.user.id, newPassword);

    await logActivity(req.user.id, 'password_changed', 'Changed own password', req, {
      actorId: req.user.id,
      targetUserId: req.user.id,
      severity: 'high',
      outcome: 'success'
    });

    res.status(200).json({
      success: true,
      message: 'Password updated. Please login again on all devices.'
    });
  } catch (error) {
    console.error('UpdateOwnPassword error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating password'
    });
  }
};

exports.toggleOwn2FA = async (req, res) => {
  try {
    const { enabled } = req.body;

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'enabled must be a boolean'
      });
    }

    const updatedUser = await User.updateUserById(req.user.id, { twoFactorEnabled: enabled });

    await logActivity(req.user.id, 'two_factor_toggled', `2FA ${enabled ? 'enabled' : 'disabled'} by user`, req, {
      actorId: req.user.id,
      targetUserId: req.user.id,
      severity: 'high',
      outcome: 'success',
      metadata: {
        enabled
      }
    });

    res.status(200).json({
      success: true,
      user: toUserResponse(updatedUser)
    });
  } catch (error) {
    console.error('ToggleOwn2FA error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating 2FA setting'
    });
  }
};

exports.getOwnActiveDevices = async (req, res) => {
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
      devices: user.activeDevices || []
    });
  } catch (error) {
    console.error('GetOwnActiveDevices error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching active devices'
    });
  }
};

exports.revokeOwnDevice = async (req, res) => {
  try {
    const { deviceId } = req.params;

    await User.removeActiveDevice(req.user.id, deviceId);

    await logActivity(req.user.id, 'force_logout', `Revoked own device ${deviceId}`, req, {
      actorId: req.user.id,
      targetUserId: req.user.id,
      severity: 'high',
      outcome: 'success',
      metadata: {
        deviceId
      }
    });

    res.status(200).json({
      success: true,
      message: 'Device revoked successfully'
    });
  } catch (error) {
    console.error('RevokeOwnDevice error:', error);
    res.status(500).json({
      success: false,
      message: 'Error revoking device'
    });
  }
};

exports.resetUserPassword = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const targetUser = await User.findUserById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const temporaryPassword = crypto.randomBytes(6).toString('base64url');
    await User.changePassword(req.params.id, temporaryPassword);

    await sendSecurityAlertEmail({
      to: targetUser.email,
      subject: 'Your password was reset by administrator',
      message: `Your temporary password is: ${temporaryPassword}`
    });

    await logActivity(req.user.id, 'password_reset', `Admin reset password for ${targetUser.email}`, req, {
      actorId: req.user.id,
      targetUserId: targetUser._id.toString(),
      severity: 'high',
      outcome: 'success'
    });

    res.status(200).json({
      success: true,
      message: 'Password reset successfully',
      temporaryPassword
    });
  } catch (error) {
    console.error('ResetUserPassword error:', error);
    res.status(500).json({
      success: false,
      message: 'Error resetting password'
    });
  }
};

exports.forceLogoutUser = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    if (req.params.id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Use your profile device management to logout your own sessions'
      });
    }

    const targetUser = await User.findUserById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!canManagerManageTarget(req.user, targetUser)) {
      return res.status(403).json({
        success: false,
        message: 'Managers can only force logout regular users'
      });
    }

    if (!canSecurityManageTarget(req.user, targetUser)) {
      return res.status(403).json({
        success: false,
        message: 'Security role can only force logout manager/user accounts'
      });
    }

    await User.removeAllActiveDevices(req.params.id);

    await logActivity(req.user.id, 'force_logout', `Forced logout for ${targetUser.email}`, req, {
      actorId: req.user.id,
      targetUserId: targetUser._id.toString(),
      severity: 'high',
      outcome: 'success'
    });

    res.status(200).json({
      success: true,
      message: 'All active sessions revoked for the user'
    });
  } catch (error) {
    console.error('ForceLogoutUser error:', error);
    res.status(500).json({
      success: false,
      message: 'Error forcing logout'
    });
  }
};

exports.getDashboardStats = async (req, res) => {
  try {
    const db = getDB();
    const usersCollection = db.collection('users');
    const logsCollection = db.collection('logs');

    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      adminCount,
      managerCount,
      securityCount,
      userCount,
      accessDeniedCount,
      recentActivityResult,
      recentAlerts,
      trendBuckets,
      activeSessionsAgg
    ] = await Promise.all([
      User.countUsers(),
      User.countUsers({ role: User.ROLES.ADMIN }),
      User.countUsers({ role: User.ROLES.MANAGER }),
      User.countUsers({ role: User.ROLES.SECURITY }),
      User.countUsers({ role: User.ROLES.USER }),
      logsCollection.countDocuments({ action: 'access_denied', createdAt: { $gte: oneDayAgo } }),
      getActivityLogs({ page: 1, limit: 6 }),
      logsCollection
        .find({ severity: { $in: ['high', 'critical'] }, createdAt: { $gte: oneDayAgo } })
        .sort({ createdAt: -1 })
        .limit(8)
        .toArray(),
      logsCollection
        .aggregate([
          { $match: { createdAt: { $gte: oneDayAgo } } },
          {
            $group: {
              _id: {
                hour: { $hour: '$createdAt' }
              },
              count: { $sum: 1 }
            }
          },
          { $sort: { '_id.hour': 1 } }
        ])
        .toArray(),
      usersCollection
        .aggregate([
          { $unwind: { path: '$activeDevices', preserveNullAndEmptyArrays: false } },
          {
            $match: {
              'activeDevices.lastSeen': { $gte: oneDayAgo }
            }
          },
          { $count: 'activeSessions' }
        ])
        .toArray()
    ]);

    const trendMap = trendBuckets.reduce((acc, item) => {
      acc[item._id.hour] = item.count;
      return acc;
    }, {});

    const trend = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      count: trendMap[hour] || 0
    }));

    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        adminCount,
        managerCount,
        securityCount,
        userCount,
        activeSessions: activeSessionsAgg[0]?.activeSessions || 0,
        accessDeniedCount
      },
      todayActivityTrend: trend,
      recentActivities: recentActivityResult.logs,
      recentAlerts
    });
  } catch (error) {
    console.error('GetDashboardStats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard stats'
    });
  }
};

exports.toggleUserStatus = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const user = await User.findUserById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!canManagerManageTarget(req.user, user)) {
      return res.status(403).json({
        success: false,
        message: 'Managers can only block/unblock regular users'
      });
    }

    if (!canSecurityManageTarget(req.user, user)) {
      return res.status(403).json({
        success: false,
        message: 'Security role can only block/unblock manager/user accounts'
      });
    }

    if (user._id.toString() === req.user.id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot change your own account status'
      });
    }

    const updatedUser = await User.updateUserById(req.params.id, {
      isActive: !user.isActive
    });

    if (req.user.role === User.ROLES.MANAGER) {
      await User.updateUserById(req.params.id, { managerId: toObjectId(req.user.id) });
    }

    if (!updatedUser.isActive) {
      await User.removeAllActiveDevices(req.params.id);

      if (req.user.role === User.ROLES.MANAGER) {
        await User.updateUserById(req.params.id, { managerId: toObjectId(req.user.id) });
      }
    }

    await logActivity(
      req.user.id,
      'user_updated',
      `${updatedUser.isActive ? 'Activated' : 'Deactivated'} user: ${updatedUser.email}`,
      req,
      {
        actorId: req.user.id,
        targetUserId: updatedUser._id.toString(),
        severity: 'high',
        outcome: 'success',
        metadata: {
          isActive: updatedUser.isActive
        }
      }
    );

    res.status(200).json({
      success: true,
      message: `User ${updatedUser.isActive ? 'activated' : 'deactivated'} successfully`,
      user: toUserResponse(updatedUser)
    });
  } catch (error) {
    console.error('ToggleUserStatus error:', error);
    res.status(500).json({
      success: false,
      message: 'Error toggling user status'
    });
  }
};

exports.getMyAccess = async (req, res) => {
  try {
    const role = req.user?.role || User.ROLES.USER;

    const accessByRole = {
      admin: {
        canAccess: [
          'Dashboard metrics and alerts',
          'User management (create, edit, delete)',
          'Role assignment and block/unblock',
          'Reset password and force logout',
          'Activity logs with CSV export',
          'Own profile, password, 2FA, active devices'
        ],
        canAccessActions: [
          { label: 'Dashboard metrics and alerts', path: '/dashboard' },
          { label: 'User management', path: '/users' },
          { label: 'Activity logs', path: '/activity' },
          { label: 'Profile and security settings', path: '/profile#security-settings' }
        ],
        restricted: []
      },
      manager: {
        canAccess: [
          'Dashboard metrics and alerts',
          'Team users list and profile view',
          'Edit regular users basic details',
          'Block/unblock regular users',
          'Force logout regular users',
          'Activity logs with filters and CSV export',
          'Own profile, password, 2FA, active devices'
        ],
        canAccessActions: [
          { label: 'Dashboard', path: '/dashboard' },
          { label: 'Team user management', path: '/users' },
          { label: 'My Team Only view', path: '/users?myTeamOnly=true' },
          { label: 'Block/unblock regular users', path: '/users' },
          { label: 'Force logout regular users', path: '/users' },
          { label: 'Activity logs', path: '/activity' },
          { label: 'Profile and security settings', path: '/profile#security-settings' }
        ],
        restricted: [
          'Create user',
          'Delete user',
          'Role assignment',
          'Password reset for other users',
          'Manage admin/manager/security accounts'
        ]
      },
      security: {
        canAccess: [
          'Dashboard security metrics and alerts',
          'Security incident triage center',
          'Block/unblock manager and user accounts',
          'Force logout suspicious manager/user sessions',
          'Activity logs with filters and CSV export',
          'Own profile, password, 2FA, active devices'
        ],
        canAccessActions: [
          { label: 'Dashboard security metrics', path: '/dashboard' },
          { label: 'Security Center', path: '/security-center' },
          { label: 'User risk controls', path: '/users' },
          { label: 'Activity logs', path: '/activity' },
          { label: 'Profile and security settings', path: '/profile#security-settings' }
        ],
        restricted: [
          'User create/edit/delete details',
          'Role assignment',
          'Password reset for other users'
        ]
      },
      user: {
        canAccess: [
          'Personal dashboard',
          'Own profile update',
          'Change password',
          'Enable/disable 2FA',
          'View and revoke own active devices'
        ],
        canAccessActions: [
          { label: 'Personal dashboard', path: '/dashboard' },
          { label: 'Own profile update', path: '/profile#profile-overview' },
          { label: 'Change password', path: '/profile#password-settings' },
          { label: 'Enable/disable 2FA', path: '/profile#two-factor-settings' },
          { label: 'View and revoke own active devices', path: '/profile#active-devices' }
        ],
        restricted: [
          'Dashboard security metrics',
          'User management',
          'Activity logs',
          'Role assignment',
          'Admin security operations'
        ]
      }
    };

    const access = accessByRole[role] || accessByRole.user;

    res.status(200).json({
      success: true,
      role,
      ...access
    });
  } catch (error) {
    console.error('GetMyAccess error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching access capabilities'
    });
  }
};
