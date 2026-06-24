const bcrypt = require('bcryptjs');
const { ObjectId } = require('mongodb');
const { getDB, toObjectId } = require('../config/db');

/**
 * User Roles Enum
 */
const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  SECURITY: 'security',
  USER: 'user'
};

const memoryUsers = new Map();

const usersCollection = () => {
  try {
    return getDB().collection('users');
  } catch (_error) {
    return null;
  }
};

const toIdString = (value) => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value instanceof ObjectId) return value.toString();
  if (typeof value === 'object' && typeof value.toString === 'function') return value.toString();
  return String(value);
};

const cloneUser = (user) => {
  if (!user) return null;

  return {
    ...user,
    _id: user._id instanceof ObjectId ? user._id : new ObjectId(toIdString(user._id)),
    managerId: user.managerId ? (user.managerId instanceof ObjectId ? user.managerId : new ObjectId(toIdString(user.managerId))) : null,
    activeDevices: Array.isArray(user.activeDevices) ? user.activeDevices.map((device) => ({ ...device })) : []
  };
};

const getMemoryUserById = (id) => memoryUsers.get(toIdString(id)) || null;

const saveMemoryUser = (user) => {
  const normalized = cloneUser(user);
  memoryUsers.set(normalized._id.toString(), normalized);
  return normalized;
};

const getFilteredMemoryUsers = (filter = {}) => {
  const entries = Array.from(memoryUsers.values());

  return entries.filter((user) => {
    if (filter.role) {
      if (typeof filter.role === 'object' && Array.isArray(filter.role.$in)) {
        if (!filter.role.$in.includes(user.role)) return false;
      } else if (user.role !== filter.role) {
        return false;
      }
    }

    if (typeof filter.isActive === 'boolean' && user.isActive !== filter.isActive) {
      return false;
    }

    if (filter.managerId && toIdString(user.managerId) !== toIdString(filter.managerId)) {
      return false;
    }

    if (Array.isArray(filter.$or) && filter.$or.length > 0) {
      const matches = filter.$or.some((condition) => {
        const [field, expression] = Object.entries(condition)[0] || [];
        if (!field || !expression || !expression.$regex) return false;
        const value = String(user[field] || '');
        const regex = new RegExp(expression.$regex, expression.$options || '');
        return regex.test(value);
      });

      if (!matches) return false;
    }

    return true;
  });
};

const sanitizeUser = (user) => {
  if (!user) return null;
  const { password: _password, ...rest } = user;
  return rest;
};

const createUser = async ({ name, email, password, role = ROLES.USER, isActive = true, profilePhoto = '', managerId = null }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);
  const now = new Date();

  const doc = {
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role,
    isActive,
    managerId: managerId ? toObjectId(String(managerId)) : null,
    profilePhoto,
    twoFactorEnabled: false,
    failedLoginAttempts: 0,
    lockUntil: null,
    forceLogoutAt: null,
    activeDevices: [],
    createdAt: now,
    updatedAt: now
  };

  const collection = usersCollection();

  if (collection) {
    const result = await collection.insertOne(doc);
    return { _id: result.insertedId, ...doc };
  }

  const memoryDoc = {
    _id: new ObjectId(),
    ...doc
  };

  saveMemoryUser(memoryDoc);
  return cloneUser(memoryDoc);
};

const findUserByEmail = async (email, options = {}) => {
  const includePassword = Boolean(options.includePassword);
  const collection = usersCollection();
  const normalizedEmail = email.toLowerCase().trim();

  const user = collection
    ? await collection.findOne({ email: normalizedEmail })
    : Array.from(memoryUsers.values()).find((item) => item.email === normalizedEmail) || null;

  return includePassword ? user : sanitizeUser(user);
};

const findUserById = async (id, options = {}) => {
  const includePassword = Boolean(options.includePassword);
  const collection = usersCollection();
  const user = collection
    ? await collection.findOne({ _id: toObjectId(id) })
    : getMemoryUserById(id);

  return includePassword ? user : sanitizeUser(user);
};

const listUsers = async ({ page = 1, limit = 10, filter = {} } = {}) => {
  const skip = (page - 1) * limit;
  const collection = usersCollection();

  if (collection) {
    const users = await collection
      .find(filter, { projection: { password: 0 } })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();

    return users;
  }

  const users = getFilteredMemoryUsers(filter)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(skip, skip + limit)
    .map((user) => sanitizeUser(user));

  return users;
};

const countUsers = async (filter = {}) => {
  const collection = usersCollection();
  if (collection) {
    return collection.countDocuments(filter);
  }

  return getFilteredMemoryUsers(filter).length;
};

const comparePassword = async (enteredPassword, hashedPassword) => bcrypt.compare(enteredPassword, hashedPassword);

const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

const updateUserById = async (id, fieldsToSet) => {
  const now = new Date();
  const update = { ...fieldsToSet, updatedAt: now };
  const collection = usersCollection();

  if (collection) {
    const result = await collection.findOneAndUpdate(
      { _id: toObjectId(id) },
      { $set: update },
      { returnDocument: 'after', projection: { password: 0 } }
    );

    return result?.value || result;
  }

  const current = getMemoryUserById(id);
  if (!current) return null;

  const merged = {
    ...current,
    ...update
  };

  saveMemoryUser(merged);
  return sanitizeUser(merged);
};

const deleteUserById = async (id) => {
  const collection = usersCollection();
  if (collection) {
    return collection.deleteOne({ _id: toObjectId(id) });
  }

  const existed = memoryUsers.delete(toIdString(id));
  return { deletedCount: existed ? 1 : 0 };
};

