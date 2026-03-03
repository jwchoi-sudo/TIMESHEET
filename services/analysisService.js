const Client = require('../model/client');
const Timesheet = require('../model/timesheet');
const ClientNote = require('../model/clientNote');
const AppError = require('../utils/AppError');
const moment = require('moment-timezone');

/**
 * Analysis Service Layer
 * Business logic for client analysis and statistics
 */
class AnalysisService {
  /**
   * Get all active clients with their 24-month statistics
   * @returns {Promise<Array>} - List of active clients with stats
   */
  async getAllClients() {
    const clients = await Client.find({ status: 'active' })
      .sort({ clientAlias: 1 })
      .lean()
      .exec();

    // Calculate date ranges
    const now = moment.tz('America/Chicago');
    const endDate = now.endOf('month').toDate();
    const startDate = now.clone().subtract(23, 'months').startOf('month').toDate();

    // Date range for recent 12 months
    const recent12Start = now.clone().subtract(11, 'months').startOf('month').toDate();

    // Date range for previous 12 months (12-23 months ago)
    const previous12End = now.clone().subtract(12, 'months').endOf('month').toDate();
    const previous12Start = now.clone().subtract(23, 'months').startOf('month').toDate();

    // Get stats for all clients (total hours for 24 months)
    const clientStats = await Timesheet.aggregate([
      {
        $match: {
          timesheetDate: {
            $gte: startDate,
            $lte: endDate,
          },
        },
      },
      {
        $group: {
          _id: '$clientCode',
          totalHours: { $sum: '$hoursWorked' },
        },
      },
    ]).exec();

    // Get stats for recent 12 months
    const recent12Stats = await Timesheet.aggregate([
      {
        $match: {
          timesheetDate: {
            $gte: recent12Start,
            $lte: endDate,
          },
        },
      },
      {
        $group: {
          _id: '$clientCode',
          recentHours: { $sum: '$hoursWorked' },
        },
      },
    ]).exec();

    // Get stats for previous 12 months
    const previous12Stats = await Timesheet.aggregate([
      {
        $match: {
          timesheetDate: {
            $gte: previous12Start,
            $lte: previous12End,
          },
        },
      },
      {
        $group: {
          _id: '$clientCode',
          previousHours: { $sum: '$hoursWorked' },
        },
      },
    ]).exec();

    // Create maps
    const statsMap = new Map();
    clientStats.forEach((stat) => {
      statsMap.set(stat._id, stat.totalHours);
    });

    const recent12Map = new Map();
    recent12Stats.forEach((stat) => {
      recent12Map.set(stat._id, stat.recentHours);
    });

    const previous12Map = new Map();
    previous12Stats.forEach((stat) => {
      previous12Map.set(stat._id, stat.previousHours);
    });

    // Add stats to each client (24-month totals)
    const clientsWithStats = clients.map((client) => {
      const totalHours = statsMap.get(client.clientAlias) || 0;
      const recentHours = recent12Map.get(client.clientAlias) || 0;
      const previousHours = previous12Map.get(client.clientAlias) || 0;

      // Calculate monthly averages
      const monthlyAverage = totalHours / 24;
      const recentAverage = recentHours / 12;
      const previousAverage = previousHours / 12;

      // Determine if increasing (YoY comparison)
      const isIncreasing = recentAverage > previousAverage && previousAverage > 0;

      return {
        ...client,
        totalHours: Math.round(totalHours * 100) / 100,
        monthlyAverage: Math.round(monthlyAverage * 100) / 100,
        recentAverage: Math.round(recentAverage * 100) / 100,
        previousAverage: Math.round(previousAverage * 100) / 100,
        isIncreasing,
      };
    });

    return clientsWithStats;
  }

