const ExcelJS = require('exceljs');
const moment = require('moment-timezone');
const Timesheet = require('../model/timesheet');
const Employee = require('../model/employee');
const Client = require('../model/client');
const ArchiveRecord = require('../model/archiveRecord');
const ClientNote = require('../model/clientNote');
const ChangeLog = require('../model/changeLog');
const projects = require('../data/project');
const logger = require('../config/logger');

const TZ = 'America/Chicago';

function fmtDate(d) {
  return d ? moment(d).tz(TZ).format('YYYY-MM-DD') : '';
}

function fmtDateTime(d) {
  return d ? moment(d).tz(TZ).format('YYYY-MM-DD HH:mm:ss') : '';
}

function styleHeader(sheet) {
  const row = sheet.getRow(1);
  row.font = { bold: true };
  row.commit();
}

function toMap(items, codeKey, nameKey) {
  const map = new Map();
  for (const item of items) {
    const code = String(item[codeKey] || '').toUpperCase();
    if (code) map.set(code, item[nameKey] || '');
  }
  return map;
}

function lookup(map, code) {
  if (!code) return '';
  return map.get(String(code).toUpperCase()) || '';
}

async function addSheet(workbook, name, columns, rows) {
  const sheet = workbook.addWorksheet(name);
  sheet.columns = columns;
  sheet.addRows(rows);
  styleHeader(sheet);
  return rows.length;
}

/** Strip sensitive keys (e.g. CSRF) from changelog change payloads before export. */
function sanitizeChanges(changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    return changes || {};
  }
  const cleaned = { ...changes };
  delete cleaned._csrf;
  return cleaned;
}

/**
 * Build full-period all-data Excel workbook.
 * @returns {Promise<{ buffer: Buffer, filename: string, counts: Object }>}
 */
