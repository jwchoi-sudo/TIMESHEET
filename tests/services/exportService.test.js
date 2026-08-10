const ExcelJS = require('exceljs');
const exportService = require('../../services/exportService');
const Timesheet = require('../../model/timesheet');
const Employee = require('../../model/employee');
const Client = require('../../model/client');
const ArchiveRecord = require('../../model/archiveRecord');
const ClientNote = require('../../model/clientNote');
const ChangeLog = require('../../model/changeLog');

jest.mock('../../model/timesheet');
jest.mock('../../model/employee');
jest.mock('../../model/client');
jest.mock('../../model/archiveRecord');
jest.mock('../../model/clientNote');
jest.mock('../../model/changeLog');

function mockFindLean(Model, rows) {
  const lean = jest.fn().mockResolvedValue(rows);
  const sort = jest.fn().mockReturnValue({ lean });
  Model.find = jest.fn().mockReturnValue({ sort, lean });
  return { lean, sort };
}

describe('exportService', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockFindLean(Employee, [
      {
        employeeCode: 'ABC',
        employeeName: 'Alice',
        status: 'active',
        deactivatedAt: null,
        createdAt: new Date('2026-01-01T12:00:00.000Z'),
        updatedAt: new Date('2026-01-02T12:00:00.000Z'),
      },
    ]);
    mockFindLean(Client, [
      {
        clientAlias: 'CKP',
        clientName: 'CKP Client',
        status: 'active',
        createdAt: new Date('2026-01-01T12:00:00.000Z'),
        updatedAt: new Date('2026-01-02T12:00:00.000Z'),
      },
    ]);
    mockFindLean(Timesheet, [
      {
        employeeCode: 'ABC',
        clientCode: 'CKP',
        projectCode: '100',
        activityCode: '600',
        timesheetDate: new Date('2026-06-15T05:00:00.000Z'),
        hoursWorked: 8,
        notes: 'note',
        entryDate: new Date('2026-06-15T18:00:00.000Z'),
        editDate: null,
        createdAt: new Date('2026-06-15T18:00:00.000Z'),
        updatedAt: new Date('2026-06-15T18:00:00.000Z'),
      },
    ]);
    mockFindLean(ArchiveRecord, []);
    mockFindLean(ClientNote, []);
    mockFindLean(ChangeLog, [
      {
        documentId: 'doc1',
        changes: {
          _csrf: { newValue: 'secret-token' },
          hoursWorked: { oldValue: 4, newValue: 8 },
        },
        timestamp: new Date('2026-06-15T18:00:00.000Z'),
      },
    ]);
  });

  it('queries all collections with no date filter', async () => {
    await exportService.buildAllDataWorkbook();

    expect(Timesheet.find).toHaveBeenCalledWith({});
    expect(Employee.find).toHaveBeenCalledWith({});
    expect(Client.find).toHaveBeenCalledWith({});
    expect(ArchiveRecord.find).toHaveBeenCalledWith({});
    expect(ClientNote.find).toHaveBeenCalledWith({});
    expect(ChangeLog.find).toHaveBeenCalledWith({});
  });

  it('strips _csrf from ChangeLogs JSON', async () => {
    const { buffer, counts } = await exportService.buildAllDataWorkbook();
    expect(counts.ChangeLogs).toBe(1);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const changesCell = workbook.getWorksheet('ChangeLogs').getRow(2).getCell(2).value;
    const parsed = JSON.parse(changesCell);
    expect(parsed._csrf).toBeUndefined();
    expect(parsed.hoursWorked).toEqual({ oldValue: 4, newValue: 8 });
  });

  it('returns xlsx buffer, filename, and sheet counts', async () => {
    const result = await exportService.buildAllDataWorkbook();

    expect(Buffer.isBuffer(result.buffer)).toBe(true);
    expect(result.buffer.length).toBeGreaterThan(0);
    expect(result.filename).toMatch(/^all-data-export_\d{4}-\d{2}-\d{2}_\d{6}\.xlsx$/);
    expect(result.counts).toEqual({
      Timesheets: 1,
      Employees: 1,
      Clients: 1,
      ArchiveRecords: 0,
      ClientNotes: 0,
      ChangeLogs: 1,
    });
  });

  it('creates six sheets with expected headers and timesheet name lookups', async () => {
    const { buffer } = await exportService.buildAllDataWorkbook();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);

    expect(workbook.worksheets.map((s) => s.name)).toEqual([
      'Timesheets',
      'Employees',
      'Clients',
      'ArchiveRecords',
      'ClientNotes',
      'ChangeLogs',
    ]);

    const ts = workbook.getWorksheet('Timesheets');
    const headers = ts.getRow(1).values.slice(1);
    expect(headers).toEqual([
      'Employee Code',
      'Employee Name',
      'Client Code',
      'Client Name',
      'Project Code',
      'Project Name',
      'Activity Code',
      'Activity Name',
      'Timesheet Date',
      'Hours Worked',
      'Notes',
      'Entry Date',
      'Edit Date',
      'Created At',
      'Updated At',
    ]);

    const row = ts.getRow(2);
    expect(row.getCell(1).value).toBe('ABC');
    expect(row.getCell(2).value).toBe('Alice');
    expect(row.getCell(3).value).toBe('CKP');
    expect(row.getCell(4).value).toBe('CKP Client');
    expect(row.getCell(10).value).toBe(8);
    expect(row.getCell(11).value).toBe('note');
  });
});