  /**
   * Get monthly statistics for a specific client (last 24 months)
   * @param {string} clientId - Client ID
   * @returns {Promise<Object>} - Statistics with chart data and YoY changes
   */
  async getClientMonthlyStats(clientId) {
    // Get client information
    const client = await Client.findById(clientId).lean().exec();
    if (!client) {
      throw new AppError('Client not found', 404);
    }

    // Calculate date range (last 24 months)
    const now = moment.tz('America/Chicago');
    const endDate = now.endOf('month').toDate();
    const startDate = now.clone().subtract(23, 'months').startOf('month').toDate();

    // MongoDB aggregation pipeline
    const pipeline = [
      // Match timesheets for this client in the last 12 months
      {
        $match: {
          clientCode: client.clientAlias,
          timesheetDate: {
            $gte: startDate,
            $lte: endDate,
          },
        },
      },
      // Group by year and month
      {
        $group: {
          _id: {
            year: { $year: '$timesheetDate' },
            month: { $month: '$timesheetDate' },
          },
          totalHours: { $sum: '$hoursWorked' },
        },
      },
      // Sort by year and month
      {
        $sort: { '_id.year': 1, '_id.month': 1 },
      },
    ];

    const results = await Timesheet.aggregate(pipeline).exec();

    // Generate all 24 months (fill missing months with 0)
    const months = [];
    const monthlyData = new Map();

    // Create map of existing data
    results.forEach((item) => {
      const key = `${item._id.year}-${String(item._id.month).padStart(2, '0')}`;
      monthlyData.set(key, item.totalHours);
    });

    // Fill all 24 months
    for (let i = 23; i >= 0; i--) {
      const monthDate = now.clone().subtract(i, 'months');
      const year = monthDate.year();
      const month = monthDate.month() + 1; // moment months are 0-indexed
      const key = `${year}-${String(month).padStart(2, '0')}`;
      const label = monthDate.format('MMM YYYY');
      const hours = monthlyData.get(key) || 0;

      months.push({
        year,
        month,
        label,
        hours: Math.round(hours * 100) / 100,
      });
    }

    // Calculate statistics (last 12 months vs previous 12 months)
    const last12Months = months.slice(-12);
    const previous12Months = months.slice(0, 12);

    const totalHours = last12Months.reduce((sum, m) => sum + m.hours, 0);
    const averageHours = totalHours / 12;

    const previousTotalHours = previous12Months.reduce((sum, m) => sum + m.hours, 0);
    const previousAverageHours = previousTotalHours / 12;

    // Calculate year-over-year percentage change
    months.forEach((m, idx) => {
      if (idx < 12) {
        m.yoyChange = null; // No data from previous year
      } else {
        const prevYearHours = months[idx - 12].hours;
        if (prevYearHours === 0) {
          m.yoyChange = m.hours > 0 ? 100 : 0;
        } else {
          m.yoyChange = Math.round(((m.hours - prevYearHours) / prevYearHours) * 100);
        }
      }
    });

    return {
      client: {
        id: client._id,
        alias: client.clientAlias,
        name: client.clientName,
      },
      stats: {
        totalHours: Math.round(totalHours * 100) / 100,
        averageHours: Math.round(averageHours * 100) / 100,
        previousTotalHours: Math.round(previousTotalHours * 100) / 100,
        previousAverageHours: Math.round(previousAverageHours * 100) / 100,
        months,
      },
    };
  }

  /**
   * Get client note
   * @param {string} clientId - Client ID
   * @returns {Promise<Object>} - Client note or null
   */
  async getClientNote(clientId) {
    const note = await ClientNote.findOne({ clientId }).lean().exec();
    return note || null;
  }

