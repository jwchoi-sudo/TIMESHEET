# Admin Full-Period Excel Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Admin menu “Export All Data” that downloads a full-period multi-sheet `.xlsx` matching `scripts/exportAllToExcel.js`, and remove the existing CSV export.

**Architecture:** Extract Excel workbook building into `services/exportService.js`. Admin `GET /admin/export/all` streams the buffer as an attachment. The CLI script calls the same service and writes to `data/`. Delete CSV export path end-to-end.

**Tech Stack:** Node.js 20.9.0, Express, EJS, ExcelJS, Mongoose, moment-timezone, Jest

**Spec:** `docs/superpowers/specs/2026-08-10-admin-excel-export-design.md`

## Global Constraints

- Excel format must match `data/all-data-export_2026-08-04_162336.xlsx` / `scripts/exportAllToExcel.js` (6 sheets, same headers, America/Chicago date formats).
- No date-range filter; export entire collections.
- Auth: existing Admin middleware (`isAuthenticated` + `apiLimiter`).
- Remove CSV export completely (UI, route, controller, service).
- Keep CLI `node scripts/exportAllToExcel.js` working via shared service.
- Do not commit unless the user explicitly asks.

---

## File map

| File | Responsibility |
|------|----------------|
| `services/exportService.js` | Build all-data ExcelJS workbook; return Buffer + suggested filename |
| `tests/services/exportService.test.js` | Unit tests with mocked models |
| `controllers/adminController.js` | `exportAllData`; delete `exportTimesheetsCSV` |
| `services/adminService.js` | Delete `exportTimesheetsToCSV` |
| `routes/admin.js` | `GET /export/all`; delete `/export/timesheets` |
| `views/partials/navbar.ejs` | Admin dropdown link “Export All Data” |
| `views/admin/monitoring.ejs` | Remove CSV button |
| `scripts/exportAllToExcel.js` | Call exportService; write file to `data/` |
| `package.json` | Add `exceljs` dependency |

---

### Task 1: exportService (TDD) + exceljs dependency

**Files:**
- Create: `services/exportService.js`
- Create: `tests/services/exportService.test.js`
- Modify: `package.json` (via `npm install exceljs`)

**Interfaces:**
- Produces:
  - `exportService.buildAllDataWorkbook(): Promise<{ buffer: Buffer, filename: string, counts: Record<string, number> }>`
  - `filename` format: `all-data-export_YYYY-MM-DD_HHmmss.xlsx` (America/Chicago)
  - Workbook sheets (in order): `Timesheets`, `Employees`, `Clients`, `ArchiveRecords`, `ClientNotes`, `ChangeLogs`

- [ ] **Step 1: Install exceljs**

```bash
npm install exceljs
```

Expected: `package.json` / `package-lock.json` include `exceljs`.

- [ ] **Step 2: Write failing tests**

Create `tests/services/exportService.test.js`:

```javascript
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
    mockFindLean(ChangeLog, []);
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
      ChangeLogs: 0,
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
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npm test -- tests/services/exportService.test.js
```

Expected: FAIL (module not found / `buildAllDataWorkbook` undefined).

- [ ] **Step 4: Implement `services/exportService.js`**

Move the workbook-building logic from `scripts/exportAllToExcel.js` into a service. Keep helpers (`fmtDate`, `fmtDateTime`, `styleHeader`, `toMap`, `lookup`, `addSheet`) private in the module. Public API:

```javascript
/**
 * Build full-period all-data Excel workbook.
 * @returns {Promise<{ buffer: Buffer, filename: string, counts: Object }>}
 */
async function buildAllDataWorkbook() { /* ... */ }

module.exports = { buildAllDataWorkbook };
```

Implementation requirements (copy from script, adapt to return buffer):

- Connect is NOT needed here (app already has mongoose connection; tests mock models).
- Load employees/clients (inactive included), timesheets, archives, notes, changelogs with same sorts as the script.
- Lookup maps from Employee, Client, and `require('../data/project')`.
- Sheet columns/rows identical to `scripts/exportAllToExcel.js`.
- `const buffer = await workbook.xlsx.writeBuffer();` then `Buffer.from(buffer)`.
- `filename` via `moment().tz('America/Chicago').format('YYYY-MM-DD_HHmmss')` → `all-data-export_${stamp}.xlsx`.
- Log counts with `logger.info` from `../config/logger`.

Full sheet definitions must match the script’s columns for:

```text
Timesheets, Employees, Clients, ArchiveRecords, ClientNotes, ChangeLogs
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
npm test -- tests/services/exportService.test.js
```

Expected: PASS.

- [ ] **Step 6: Commit (only if user asked to commit)**

```bash
git add package.json package-lock.json services/exportService.js tests/services/exportService.test.js
git commit -m "$(cat <<'EOF'
feat: add shared all-data Excel export service

EOF
)"
```

---

### Task 2: Admin route, controller, navbar; remove CSV export

**Files:**
- Modify: `routes/admin.js`
- Modify: `controllers/adminController.js`
- Modify: `services/adminService.js` (delete CSV method block ~574–622)
- Modify: `views/partials/navbar.ejs`
- Modify: `views/admin/monitoring.ejs`

**Interfaces:**
- Consumes: `exportService.buildAllDataWorkbook()`
- Produces: `GET /admin/export/all` → xlsx attachment

- [ ] **Step 1: Update `routes/admin.js` export section**

Replace:

```javascript
// ==================== Export 라우트 ====================
router.get('/export/timesheets', adminController.exportTimesheetsCSV.bind(adminController));
```

