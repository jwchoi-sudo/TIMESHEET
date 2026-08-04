# YSS Supplement Extension (through 2026-07-31) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend `supplementYSS.js` special period end from 2026-07-07 to 2026-07-31 so YSS(006) gap 2026-07-08~2026-07-31 is backfilled with the same Audit-copy + CKP|000|600 rules.

**Architecture:** Change only period constants (`SPECIAL_PERIODS` end, `NEW_PERIOD_END`) and plan file path. Existing rule1/rule2 logic and idempotency already cover the extension. Update tests that assert `2026-07-08` is outside the special period. Dry-run → review → `--execute` → `analyzeYSS.js`.

**Tech Stack:** Node.js, Mongoose, moment-timezone, Jest, MongoDB Atlas (`MONGODB_URI`)

**Spec:** `docs/superpowers/specs/2026-08-04-yss-supplement-design.md`

## Global Constraints

- Same rules as 2026-07-07 design (no rule logic changes)
- Approach A only: extend end date, do not add a separate period block
- DB writes only via `--execute` after dry-run review
- Timezone: `America/Chicago`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `scripts/supplementYSS.js` | Modify | Period end → 07-31, header comment, plan path |
| `tests/scripts/supplementYSS.test.js` | Modify | Expect 07-08 and 07-31 inside special period |
| `docs/ANALYSIS_AND_YSS.md` | Modify | Document period through 07-31 |
| `docs/analysis/yss/2026-07-31-supplement-plan.md` | Create (by script) | Dry-run output |

---

### Task 1: Update period tests (TDD)

**Files:**
- Modify: `tests/scripts/supplementYSS.test.js`
- Test: `tests/scripts/supplementYSS.test.js`

**Interfaces:**
- Consumes: `isInSpecialPeriod`, `SPECIAL_PERIODS` from `scripts/supplementYSS.js`
- Produces: failing tests that require `NEW_PERIOD_END = 2026-07-31`

- [ ] **Step 1: Replace `isInSpecialPeriod` expectations for July boundary**

In `tests/scripts/supplementYSS.test.js`, change the `isInSpecialPeriod` describe block to:

```javascript
  describe('isInSpecialPeriod', () => {
    it('includes 2026-04-11 after period extension', () => {
      expect(SPECIAL_PERIODS.some((p) => p.start === '2026-04-11')).toBe(true);
      expect(isInSpecialPeriod(moment.tz('2026-04-11', 'America/Chicago').toDate())).toBe(true);
    });
    it('includes 2026-07-07', () => {
      expect(isInSpecialPeriod(moment.tz('2026-07-07', 'America/Chicago').toDate())).toBe(true);
    });
    it('includes 2026-07-08 after extension to 07-31', () => {
      expect(isInSpecialPeriod(moment.tz('2026-07-08', 'America/Chicago').toDate())).toBe(true);
    });
    it('includes 2026-07-31', () => {
      expect(SPECIAL_PERIODS.some((p) => p.end === '2026-07-31')).toBe(true);
      expect(isInSpecialPeriod(moment.tz('2026-07-31', 'America/Chicago').toDate())).toBe(true);
    });
    it('excludes 2026-08-01', () => {
      expect(isInSpecialPeriod(moment.tz('2026-08-01', 'America/Chicago').toDate())).toBe(false);
    });
  });
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npm test -- tests/scripts/supplementYSS.test.js`

Expected: FAIL on `includes 2026-07-08`, `includes 2026-07-31`, and/or `excludes 2026-08-01` (period still ends 2026-07-07). Other suites PASS.

- [ ] **Step 3: Commit**

```bash
git add tests/scripts/supplementYSS.test.js
git commit -m "test: expect YSS special period through 2026-07-31"
```

---

### Task 2: Extend SPECIAL_PERIODS and plan path

**Files:**
- Modify: `scripts/supplementYSS.js` (header comment, `SPECIAL_PERIODS`, `NEW_PERIOD_END`, `writeSupplementPlan` outPath)

**Interfaces:**
- Consumes: none new
- Produces: `SPECIAL_PERIODS` last entry `end: '2026-07-31'`, `NEW_PERIOD_END = '2026-07-31'`, plan at `docs/analysis/yss/2026-07-31-supplement-plan.md`

- [ ] **Step 1: Update period constants and header**

In `scripts/supplementYSS.js`:

1. Header comment line listing special periods: change `2026-04-11~2026-07-07` to `2026-04-11~2026-07-31`.

2. Replace the last `SPECIAL_PERIODS` entry and `NEW_PERIOD_END`:

