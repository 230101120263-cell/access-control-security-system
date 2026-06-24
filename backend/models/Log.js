const { getDB, toObjectId } = require('../config/db');

const ACTIONS = [
  'login',
  'logout',
  'failed_login',
  'access_denied',
  'user_created',
  'user_updated',
  'user_deleted',
  'role_changed',
  'password_reset',
  'password_changed',
  'force_logout',
  'profile_updated',
  'two_factor_toggled',
  'security_alert'
];

const logsCollection = () => getDB().collection('logs');

const createLog = async ({
  userId,
  action,
  description,
  ipAddress,
  userAgent,
  actorId,
  targetUserId,
  severity = 'info',
  outcome = 'success',
  metadata = {}
}) => {
  const now = new Date();

  const normalizedUserId = userId ? toObjectId(String(userId)) : null;
  const normalizedActorId = actorId ? toObjectId(String(actorId)) : normalizedUserId;
  const normalizedTargetUserId = targetUserId ? toObjectId(String(targetUserId)) : normalizedUserId;

  const doc = {
    userId: normalizedUserId,
    actorId: normalizedActorId,
    targetUserId: normalizedTargetUserId,
    action,
    description: description || '',
    severity,
    outcome,
    metadata,
    incidentStatus: action === 'security_alert' ? 'open' : null,
    incidentNotes: '',
    incidentStatusUpdatedAt: action === 'security_alert' ? now : null,
    incidentStatusUpdatedBy: null,
    ipAddress: ipAddress || 'unknown',
    userAgent: userAgent || 'unknown',
    createdAt: now,
    updatedAt: now
  };

  const result = await logsCollection().insertOne(doc);
  return { _id: result.insertedId, ...doc };
};

const countLogs = async (query = {}) => logsCollection().countDocuments(query);

const getLogs = async ({ query = {}, page = 1, limit = 50 } = {}) => {
  const skip = (page - 1) * limit;

  const logs = await logsCollection()
    .aggregate([
      { $match: query },
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'actorId',
          foreignField: '_id',
          as: 'actor'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'targetUserId',
          foreignField: '_id',
          as: 'targetUser'
        }
      },
      {
        $addFields: {
          userId: {
            $let: {
              vars: { userDoc: { $arrayElemAt: ['$user', 0] } },
              in: {
                _id: '$$userDoc._id',
                name: '$$userDoc.name',
                email: '$$userDoc.email',
                role: '$$userDoc.role'
              }
            }
          },
          actor: {
            $let: {
              vars: { actorDoc: { $arrayElemAt: ['$actor', 0] } },
              in: {
                _id: '$$actorDoc._id',
                name: '$$actorDoc.name',
                email: '$$actorDoc.email',
                role: '$$actorDoc.role'
              }
            }
          },
          targetUser: {
            $let: {
              vars: { targetDoc: { $arrayElemAt: ['$targetUser', 0] } },
              in: {
                _id: '$$targetDoc._id',
                name: '$$targetDoc.name',
                email: '$$targetDoc.email',
                role: '$$targetDoc.role'
              }
            }
          }
        }
      },
      { $project: { user: 0, actor: 0, targetUser: 0 } }
    ])
    .toArray();

  return logs;
};

module.exports = {
  ACTIONS,
  createLog,
  countLogs,
  getLogs
};

