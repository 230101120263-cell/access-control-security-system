const { ObjectId } = require('mongodb');
const { getDB } = require('../config/db');
const { getActivityLogs, logActivity } = require('../utils/logger');

/**
 * @desc    Get activity logs
 * @route   GET /api/logs
 * @access  Private (Admin, Manager)
 */
exports.getLogs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      userId,
      action,
      severity,
      outcome,
      startDate,
      endDate,
      format
    } = req.query;

    const result = await getActivityLogs({
      page: parseInt(page),
      limit: parseInt(limit),
      userId,
      action,
      severity,
      outcome,
      startDate,
      endDate
    });

    if (format === 'csv') {
      const headers = [
        'timestamp',
        'action',
        'severity',
        'outcome',
        'actor_name',
        'target_user',
        'description',
        'ip_address'
      ];

      const rows = result.logs.map((log) => ([
        new Date(log.createdAt).toISOString(),
        log.action,
        log.severity || 'info',
        log.outcome || 'success',
        log.actor?.name || log.userId?.name || 'Unknown',
        log.targetUser?.email || log.userId?.email || 'Unknown',
        (log.description || '').replace(/"/g, '""'),
        log.ipAddress || 'unknown'
      ]));

      const csv = [headers, ...rows]
        .map((line) => line.map((cell) => `"${String(cell ?? '')}"`).join(','))
        .join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="activity-logs.csv"');
      return res.status(200).send(csv);
    }

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('GetLogs error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching activity logs'
    });
  }
};

exports.getSecurityAlerts = async (req, res) => {
  try {
    const { page = 1, limit = 20, incidentStatus = 'open' } = req.query;

    const result = await getActivityLogs({
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      action: 'security_alert',
      incidentStatus
    });

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('GetSecurityAlerts error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching security alerts'
    });
  }
};

exports.updateSecurityAlertStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { incidentStatus, incidentNotes = '' } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid alert ID'
      });
    }

    if (!['open', 'acknowledged', 'resolved'].includes(incidentStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid incidentStatus value'
      });
    }

    const db = getDB();
    const logsCollection = db.collection('logs');
    const alertId = new ObjectId(id);

    const currentAlert = await logsCollection.findOne({ _id: alertId, action: 'security_alert' });
    if (!currentAlert) {
      return res.status(404).json({
        success: false,
        message: 'Security alert not found'
      });
    }

    await logsCollection.updateOne(
      { _id: alertId },
      {
        $set: {
          incidentStatus,
          incidentNotes,
          incidentStatusUpdatedAt: new Date(),
          incidentStatusUpdatedBy: new ObjectId(req.user.id),
          updatedAt: new Date()
        }
      }
    );

    await logActivity(req.user.id, 'security_alert', `Updated incident ${id} to status ${incidentStatus}`, req, {
      actorId: req.user.id,
      targetUserId: currentAlert.targetUserId ? String(currentAlert.targetUserId) : req.user.id,
      severity: 'medium',
      outcome: 'success',
      metadata: {
        incidentId: id,
        incidentStatus,
        incidentNotes
      }
    });

    res.status(200).json({
      success: true,
      message: 'Security alert status updated successfully'
    });
  } catch (error) {
    console.error('UpdateSecurityAlertStatus error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating security alert status'
    });
  }
};