const recordFailedLoginAttempt = async (id, { maxAttempts = 5, lockMinutes = 15 } = {}) => {
  const collection = usersCollection();
  const userObjectId = toObjectId(id);
  const currentUser = collection
    ? await collection.findOne({ _id: userObjectId }, { projection: { failedLoginAttempts: 1 } })
    : getMemoryUserById(id);

  const attempts = (currentUser?.failedLoginAttempts || 0) + 1;
  const updateDoc = {
    failedLoginAttempts: attempts,
    updatedAt: new Date()
  };

  if (attempts >= maxAttempts) {
    updateDoc.lockUntil = new Date(Date.now() + lockMinutes * 60 * 1000);
  }

  if (collection) {
    await collection.updateOne({ _id: userObjectId }, { $set: updateDoc });
  } else {
    const current = getMemoryUserById(id);
    if (current) {
      saveMemoryUser({ ...current, ...updateDoc });
    }
  }

  return {
    attempts,
    locked: Boolean(updateDoc.lockUntil),
    lockUntil: updateDoc.lockUntil || null
  };
};

const clearFailedLoginState = async (id) => {
  const collection = usersCollection();
  const updateDoc = {
    failedLoginAttempts: 0,
    lockUntil: null,
    updatedAt: new Date()
  };

  if (collection) {
    await collection.updateOne(
      { _id: toObjectId(id) },
      {
        $set: updateDoc
      }
    );
    return;
  }

  const current = getMemoryUserById(id);
  if (current) {
    saveMemoryUser({ ...current, ...updateDoc });
  }
};

const upsertActiveDevice = async (id, { deviceId, ipAddress = 'unknown', userAgent = 'unknown' }) => {
  if (!deviceId) {
    return null;
  }

  const now = new Date();
  const collection = usersCollection();
  const userObjectId = toObjectId(id);

  if (collection) {
    const existing = await collection.findOne(
      { _id: userObjectId, 'activeDevices.deviceId': deviceId },
      { projection: { _id: 1 } }
    );

    if (existing) {
      await collection.updateOne(
        { _id: userObjectId, 'activeDevices.deviceId': deviceId },
        {
          $set: {
            'activeDevices.$.ipAddress': ipAddress,
            'activeDevices.$.userAgent': userAgent,
            'activeDevices.$.lastSeen': now,
            updatedAt: now
          }
        }
      );
      return null;
    }
  } else {
    const current = getMemoryUserById(id);
    if (!current) return null;

    const activeDevices = Array.isArray(current.activeDevices) ? [...current.activeDevices] : [];
    const existingDeviceIndex = activeDevices.findIndex((device) => device.deviceId === deviceId);

    if (existingDeviceIndex >= 0) {
      activeDevices[existingDeviceIndex] = {
        ...activeDevices[existingDeviceIndex],
        ipAddress,
        userAgent,
        lastSeen: now
      };
      saveMemoryUser({ ...current, activeDevices, updatedAt: now });
      return null;
    }
  }

  const deviceDoc = {
    deviceId,
    ipAddress,
    userAgent,
    createdAt: now,
    lastSeen: now
  };

  if (collection) {
    await collection.updateOne(
      { _id: userObjectId },
      {
        $push: { activeDevices: deviceDoc },
        $set: { updatedAt: now }
      }
    );
  } else {
    const current = getMemoryUserById(id);
    if (current) {
      const activeDevices = Array.isArray(current.activeDevices) ? [...current.activeDevices, deviceDoc] : [deviceDoc];
      saveMemoryUser({ ...current, activeDevices, updatedAt: now });
    }
  }

  return deviceDoc;
};

const removeActiveDevice = async (id, deviceId) => {
  const collection = usersCollection();
  if (collection) {
    await collection.updateOne(
      { _id: toObjectId(id) },
      {
        $pull: { activeDevices: { deviceId } },
        $set: { updatedAt: new Date() }
      }
    );
    return;
  }

  const current = getMemoryUserById(id);
  if (current) {
    const activeDevices = (current.activeDevices || []).filter((device) => device.deviceId !== deviceId);
    saveMemoryUser({ ...current, activeDevices, updatedAt: new Date() });
  }
};

const removeAllActiveDevices = async (id) => {
  const collection = usersCollection();
  const updateDoc = {
    activeDevices: [],
    forceLogoutAt: new Date(),
    updatedAt: new Date()
  };

  if (collection) {
    await collection.updateOne(
      { _id: toObjectId(id) },
      {
        $set: updateDoc
      }
    );
    return;
  }

  const current = getMemoryUserById(id);
  if (current) {
    saveMemoryUser({ ...current, ...updateDoc });
  }
};

const changePassword = async (id, newPassword) => {
  const hashedPassword = await hashPassword(newPassword);
  const collection = usersCollection();
  const updateDoc = {
    password: hashedPassword,
    forceLogoutAt: new Date(),
    failedLoginAttempts: 0,
    lockUntil: null,
    activeDevices: [],
    updatedAt: new Date()
  };

  if (collection) {
    await collection.updateOne(
      { _id: toObjectId(id) },
      {
        $set: updateDoc
      }
    );
    return;
  }

  const current = getMemoryUserById(id);
  if (current) {
    saveMemoryUser({ ...current, ...updateDoc });
  }
};

module.exports = {
  ROLES,
  createUser,
  findUserByEmail,
  findUserById,
  listUsers,
  countUsers,
  comparePassword,
  hashPassword,
  updateUserById,
  deleteUserById,
  recordFailedLoginAttempt,
  clearFailedLoginState,
  upsertActiveDevice,
  removeActiveDevice,
  removeAllActiveDevices,
  changePassword
};