  /**
   * Save client note (upsert)
   * @param {string} clientId - Client ID
   * @param {string} clientAlias - Client alias
   * @param {string} noteText - Note content
   * @param {string} username - Username of editor
   * @returns {Promise<Object>} - Saved note
   */
  async saveClientNote(clientId, clientAlias, noteText, username = 'user') {
    const note = await ClientNote.findOneAndUpdate(
      { clientId },
      {
        clientId,
        clientAlias: clientAlias.toUpperCase(),
        note: noteText,
        lastEditedBy: username,
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );

    return note;
  }

  /**
   * Get overall statistics for all clients (24 months)
   * Separates Audit vs Non-Chargeable (CKP) vs Other work
   * @returns {Promise<Object>} - Overall statistics with Audit/Non-Chargeable/Other breakdown
   */
  async getOverallStats() {
    // Calculate date range (last 24 months)
    const now = moment.tz('America/Chicago');
    const endDate = now.endOf('month').toDate();
    const startDate = now.clone().subtract(23, 'months').startOf('month').toDate();

    // Define audit project codes and activity codes
    const auditProjectCodes = ['100', '101', '104'];
    const auditActivityCodes = ['010'];
    const nonChargeableClient = 'CKP';

    // MongoDB aggregation pipeline
    const pipeline = [
      // Match timesheets in the last 24 months
      {
        $match: {
          timesheetDate: {
            $gte: startDate,
            $lte: endDate,
          },
        },
      },
      // Group by year, month, and classify as Audit, Non-Chargeable, or Other
      {
        $group: {
          _id: {
            year: { $year: '$timesheetDate' },
            month: { $month: '$timesheetDate' },
            category: {
              $cond: [
                { $eq: ['$clientCode', nonChargeableClient] },
                'nonChargeable',
                {
                  $cond: [
                    {
                      $or: [
                        { $in: ['$projectCode', auditProjectCodes] },
                        { $in: ['$activityCode', auditActivityCodes] },
                      ],
                    },
                    'audit',
                    'other',
                  ],
                },
              ],
            },
          },
          totalHours: { $sum: '$hoursWorked' },
        },
      },
      // Sort by year and month
      {
        $sort: { '_id.year': 1, '_id.month': 1 },
      },
    ];

    const results = await Timesheet.aggregate(pipeline).exec();

    // Generate all 24 months (fill missing months with 0)
    const months = [];
    const monthlyDataAudit = new Map();
    const monthlyDataNonChargeable = new Map();
    const monthlyDataOther = new Map();

    // Create maps of existing data
    results.forEach((item) => {
      const key = `${item._id.year}-${String(item._id.month).padStart(2, '0')}`;
      if (item._id.category === 'audit') {
        monthlyDataAudit.set(key, item.totalHours);
      } else if (item._id.category === 'nonChargeable') {
        monthlyDataNonChargeable.set(key, item.totalHours);
      } else {
        monthlyDataOther.set(key, item.totalHours);
      }
    });

    // Fill all 24 months
    for (let i = 23; i >= 0; i--) {
      const monthDate = now.clone().subtract(i, 'months');
      const year = monthDate.year();
      const month = monthDate.month() + 1;
      const key = `${year}-${String(month).padStart(2, '0')}`;
      const label = monthDate.format('MMM YYYY');
      const auditHours = monthlyDataAudit.get(key) || 0;
      const nonChargeableHours = monthlyDataNonChargeable.get(key) || 0;
      const otherHours = monthlyDataOther.get(key) || 0;

      months.push({
        year,
        month,
        label,
        auditHours: Math.round(auditHours * 100) / 100,
        nonChargeableHours: Math.round(nonChargeableHours * 100) / 100,
        otherHours: Math.round(otherHours * 100) / 100,
        totalHours: Math.round((auditHours + nonChargeableHours + otherHours) * 100) / 100,
      });
    }

    // Calculate year-over-year percentage change
    months.forEach((m, idx) => {
      if (idx < 12) {
        m.yoyChange = null; // No data from previous year
      } else {
        const prevYearHours = months[idx - 12].totalHours;
        if (prevYearHours === 0) {
          m.yoyChange = m.totalHours > 0 ? 100 : 0;
        } else {
          m.yoyChange = Math.round(((m.totalHours - prevYearHours) / prevYearHours) * 100);
        }
      }
    });

    // Calculate totals (last 12 months for summary cards)
    const last12Months = months.slice(-12);
    const totalAuditHours = last12Months.reduce((sum, m) => sum + m.auditHours, 0);
    const totalNonChargeableHours = last12Months.reduce((sum, m) => sum + m.nonChargeableHours, 0);
    const totalNonAuditHours = last12Months.reduce((sum, m) => sum + m.otherHours, 0);
    const totalChargeableHours = totalAuditHours + totalNonAuditHours;
    const totalHours = totalChargeableHours + totalNonChargeableHours;

    return {
      stats: {
        totalAuditHours: Math.round(totalAuditHours * 100) / 100,
        totalNonAuditHours: Math.round(totalNonAuditHours * 100) / 100,
        totalChargeableHours: Math.round(totalChargeableHours * 100) / 100,
        totalNonChargeableHours: Math.round(totalNonChargeableHours * 100) / 100,
        totalHours: Math.round(totalHours * 100) / 100,
        auditPercentage: totalHours > 0 ? Math.round((totalAuditHours / totalHours) * 100) : 0,
        nonAuditPercentage: totalHours > 0 ? Math.round((totalNonAuditHours / totalHours) * 100) : 0,
        chargeablePercentage: totalHours > 0 ? Math.round((totalChargeableHours / totalHours) * 100) : 0,
        nonChargeablePercentage: totalHours > 0 ? Math.round((totalNonChargeableHours / totalHours) * 100) : 0,
        months,
      },
    };
  }
}

module.exports = new AnalysisService();