with:

```javascript
// ==================== Export 라우트 ====================
router.get('/export/all', adminController.exportAllData.bind(adminController));
```

- [ ] **Step 2: Replace CSV controller method with Excel download**

In `controllers/adminController.js`:

1. Add: `const exportService = require('../services/exportService');`
2. Remove `exportTimesheetsCSV`.
3. Add:

```javascript
  /**
   * 전체 기간 DB 데이터를 Excel(.xlsx)로 다운로드
   */
  async exportAllData(req, res, next) {
    try {
      const { buffer, filename } = await exportService.buildAllDataWorkbook();

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (error) {
      logger.error('Error exporting all data to Excel:', error);
      req.flash('error', 'Failed to export data');
      res.redirect('/admin/monitoring');
    }
  }
```

- [ ] **Step 3: Delete CSV from `adminService.js`**

Remove the entire block:

```javascript
  // ==================== Export 관련 메서드 ====================
  ...
  async exportTimesheetsToCSV() { ... }
```

If `Timesheet` / `moment` become unused after deletion, remove those imports only if nothing else in the file uses them (Timesheet is used elsewhere in monitoring stats — keep it; moment is used elsewhere — keep it).

- [ ] **Step 4: Add navbar link**

In `views/partials/navbar.ejs`, inside Admin dropdown (after Clients is fine):

```html
                    <a class="navbar-item" href="/admin/export/all">
                        Export All Data
                    </a>
```

- [ ] **Step 5: Remove CSV button from Monitoring**

In `views/admin/monitoring.ejs`, remove the Export to CSV `<a>` button; keep “Back to Timesheet”. Resulting buttons block:

```html
      <div class="buttons">
        <a href="/index" class="button is-link is-outlined">Back to Timesheet</a>
      </div>
```

- [ ] **Step 6: Smoke-check route wiring**

With server running (`npm start`):

1. Log in → Admin → **Export All Data** → file downloads.
2. Confirm Monitoring has no CSV button.
3. Confirm `GET /admin/export/timesheets` is gone (404 or app 404 page).

- [ ] **Step 7: Commit (only if user asked to commit)**

```bash
git add routes/admin.js controllers/adminController.js services/adminService.js views/partials/navbar.ejs views/admin/monitoring.ejs
git commit -m "$(cat <<'EOF'
feat: add Admin Export All Data and remove CSV export

EOF
)"
```

---

### Task 3: Refactor CLI script to use exportService

**Files:**
- Modify: `scripts/exportAllToExcel.js`

**Interfaces:**
- Consumes: `exportService.buildAllDataWorkbook()`
- CLI still connects mongoose, writes `data/all-data-export_*.xlsx`, prints counts

- [ ] **Step 1: Rewrite script body**

Replace workbook-building code with:

```javascript
/**
 * 전체 DB 데이터를 Excel(.xlsx)로 추출
 * 사용법: node scripts/exportAllToExcel.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const path = require('path');
const dns = require('dns');
const fs = require('fs');
const { buildAllDataWorkbook } = require('../services/exportService');

dns.setServers(['8.8.8.8', '1.1.1.1']);

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/timesheet-dev';

async function run() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI);
  console.log('Connected.');

  const { buffer, filename, counts } = await buildAllDataWorkbook();
  const outDir = path.join(__dirname, '..', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, filename);
  fs.writeFileSync(outPath, buffer);

  console.log('\nExport complete:');
  for (const [name, count] of Object.entries(counts)) {
    console.log(`  ${name}: ${count} rows`);
  }
  console.log(`\nFile: ${outPath}`);

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('Export failed:', err);
  try {
    await mongoose.disconnect();
  } catch (_) {
    /* ignore */
  }
  process.exit(1);
});
```

- [ ] **Step 2: Optional CLI smoke (needs DB)**

```bash
node scripts/exportAllToExcel.js
```

Expected: prints sheet counts and writes `data/all-data-export_*.xlsx`.

- [ ] **Step 3: Run unit tests again**

```bash
npm test -- tests/services/exportService.test.js
```

Expected: PASS.

- [ ] **Step 4: Commit (only if user asked to commit)**

```bash
git add scripts/exportAllToExcel.js
git commit -m "$(cat <<'EOF'
refactor: use exportService in CLI all-data Excel export

EOF
)"
```

---

### Task 4: Final verification

- [ ] **Step 1: Run full relevant tests**

```bash
npm test -- tests/services/exportService.test.js
```

Expected: PASS.

- [ ] **Step 2: Manual UI checklist**

- [ ] Admin dropdown shows **Export All Data**
- [ ] Download opens a valid xlsx with 6 sheets
- [ ] Timesheets sheet has name columns filled when codes match
- [ ] Monitoring has no CSV export button
- [ ] `/admin/export/timesheets` no longer works

- [ ] **Step 3: Spec coverage check**

Confirm against `docs/superpowers/specs/2026-08-10-admin-excel-export-design.md`: Admin menu entry, full-period multi-sheet format, CSV removal, CLI shared service, exceljs dependency — all done.

---

## Spec coverage (self-review)

| Spec requirement | Task |
|------------------|------|
| Admin dropdown Export All Data | Task 2 |
| GET download xlsx | Task 2 |
| Same sheets/columns/TZ as reference | Task 1 |
| CSV removed | Task 2 |
| CLI kept via shared service | Task 3 |
| exceljs in package.json | Task 1 |
| Auth via existing Admin middleware | Task 2 (route under existing `router.use`) |
