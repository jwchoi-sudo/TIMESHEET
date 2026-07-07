# YSS Supplement (2026-04-11 ~ 2026-07-07) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend `supplementYSS.js` to backfill YSS(006) timesheet gap from 2026-04-11 through 2026-07-07 by copying JWC/WHJ audit hours and filling weekday 8h gaps with CKP|000|600.

**Architecture:** Extend existing `SPECIAL_PERIODS` array and harden `rule1` idempotency plus `rule2` in-memory coupling so dry-run matches execute. Export pure helpers and rule functions for Jest tests with mocked `Timesheet` model. Generate markdown plan file on dry-run. Production DB changes only via explicit `--execute` after human review.

**Tech Stack:** Node.js 20, Mongoose 8, moment-timezone, Jest, MongoDB Atlas (`MONGODB_URI`)

**Spec:** `docs/superpowers/specs/2026-07-07-yss-supplement-design.md`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `scripts/supplementYSS.js` | Modify | Period extension, idempotency, rule1→rule2 coupling, plan file writer, exports |
| `tests/scripts/supplementYSS.test.js` | Create | Unit tests for helpers and rule logic (mocked DB) |
| `docs/ANALYSIS_AND_YSS.md` | Modify | Document new special period |
| `docs/analysis/yss/2026-07-07-supplement-plan.md` | Create (by script) | Dry-run daily output |

---

### Task 1: Export helpers and add unit tests

**Files:**
- Modify: `scripts/supplementYSS.js`
- Create: `tests/scripts/supplementYSS.test.js`

- [ ] **Step 1: Export pure helpers from supplementYSS.js**

**Extend** existing `module.exports` at bottom of `scripts/supplementYSS.js` (do not replace — add to line 354 block):

```javascript
module.exports = {
  rule1_copyAuditFromJWCOrWHJ,
  rule2_fillGapsInSpecialPeriods,
  rule4_fillGapsInOtherPeriods,
  isAudit,
  isInSpecialPeriod,
  isWeekday,
  SPECIAL_PERIODS,
  YSS_CODE,
  JWC_CODE,
  WHJ_CODE,
  FILLER_CLIENT,
  FILLER_PROJECT,
  FILLER_ACTIVITY,
  // added in Tasks 3–4:
  // buildRule1RecordForDate,
  // computeRule2Record,
};
```

- [ ] **Step 2: Write failing tests for helpers**

Create `tests/scripts/supplementYSS.test.js`:

```javascript
const {
  isAudit,
  isInSpecialPeriod,
  isWeekday,
  SPECIAL_PERIODS,
} = require('../../scripts/supplementYSS');
const moment = require('moment-timezone');

describe('supplementYSS helpers', () => {
  describe('isAudit', () => {
    it('returns true for audit projects 100, 101, 104', () => {
      expect(isAudit({ projectCode: '100', activityCode: '000' })).toBe(true);
      expect(isAudit({ projectCode: '101', activityCode: '000' })).toBe(true);
      expect(isAudit({ projectCode: '104', activityCode: '000' })).toBe(true);
    });
    it('returns true for activity 010', () => {
      expect(isAudit({ projectCode: '200', activityCode: '010' })).toBe(true);
    });
    it('returns false for non-audit', () => {
      expect(isAudit({ projectCode: '000', activityCode: '600' })).toBe(false);
    });
  });

  describe('isInSpecialPeriod', () => {
    it('includes 2026-04-11 after period extension', () => {
      expect(SPECIAL_PERIODS.some((p) => p.start === '2026-04-11')).toBe(true);
      expect(isInSpecialPeriod(moment.tz('2026-04-11', 'America/Chicago').toDate())).toBe(true);
    });
    it('includes 2026-07-07', () => {
      expect(isInSpecialPeriod(moment.tz('2026-07-07', 'America/Chicago').toDate())).toBe(true);
    });
    it('excludes 2026-07-08', () => {
      expect(isInSpecialPeriod(moment.tz('2026-07-08', 'America/Chicago').toDate())).toBe(false);
    });
  });

  describe('isWeekday', () => {
    it('returns true for Monday', () => {
      expect(isWeekday(moment.tz('2026-04-13', 'America/Chicago').toDate())).toBe(true);
    });
    it('returns false for Sunday', () => {
      expect(isWeekday(moment.tz('2026-04-12', 'America/Chicago').toDate())).toBe(false);
    });
  });
});
```

Note: `isInSpecialPeriod` tests for new period will fail until Task 2.

- [ ] **Step 3: Run tests to verify baseline**

