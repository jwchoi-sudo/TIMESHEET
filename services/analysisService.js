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
  _pctChange(current, prev) {
    if (prev === 0) return current > 0 ? 100 : 0;
    return Math.round(((current - prev) / prev) * 100);
  }

  _deltaBlock(current, prev) {
    const delta = current - prev;
    return {
      prev: Math.round(prev * 100) / 100,
      delta: Math.round(delta * 100) / 100,
      pct: this._pctChange(current, prev),
    };
  }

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

    const timezone = 'America/Chicago';

    // MongoDB aggregation pipeline
    const pipeline = [
      // Match timesheets for this client in the last 24 months (Chicago month boundaries)
      {
        $match: {
          clientCode: client.clientAlias,
          timesheetDate: {
            $gte: startDate,
            $lte: endDate,
          },
        },
      },
      {
        $addFields: {
          monthKey: {
            $dateToString: {
              format: '%Y-%m',
              date: '$timesheetDate',
              timezone,
            },
          },
        },
      },
      {
        $group: {
          _id: '$monthKey',
          totalHours: { $sum: '$hoursWorked' },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ];

    const results = await Timesheet.aggregate(pipeline).exec();

    // Generate all 24 months (fill missing months with 0)
    const months = [];
    const monthlyData = new Map();

    // Create map of existing data
    results.forEach((item) => {
      monthlyData.set(item._id, item.totalHours);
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
    const timezone = 'America/Chicago';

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
      {
        $addFields: {
          monthKey: {
            $dateToString: {
              format: '%Y-%m',
              date: '$timesheetDate',
              timezone,
            },
          },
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
      },
      {
        $group: {
          _id: {
            monthKey: '$monthKey',
            category: '$category',
          },
          totalHours: { $sum: '$hoursWorked' },
        },
      },
      {
        $sort: { '_id.monthKey': 1 },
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
      const key = item._id.monthKey;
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

  /**
   * Monthly summary across clients for a specific month.
   * Used for modal drill-down: provides client breakdown + MoM/YoY.
   * @param {number} year - YYYY
   * @param {number} month - 1-12
   */
  async getMonthlyClientSummary(year, month) {
    const timezone = 'America/Chicago';
    const currentMonth = moment.tz({ year, month: month - 1, day: 1 }, timezone);
    const prevMonth = currentMonth.clone().subtract(1, 'month');
    const prevYearMonth = currentMonth.clone().subtract(12, 'months');

    const currentKey = currentMonth.format('YYYY-MM');
    const prevMonthKey = prevMonth.format('YYYY-MM');
    const prevYearKey = prevYearMonth.format('YYYY-MM');

    const rangeStart = moment
      .min([
        currentMonth.clone().startOf('month'),
        prevMonth.clone().startOf('month'),
        prevYearMonth.clone().startOf('month'),
      ])
      .toDate();
    const rangeEnd = moment
      .max([
        currentMonth.clone().endOf('month'),
        prevMonth.clone().endOf('month'),
        prevYearMonth.clone().endOf('month'),
      ])
      .toDate();

    const auditProjectCodes = ['100', '101', '104'];
    const auditActivityCodes = ['010'];
    const nonChargeableClient = 'CKP';

    const agg = await Timesheet.aggregate([
      {
        $match: {
          timesheetDate: { $gte: rangeStart, $lte: rangeEnd },
        },
      },
      {
        $addFields: {
          monthKey: {
            $dateToString: {
              format: '%Y-%m',
              date: '$timesheetDate',
              timezone,
            },
          },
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
                  'nonAudit',
                ],
              },
            ],
          },
        },
      },
      {
        $match: {
          monthKey: { $in: [currentKey, prevMonthKey, prevYearKey] },
        },
      },
      {
        $group: {
          _id: {
            monthKey: '$monthKey',
            clientCode: '$clientCode',
            category: '$category',
          },
          hours: { $sum: '$hoursWorked' },
        },
      },
    ]).exec();

    // Build lookup: monthKey -> clientCode -> buckets
    const monthMap = new Map();
    function ensureClientBucket(mKey, clientCode) {
      if (!monthMap.has(mKey)) monthMap.set(mKey, new Map());
      const cm = monthMap.get(mKey);
      if (!cm.has(clientCode)) {
        cm.set(clientCode, { audit: 0, nonAudit: 0, nonChargeable: 0, total: 0 });
      }
      return cm.get(clientCode);
    }

    agg.forEach((row) => {
      const mKey = row._id.monthKey;
      const clientCode = row._id.clientCode;
      const category = row._id.category;
      const hours = row.hours || 0;
      const bucket = ensureClientBucket(mKey, clientCode);
      bucket[category] = (bucket[category] || 0) + hours;
    });

    // Finalize totals per bucket
    for (const [, clientMap] of monthMap.entries()) {
      for (const [, bucket] of clientMap.entries()) {
        bucket.audit = Math.round(bucket.audit * 100) / 100;
        bucket.nonAudit = Math.round(bucket.nonAudit * 100) / 100;
        bucket.nonChargeable = Math.round(bucket.nonChargeable * 100) / 100;
        bucket.total = Math.round((bucket.audit + bucket.nonAudit + bucket.nonChargeable) * 100) / 100;
      }
    }

    const currentClients = monthMap.get(currentKey) || new Map();
    const prevMonthClients = monthMap.get(prevMonthKey) || new Map();
    const prevYearClients = monthMap.get(prevYearKey) || new Map();

    // Client name lookup (active first)
    const clients = await Client.find({ status: 'active' })
      .select({ clientAlias: 1, clientName: 1 })
      .lean()
      .exec();
    const nameMap = new Map(clients.map((c) => [c.clientAlias, c.clientName]));

    // Determine client list: union of active + any present in aggregates
    const unionAliases = new Set(nameMap.keys());
    [currentClients, prevMonthClients, prevYearClients].forEach((m) => {
      for (const alias of m.keys()) unionAliases.add(alias);
    });

    const clientsOut = Array.from(unionAliases).map((alias) => {
      const cur = currentClients.get(alias) || { audit: 0, nonAudit: 0, nonChargeable: 0, total: 0 };
      const pm = prevMonthClients.get(alias) || { audit: 0, nonAudit: 0, nonChargeable: 0, total: 0 };
      const py = prevYearClients.get(alias) || { audit: 0, nonAudit: 0, nonChargeable: 0, total: 0 };

      return {
        clientAlias: alias,
        clientName: nameMap.get(alias) || alias,
        current: cur,
        mom: {
          total: this._deltaBlock(cur.total, pm.total),
        },
        yoy: {
          total: this._deltaBlock(cur.total, py.total),
        },
      };
    });

    clientsOut.sort((a, b) => (b.current.total || 0) - (a.current.total || 0));

    // Overall rollup
    const sumBuckets = (list) =>
      list.reduce(
        (acc, item) => {
          acc.audit += item.current.audit || 0;
          acc.nonAudit += item.current.nonAudit || 0;
          acc.nonChargeable += item.current.nonChargeable || 0;
          acc.total += item.current.total || 0;
          return acc;
        },
        { audit: 0, nonAudit: 0, nonChargeable: 0, total: 0 }
      );

    const overallCurrent = sumBuckets(clientsOut);

    const overallPrevMonth = Array.from(prevMonthClients.values()).reduce(
      (acc, b) => acc + (b.total || 0),
      0
    );
    const overallPrevYear = Array.from(prevYearClients.values()).reduce((acc, b) => acc + (b.total || 0), 0);

    return {
      meta: {
        timezone,
        monthKey: currentKey,
        range: { start: currentMonth.clone().startOf('month').toDate(), end: currentMonth.clone().endOf('month').toDate() },
      },
      overall: {
        current: {
          audit: Math.round(overallCurrent.audit * 100) / 100,
          nonAudit: Math.round(overallCurrent.nonAudit * 100) / 100,
          nonChargeable: Math.round(overallCurrent.nonChargeable * 100) / 100,
          total: Math.round(overallCurrent.total * 100) / 100,
        },
        mom: {
          total: this._deltaBlock(overallCurrent.total, overallPrevMonth),
        },
        yoy: {
          total: this._deltaBlock(overallCurrent.total, overallPrevYear),
        },
      },
      clients: clientsOut,
    };
  }
}

module.exports = new AnalysisService();