```javascript
const SPECIAL_PERIODS = [
  { start: '2025-11-01', end: '2025-11-30' },
  { start: '2025-12-01', end: '2025-12-31' },
  { start: '2026-01-01', end: '2026-01-31' },
  { start: '2026-02-01', end: '2026-02-23' },
  { start: '2026-04-11', end: '2026-07-31' },
];

const NEW_PERIOD_START = '2026-04-11';
const NEW_PERIOD_END = '2026-07-31';
```

3. In `writeSupplementPlan`, change outPath filename:

```javascript
const outPath = path.join(__dirname, '..', 'docs', 'analysis', 'yss', '2026-07-31-supplement-plan.md');
```

- [ ] **Step 2: Run tests to verify pass**

Run: `npm test -- tests/scripts/supplementYSS.test.js`

Expected: ALL PASS

- [ ] **Step 3: Commit**

```bash
git add scripts/supplementYSS.js
git commit -m "feat: extend YSS supplement special period through 2026-07-31"
```

---

### Task 3: Update ANALYSIS_AND_YSS docs

**Files:**
- Modify: `docs/ANALYSIS_AND_YSS.md`

- [ ] **Step 1: Update special period documentation**

In `docs/ANALYSIS_AND_YSS.md` §3.2:

1. Change item **5.** heading from `2026-04-11 ~ 2026-07-07` to `2026-04-11 ~ 2026-07-31`.
2. Change the expected-scale table heading from `#### 예상 규모 (2026-04-11 ~ 2026-07-07)` to `#### 예상 규모 (2026-04-11 ~ 2026-07-31)`.
3. Update the July row to reflect full month through 07-31:

```markdown
| 2026-07 | 22 | 176h | (dry-run 확정) | (dry-run 확정) |
```

Keep April–June rows as already documented from the prior supplement.

- [ ] **Step 2: Commit**

```bash
git add docs/ANALYSIS_AND_YSS.md
git commit -m "docs: document YSS supplement period through 2026-07-31"
```

---

### Task 4: Dry-run and review plan

**Files:**
- Create (by script): `docs/analysis/yss/2026-07-31-supplement-plan.md`

- [ ] **Step 1: Run dry-run**

Run: `node scripts/supplementYSS.js`

Expected:
- Console summary of records to insert
- File `docs/analysis/yss/2026-07-31-supplement-plan.md` written
- Plan period header shows `2026-04-11 ~ 2026-07-31`
- New records concentrated on **2026-07-08 ~ 2026-07-31** (dates before 07-08 should be absent or zero net new if already filled)

- [ ] **Step 2: Human review gate**

Confirm in plan file:
- Weekdays 7/8–7/31 have Rule 1 and/or Rule 2 totaling 8h/day (weekends only if Audit exists)
- No unexpected dates outside 4/11–7/31 in the "new period" filtered plan

Do **not** run `--execute` until this review is approved in the session.

- [ ] **Step 3: Commit plan output (optional but preferred)**

```bash
git add docs/analysis/yss/2026-07-31-supplement-plan.md
git commit -m "docs: add YSS supplement dry-run plan through 2026-07-31"
```

---

### Task 5: Execute and verify

**Files:**
- Update (by script): `docs/analysis/yss/overview.md`

- [ ] **Step 1: Execute insert**

Run: `node scripts/supplementYSS.js --execute`

Expected: inserts matching dry-run counts for 7/8–7/31; earlier special days skip via idempotency.

- [ ] **Step 2: Re-run execute for idempotency**

Run: `node scripts/supplementYSS.js --execute`

Expected: **0** new records.

- [ ] **Step 3: Analyze**

Run: `node scripts/analyzeYSS.js`

Expected in `docs/analysis/yss/overview.md`:
- Period end ≥ 2026-07-31
- 2026-07 hours ≈ 176h (or ≥ 160h; 40h shortfall gone)
- 40h-미만 months still 0 for recent months

- [ ] **Step 4: Commit analysis refresh**

```bash
git add docs/analysis/yss/overview.md
git commit -m "docs: refresh YSS analysis after 2026-07-31 supplement"
```

---

## Spec Coverage Checklist

| Spec requirement | Task |
|------------------|------|
| Extend SPECIAL_PERIODS / NEW_PERIOD_END to 07-31 | Task 2 |
| Same Rule 1 / Rule 2 | (no code change; covered by existing logic) |
| Plan path `2026-07-31-supplement-plan.md` | Task 2, 4 |
| Update ANALYSIS_AND_YSS.md | Task 3 |
| Dry-run → execute → analyzeYSS | Task 4, 5 |
| Idempotency on re-execute | Task 5 Step 2 |
| Tests for 07-08 / 07-31 / 08-01 boundary | Task 1 |