Run: `npm test -- tests/scripts/supplementYSS.test.js`
Expected: FAIL on `2026-04-11` period tests (period not yet added); helper tests for `isAudit`/`isWeekday` PASS.

- [ ] **Step 4: Commit**

```bash
git add scripts/supplementYSS.js tests/scripts/supplementYSS.test.js
git commit -m "test: add supplementYSS helper exports and unit tests"
```

---

### Task 2: Extend SPECIAL_PERIODS

**Files:**
- Modify: `scripts/supplementYSS.js:27-33` (SPECIAL_PERIODS array)
- Modify: `scripts/supplementYSS.js:1-9` (header comment)

- [ ] **Step 1: Add new period to SPECIAL_PERIODS**

```javascript
const SPECIAL_PERIODS = [
  { start: '2025-11-01', end: '2025-11-30' },
  { start: '2025-12-01', end: '2025-12-31' },
  { start: '2026-01-01', end: '2026-01-31' },
  { start: '2026-02-01', end: '2026-02-23' },
  { start: '2026-04-11', end: '2026-07-07' },
];
```

Update file header comment to list `2026-04-11 ~ 2026-07-07`.

- [ ] **Step 2: Run tests**

Run: `npm test -- tests/scripts/supplementYSS.test.js`
Expected: ALL PASS

- [ ] **Step 3: Commit**

```bash
git add scripts/supplementYSS.js
git commit -m "feat: extend YSS supplement special period through 2026-07-07"
```

---

### Task 3: Rule 1 idempotency guard

**Files:**
- Modify: `scripts/supplementYSS.js:88-137` (`rule1_copyAuditFromJWCOrWHJ`)
- Modify: `tests/scripts/supplementYSS.test.js`

- [ ] **Step 1: Extract `buildRule1RecordForDate` pure function**

```javascript
function buildRule1RecordForDate(dateStr, jwcAuditRecords, whjAuditRecords, existingYSSRecords) {
  if (existingYSSRecords.length > 0) return null;

  const jwcTotal = jwcAuditRecords.reduce((sum, ts) => sum + ts.hoursWorked, 0);
  const whjTotal = whjAuditRecords.reduce((sum, ts) => sum + ts.hoursWorked, 0);
  const maxHours = Math.max(jwcTotal, whjTotal);
  if (maxHours <= 0) return null;

  const sourceRecords = jwcTotal >= whjTotal ? jwcAuditRecords : whjAuditRecords;
  const representative = sourceRecords[0];
  return {
    employeeCode: YSS_CODE,
    clientCode: representative.clientCode,
    projectCode: representative.projectCode,
    activityCode: representative.activityCode,
    timesheetDate: moment.tz(dateStr, 'America/Chicago').toDate(),
    hoursWorked: maxHours,
  };
}
```

Export `buildRule1RecordForDate` from `module.exports`.

- [ ] **Step 2: Wire into `rule1_copyAuditFromJWCOrWHJ` loop**

Replace inline record-building with:

```javascript
const existingYSS = await Timesheet.find({
  employeeCode: YSS_CODE,
  timesheetDate: { $gte: dayStart, $lte: dayEnd },
}).lean();

const record = buildRule1RecordForDate(dateStr, jwcAuditRecords, whjAuditRecords, existingYSS);
if (record) {
  recordsToInsert.push(record);
  console.log(
    `  ${dateStr}: ${jwcTotal >= whjTotal ? JWC_CODE : WHJ_CODE} Audit ${record.hoursWorked}h → YSS (${record.clientCode}|${record.projectCode}|${record.activityCode})`
  );
}
```

- [ ] **Step 3: Write tests for buildRule1RecordForDate**

```javascript
describe('buildRule1RecordForDate', () => {
  const { buildRule1RecordForDate } = require('../../scripts/supplementYSS');

  it('returns null when YSS record exists', () => {
    expect(buildRule1RecordForDate('2026-04-14', [{ hoursWorked: 6, clientCode: 'KS', projectCode: '100', activityCode: '010' }], [], [{ hoursWorked: 2 }])).toBeNull();
  });

  it('picks JWC on tie', () => {
    const rec = buildRule1RecordForDate('2026-04-14',
      [{ hoursWorked: 6, clientCode: 'KS', projectCode: '100', activityCode: '010' }],
      [{ hoursWorked: 6, clientCode: 'GH', projectCode: '100', activityCode: '010' }],
      []);
    expect(rec.clientCode).toBe('KS');
    expect(rec.hoursWorked).toBe(6);
  });

  it('picks WHJ when higher', () => {
    const rec = buildRule1RecordForDate('2026-04-14',
      [{ hoursWorked: 4, clientCode: 'KS', projectCode: '100', activityCode: '010' }],
      [{ hoursWorked: 7, clientCode: 'GH', projectCode: '100', activityCode: '010' }],
      []);
    expect(rec.clientCode).toBe('GH');
    expect(rec.hoursWorked).toBe(7);
  });

  it('returns null when no audit hours', () => {
    expect(buildRule1RecordForDate('2026-04-14', [], [], [])).toBeNull();
  });
});
```