async function buildAllDataWorkbook() {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'timesheet-export';
  workbook.created = new Date();

  const counts = {};

  const employees = await Employee.find({}).sort({ employeeCode: 1 }).lean();
  const clients = await Client.find({}).sort({ clientAlias: 1 }).lean();
  const employeeMap = toMap(employees, 'employeeCode', 'employeeName');
  const clientMap = toMap(clients, 'clientAlias', 'clientName');
  const projectMap = toMap(projects.projects, 'projectcode', 'projectdescription');
  const activityMap = toMap(projects.activities, 'activitycode', 'activitydescription');

  const timesheets = await Timesheet.find({})
    .sort({ timesheetDate: -1, employeeCode: 1 })
    .lean();
  counts.Timesheets = await addSheet(
    workbook,
    'Timesheets',
    [
      { header: 'Employee Code', key: 'employeeCode', width: 14 },
      { header: 'Employee Name', key: 'employeeName', width: 20 },
      { header: 'Client Code', key: 'clientCode', width: 14 },
      { header: 'Client Name', key: 'clientName', width: 36 },
      { header: 'Project Code', key: 'projectCode', width: 14 },
      { header: 'Project Name', key: 'projectName', width: 36 },
      { header: 'Activity Code', key: 'activityCode', width: 14 },
      { header: 'Activity Name', key: 'activityName', width: 36 },
      { header: 'Timesheet Date', key: 'timesheetDate', width: 14 },
      { header: 'Hours Worked', key: 'hoursWorked', width: 12 },
      { header: 'Notes', key: 'notes', width: 40 },
      { header: 'Entry Date', key: 'entryDate', width: 20 },
      { header: 'Edit Date', key: 'editDate', width: 20 },
      { header: 'Created At', key: 'createdAt', width: 20 },
      { header: 'Updated At', key: 'updatedAt', width: 20 },
    ],
    timesheets.map((ts) => ({
      employeeCode: ts.employeeCode || '',
      employeeName: lookup(employeeMap, ts.employeeCode),
      clientCode: ts.clientCode || '',
      clientName: lookup(clientMap, ts.clientCode),
      projectCode: ts.projectCode || '',
      projectName: lookup(projectMap, ts.projectCode),
      activityCode: ts.activityCode || '',
      activityName: lookup(activityMap, ts.activityCode),
      timesheetDate: fmtDate(ts.timesheetDate),
      hoursWorked: ts.hoursWorked ?? 0,
      notes: ts.notes || '',
      entryDate: fmtDateTime(ts.entryDate),
      editDate: fmtDateTime(ts.editDate),
      createdAt: fmtDateTime(ts.createdAt),
      updatedAt: fmtDateTime(ts.updatedAt),
    })),
  );

  counts.Employees = await addSheet(
    workbook,
    'Employees',
    [
      { header: 'Employee Code', key: 'employeeCode', width: 14 },
      { header: 'Employee Name', key: 'employeeName', width: 24 },
      { header: 'Status', key: 'status', width: 10 },
      { header: 'Deactivated At', key: 'deactivatedAt', width: 20 },
      { header: 'Created At', key: 'createdAt', width: 20 },
      { header: 'Updated At', key: 'updatedAt', width: 20 },
    ],
    employees.map((e) => ({
      employeeCode: e.employeeCode || '',
      employeeName: e.employeeName || '',
      status: e.status || '',
      deactivatedAt: fmtDateTime(e.deactivatedAt),
      createdAt: fmtDateTime(e.createdAt),
      updatedAt: fmtDateTime(e.updatedAt),
    })),
  );

  counts.Clients = await addSheet(
    workbook,
    'Clients',
    [
      { header: 'Client Alias', key: 'clientAlias', width: 14 },
      { header: 'Client Name', key: 'clientName', width: 40 },
      { header: 'Status', key: 'status', width: 10 },
      { header: 'Created At', key: 'createdAt', width: 20 },
      { header: 'Updated At', key: 'updatedAt', width: 20 },
    ],
    clients.map((c) => ({
      clientAlias: c.clientAlias || '',
      clientName: c.clientName || '',
      status: c.status || '',
      createdAt: fmtDateTime(c.createdAt),
      updatedAt: fmtDateTime(c.updatedAt),
    })),
  );

  const archives = await ArchiveRecord.find({})
    .sort({ serverTimestamp: -1 })
    .lean();
  counts.ArchiveRecords = await addSheet(
    workbook,
    'ArchiveRecords',
    [
      { header: 'Eng Code', key: 'engCode', width: 12 },
      { header: 'Client Code', key: 'clientCode', width: 14 },
      { header: 'Project Code', key: 'projectCode', width: 14 },
      { header: 'Settlement Date', key: 'settlementDate', width: 14 },
      { header: 'Report Date', key: 'reportDate', width: 14 },
      { header: 'Compliance', key: 'complianceStatus', width: 16 },
      { header: 'Hash', key: 'hash', width: 40 },
      { header: 'File Path', key: 'filePath', width: 40 },
      { header: 'Server Timestamp', key: 'serverTimestamp', width: 20 },
      { header: 'Created At', key: 'createdAt', width: 20 },
    ],
    archives.map((a) => ({
      engCode: a.engCode || '',
      clientCode: a.clientCode || '',
      projectCode: a.projectCode || '',
      settlementDate: fmtDate(a.settlementDate),
      reportDate: fmtDate(a.reportDate),
      complianceStatus: a.complianceStatus || '',
      hash: a.hash || '',
      filePath: a.filePath || '',
      serverTimestamp: fmtDateTime(a.serverTimestamp),
      createdAt: fmtDateTime(a.createdAt),
    })),
  );

  const notes = await ClientNote.find({}).sort({ clientAlias: 1 }).lean();
  counts.ClientNotes = await addSheet(
    workbook,
    'ClientNotes',
    [
      { header: 'Client Alias', key: 'clientAlias', width: 14 },
      { header: 'Note', key: 'note', width: 60 },
      { header: 'Last Edited By', key: 'lastEditedBy', width: 14 },
      { header: 'Created At', key: 'createdAt', width: 20 },
      { header: 'Updated At', key: 'updatedAt', width: 20 },
    ],
    notes.map((n) => ({
      clientAlias: n.clientAlias || '',
      note: n.note || '',
      lastEditedBy: n.lastEditedBy || '',
      createdAt: fmtDateTime(n.createdAt),
      updatedAt: fmtDateTime(n.updatedAt),
    })),
  );

  const changelogs = await ChangeLog.find({}).sort({ timestamp: -1 }).lean();
  counts.ChangeLogs = await addSheet(
    workbook,
    'ChangeLogs',
    [
      { header: 'Document ID', key: 'documentId', width: 26 },
      { header: 'Changes (JSON)', key: 'changes', width: 80 },
      { header: 'Timestamp', key: 'timestamp', width: 20 },
    ],
    changelogs.map((cl) => ({
      documentId: String(cl.documentId || ''),
      changes: JSON.stringify(sanitizeChanges(cl.changes)),
      timestamp: fmtDateTime(cl.timestamp),
    })),
  );

  const stamp = moment().tz(TZ).format('YYYY-MM-DD_HHmmss');
  const filename = `all-data-export_${stamp}.xlsx`;
  const rawBuffer = await workbook.xlsx.writeBuffer();
  const buffer = Buffer.from(rawBuffer);

  logger.info('All-data Excel export built', { counts, filename });

  return { buffer, filename, counts };
}

module.exports = { buildAllDataWorkbook };