- [ ] **Step 4: Run tests**

Run: `npm test -- tests/scripts/supplementYSS.test.js`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add scripts/supplementYSS.js tests/scripts/supplementYSS.test.js
git commit -m "feat: add rule1 idempotency guard for YSS supplement"
```

---

### Task 4: Rule 2 in-memory coupling (dry-run accuracy)

**Files:**
- Modify: `scripts/supplementYSS.js` (`rule2_fillGapsInSpecialPeriods`, `main`)

- [ ] **Step 1: Write failing test for shortfall calculation**

Add pure function `computeRule2Record(dateStr, existingHours, pendingRule1Hours)`:

```javascript
function computeRule2Record(dateStr, existingHours, pendingRule1Hours) {
  if (!isWeekday(moment.tz(dateStr, 'America/Chicago').toDate())) return null;
  const totalEntered = existingHours + pendingRule1Hours;
  const shortfall = Math.max(0, 8 - totalEntered);
  if (shortfall <= 0) return null;
  return {
    employeeCode: YSS_CODE,
    clientCode: FILLER_CLIENT,
    projectCode: FILLER_PROJECT,
    activityCode: FILLER_ACTIVITY,
    timesheetDate: moment.tz(dateStr, 'America/Chicago').toDate(),
    hoursWorked: shortfall,
  };
}
```

Test:

```javascript
it('fills only shortfall after pending rule1 hours', () => {
  const rec = computeRule2Record('2026-04-14', 0, 6);
  expect(rec.hoursWorked).toBe(2);
});
it('returns null when pending rule1 already reaches 8h', () => {
  expect(computeRule2Record('2026-04-14', 0, 8)).toBeNull();
});
it('returns null on weekends', () => {
  expect(computeRule2Record('2026-04-12', 0, 0)).toBeNull(); // Sunday
});
```

- [ ] **Step 2: Update rule2 to accept pendingRule1ByDate Map (dry-run only)**

```javascript
async function rule2_fillGapsInSpecialPeriods(dryRun = true, pendingRule1ByDate = new Map()) {
  // ...
  const dateKey = dateStr;
  // CRITICAL: on --execute, rule1 already wrote to DB; do NOT double-count pending hours
  const pendingHours = dryRun ? (pendingRule1ByDate.get(dateKey) || 0) : 0;
  const record = computeRule2Record(dateStr, totalEntered, pendingHours);
  // ...
}
```

Export `computeRule2Record` from `module.exports`.

- [ ] **Step 3: Build pendingRule1ByDate in main() from rule1 results**

```javascript
const rule1Records = await rule1_copyAuditFromJWCOrWHJ(dryRun);
const pendingRule1ByDate = new Map();
for (const r of rule1Records) {
  const key = moment(r.timesheetDate).tz('America/Chicago').format('YYYY-MM-DD');
  pendingRule1ByDate.set(key, (pendingRule1ByDate.get(key) || 0) + r.hoursWorked);
}
const rule2Records = await rule2_fillGapsInSpecialPeriods(dryRun, pendingRule1ByDate);
```

- [ ] **Step 4: Run tests**

Run: `npm test -- tests/scripts/supplementYSS.test.js`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add scripts/supplementYSS.js tests/scripts/supplementYSS.test.js
git commit -m "fix: couple rule2 shortfall with pending rule1 hours in dry-run"
```

---

### Task 5: Generate supplement-plan.md on dry-run

**Files:**
- Modify: `scripts/supplementYSS.js` (`main`)

- [ ] **Step 1: Add `writeSupplementPlan(rule1Records, rule2Records, rule4Records)`**

Use `fs.mkdirSync(path.dirname(outPath), { recursive: true })` before write.

Write to `docs/analysis/yss/2026-07-07-supplement-plan.md`:

```markdown
# YSS Supplement Plan (dry-run)

- Generated: {timestamp America/Chicago}
- Rule 1: N records / Xh
- Rule 2: N records / Xh
...

| Date | Rule | Client | Project | Activity | Hours | Source |
```

Filter table and summary counts to **new period only** (`2026-04-11` ~ `2026-07-07`). Script iterates all `SPECIAL_PERIODS`; older periods (2025-11 ~ 2026-02-23) should show 0 new records on re-run if already filled.

- [ ] **Step 2: Call from main() when dryRun === true**

```javascript
if (dryRun) {
  writeSupplementPlan(rule1Records, rule2Records, rule4Records);
  console.log('📄 Plan written to docs/analysis/yss/2026-07-07-supplement-plan.md');
}
```

- [ ] **Step 3: Manual verify**

Run: `node scripts/supplementYSS.js` (requires `MONGODB_URI`; use DNS `8.8.8.8` if SRV fails)
Expected:
- Rule 1 ~36 records for new period
- Rule 2 ~52 records for new period
- Plan file created

- [ ] **Step 4: Commit**

```bash
git add scripts/supplementYSS.js
git commit -m "feat: write YSS supplement dry-run plan markdown"
```

---

### Task 6: Update documentation

**Files:**
- Modify: `docs/ANALYSIS_AND_YSS.md`

- [ ] **Step 1: Add new bullet to §3.2 (separate from existing period list)**

```markdown
5. **2026-04-11 ~ 2026-07-07**
   - YSS 공백 보완, JWC/WHJ Supervise(Audit 동일 코딩) 복사 + 평일 8h CKP 보충
```

Add expected scale table from spec §6 (Apr 112h, May 168h, Jun 177h, Jul 40h).

- [ ] **Step 2: Commit**

```bash
git add docs/ANALYSIS_AND_YSS.md
git commit -m "docs: document YSS supplement period 2026-04-11 through 2026-07-07"
```

---

### Task 7: Production dry-run review (human gate)

**Files:**
- Review: `docs/analysis/yss/2026-07-07-supplement-plan.md`

- [ ] **Step 1: Run dry-run against production DB**

```bash
node scripts/supplementYSS.js
```

- [ ] **Step 2: Verify against spec §8 criteria (pre-execute)**

| Check | Expected |
|-------|----------|
| New period rule1 count (filter 2026-04-11~07-07) | ~36 |
| New period rule2 count (filter 2026-04-11~07-07) | ~52 |
| Older periods (2025-11~2026-02-23) | 0 new records |
| July weekdays without audit | 8h CKP each |
| Monthly totals in plan | Apr 112h, May 168h, Jun 177h, Jul 40h |

- [ ] **Step 3: Human approval required before Task 8**

Stop and get explicit user approval to run `--execute`.

---

### Task 8: Execute supplement (production DB write)

**Files:**
- DB: `timesheets` collection

- [ ] **Step 1: Run execute**

```bash
node scripts/supplementYSS.js --execute
```

Expected: ~88 new records for **2026-04-11~07-07 only**. Older `SPECIAL_PERIODS` should contribute 0 if already supplemented (rule1 idempotency skips existing YSS days).

- [ ] **Step 2: Verify execute idempotency**

```bash
node scripts/supplementYSS.js --execute
```

Expected: Rule 1/2/4 all 0 new records for already-filled days.

- [ ] **Step 3: Commit plan file if updated**

```bash
git add docs/analysis/yss/2026-07-07-supplement-plan.md
git commit -m "docs: add YSS supplement execution plan output"
```

---

### Task 9: Post-execute verification

**Files:**
- Run: `scripts/analyzeYSS.js`
- Output: `docs/analysis/yss/overview.md`

- [ ] **Step 1: Run analysis**

```bash
node scripts/analyzeYSS.js
```

- [ ] **Step 2: Verify spec §8**

| # | Check | Expected |
|---|-------|----------|
| 1 | YSS last entry | 2026-07-07 |
| 2 | Apr-Jul weekdays | ≥ 8h |
| 3 | Audit days match JWC/WHJ | yes |
| 4 | 40h 미달 월 | 0 |
| 5 | dry-run idempotency | stable counts |
| 6 | execute idempotency | 0 on second run |

- [ ] **Step 3: Commit analysis output**

```bash
git add docs/analysis/yss/overview.md
git commit -m "docs: refresh YSS analysis after 2026 Q2 supplement"
```

---

## DNS Note

If `querySrv ECONNREFUSED` on MongoDB Atlas, add at top of `main()`:

```javascript
require('dns').setServers(['8.8.8.8', '1.1.1.1']);
```

Only add if needed; document in commit message if included.

---

## Out of Scope

- CLI `--from`/`--to` flags
- Holiday exclusion
- Other employees' supplements
- Automated CI test against Atlas (manual dry-run only)
