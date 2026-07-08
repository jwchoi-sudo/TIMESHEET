# Mail Register Summary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show real-time pending mail counts from the public Google Sheet in the navbar badge and a `/mail-register` summary page.

**Architecture:** Server fetches the public CSV export URL on each authenticated page load, parses rows after the `#` header row, treats any row where `진행상황 !== '완료'` as pending, and renders aggregates via EJS. No Google API credentials; no caching.

**Tech Stack:** Node.js 20 (native `fetch`), Express, EJS, Bulma, Jest

**Spec:** `docs/superpowers/specs/2026-07-07-mail-register-summary-design.md`

---

## File map

| File | Responsibility |
|------|----------------|
| `services/mailRegisterService.js` | CSV fetch, parse, filter, aggregate |
| `controllers/mailRegisterController.js` | Render summary page |
| `routes/mailRegister.js` | `GET /mail-register` |
| `middleware/mailRegisterLocals.js` | Set `res.locals.mailPendingCount` on auth routes |
| `views/mail-register.ejs` | Summary UI |
| `views/partials/navbar.ejs` | Badge + link to `/mail-register` |
| `app.js` | Register router + locals middleware |
| `.env.example` | Document `MAIL_REGISTER_*` vars |
| `tests/fixtures/mail-register-sample.csv` | Test fixture |
| `tests/services/mailRegisterService.test.js` | Unit tests |

---

### Task 1: CSV parsing service (TDD core)

**Files:**
- Create: `tests/fixtures/mail-register-sample.csv`
- Create: `tests/services/mailRegisterService.test.js`
- Create: `services/mailRegisterService.js`

- [ ] **Step 1: Add test fixture**

Create `tests/fixtures/mail-register-sample.csv` with a minimal realistic structure (instruction rows + header + data):

```csv
,,,instruction row,,,,,,,,,
,#,수발신,Date,Tracking No.,수신자/발신자,수신처,발신처,이니셜,Date,클라이언트,안내,진행상황,개봉,내용
,25-I-001,발신,9/24/2025,-,SMJ,-,IRS,SMJ,9/24/2025,DAON SERVICE INC,9/25/2025,완료,-,Done item
,25-I-002,수신,9/16/2025,-,CYK,ONE SOLUTIONS LLC,Court,SCK,9/23/2025,ONE SOLUTIONS LLC,9/26/2025,진행중,Y,In progress
,26-I-003,수신,1/6/2026,-,CYK,ACME,State,-,1/6/2026,ACME CORP,-,-,Y,Unset dash
,26-I-004,수신,1/7/2026,-,SMJ,FOO,BAR,SMJ,1/7/2026,FOO INC,,,N,Empty status
,not-a-row,수신,1/1/2026,-,SMJ,,,,,,,진행중,,Should be skipped
```

Expected pending: 3 rows (25-I-002, 26-I-003, 26-I-004). Completed: 1.

- [ ] **Step 2: Write failing tests**

Create `tests/services/mailRegisterService.test.js`:

```javascript
const fs = require('fs');
const path = require('path');
const mailRegisterService = require('../../services/mailRegisterService');

const fixturePath = path.join(__dirname, '../fixtures/mail-register-sample.csv');
const fixtureCsv = fs.readFileSync(fixturePath, 'utf8');

describe('mailRegisterService', () => {
  describe('parseCsvText', () => {
    it('parses rows and skips non-id rows', () => {
      const rows = mailRegisterService.parseCsvText(fixtureCsv);
      expect(rows).toHaveLength(4);
      expect(rows.map((r) => r.id)).toEqual([
        '25-I-001',
        '25-I-002',
        '26-I-003',
        '26-I-004',
      ]);
    });
  });

  describe('summarizeRows', () => {
    it('counts pending as 진행상황 !== 완료', () => {
      const rows = mailRegisterService.parseCsvText(fixtureCsv);
      const summary = mailRegisterService.summarizeRows(rows);
      expect(summary.totalPending).toBe(3);
      expect(summary.incomingPending).toBe(2);
      expect(summary.outgoingPending).toBe(0);
      expect(summary.byHandler).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ handler: 'CYK', total: 2, inProgress: 1, unset: 1 }),
          expect.objectContaining({ handler: 'SMJ', total: 1, inProgress: 0, unset: 1 }),
        ]),
      );
    });

    it('sorts items by date descending', () => {
      const rows = mailRegisterService.parseCsvText(fixtureCsv);
      const summary = mailRegisterService.summarizeRows(rows);
      expect(summary.items[0].id).toBe('26-I-004');
    });
  });

  describe('fetchAndSummarize', () => {
    beforeEach(() => {
      global.fetch = jest.fn();
    });

    it('returns error when fetch fails', async () => {
      global.fetch.mockResolvedValue({ ok: false, status: 500 });
      const result = await mailRegisterService.fetchAndSummarize();
      expect(result.error).toBeTruthy();
      expect(result.totalPending).toBe(0);
    });

    it('returns summary on success', async () => {
      global.fetch.mockResolvedValue({ ok: true, text: async () => fixtureCsv });
      const result = await mailRegisterService.fetchAndSummarize();
      expect(result.error).toBeNull();
      expect(result.totalPending).toBe(3);
      expect(result.fetchedAt).toBeInstanceOf(Date);
    });
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npm test -- tests/services/mailRegisterService.test.js
```

Expected: FAIL — `Cannot find module '../../services/mailRegisterService'`

- [ ] **Step 4: Implement `services/mailRegisterService.js`**

```javascript
const logger = require('../config/logger');

const SHEET_ID =
  process.env.MAIL_REGISTER_SHEET_ID ||
  '1mo4IBoUP5Yrs3s3r8d1sn_TYkwjistyrBaLl8fx90x4';
const GID = process.env.MAIL_REGISTER_GID || '0';
const FETCH_TIMEOUT_MS = 10_000;
const ID_PATTERN = /^\d{2}-[IO]-\d{3}$/;

const COL = {
  ID: '#',
  TYPE: '수발신',
  DATE: 'Date',
  HANDLER: '수신자/발신자',
  CLIENT: '클라이언트',
  STATUS: '진행상황',
  SUMMARY: '내용',
};

function buildCsvUrl() {
  return `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID}`;
}

function parseCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (ch === ',' && !inQuotes) {
      cells.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current);
  return cells;
}

function parseCsvText(csvText) {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim());
  let headerIndex = -1;
  let colIndex = {};

  for (let i = 0; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    const hashIdx = cells.findIndex((c) => c.trim() === COL.ID);
    if (hashIdx === -1) continue;
    headerIndex = i;
    const header = cells.map((c) => c.trim());
    colIndex = Object.fromEntries(
      Object.entries(COL).map(([key, name]) => [key, header.indexOf(name)]),
    );
    break;
  }

  if (headerIndex === -1 || colIndex.ID === -1) {
    throw new Error('Mail Register header row not found');
  }

  const get = (cells, idx) => (idx >= 0 && idx < cells.length ? cells[idx].trim() : '');

  const rows = [];
  for (let i = headerIndex + 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    const id = get(cells, colIndex.ID);
    if (!ID_PATTERN.test(id)) continue;
    rows.push({
      id,
      type: get(cells, colIndex.TYPE),
      date: get(cells, colIndex.DATE),
      handler: get(cells, colIndex.HANDLER),
      client: get(cells, colIndex.CLIENT),
      status: get(cells, colIndex.STATUS),
      summary: get(cells, colIndex.SUMMARY),
    });
  }
  return rows;
}

function isPending(row) {
  return row.status !== '완료';
}

function parseDateValue(value) {
  const ts = Date.parse(value);
  return Number.isNaN(ts) ? 0 : ts;
}

function summarizeRows(rows) {
  const pending = rows.filter(isPending);
  const byHandlerMap = new Map();

  for (const row of pending) {
    const handler = row.handler || '(unknown)';
    if (!byHandlerMap.has(handler)) {
      byHandlerMap.set(handler, { handler, total: 0, inProgress: 0, unset: 0 });
    }
    const entry = byHandlerMap.get(handler);
    entry.total += 1;
    if (row.status === '진행중') entry.inProgress += 1;
    else entry.unset += 1;
  }

  const items = [...pending].sort(
    (a, b) => parseDateValue(b.date) - parseDateValue(a.date),
  );

  return {
    fetchedAt: new Date(),
    totalPending: pending.length,
    incomingPending: pending.filter((r) => r.type === '수신').length,
    outgoingPending: pending.filter((r) => r.type === '발신').length,
    byHandler: [...byHandlerMap.values()].sort((a, b) => b.total - a.total),
    items,
    error: null,
  };
}

function emptySummary(error) {
  return {
    fetchedAt: new Date(),
    totalPending: 0,
    incomingPending: 0,
    outgoingPending: 0,
    byHandler: [],
    items: [],
    error,
  };
}

async function fetchAndSummarize() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(buildCsvUrl(), { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Google Sheets responded with ${response.status}`);
    }
    const csvText = await response.text();
    const rows = parseCsvText(csvText);
    return summarizeRows(rows);
  } catch (err) {
    logger.error('mailRegisterService.fetchAndSummarize failed', { error: err.message });
    return emptySummary(err.message);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  buildCsvUrl,
  parseCsvText,
  summarizeRows,
  fetchAndSummarize,
};
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
npm test -- tests/services/mailRegisterService.test.js
```

Expected: PASS (5 tests)

- [ ] **Step 6: Commit**

```bash
git add tests/fixtures/mail-register-sample.csv tests/services/mailRegisterService.test.js services/mailRegisterService.js
git commit -m "feat: add mail register CSV parsing service"
```

---

### Task 2: Controller and route

**Files:**
- Create: `controllers/mailRegisterController.js`
- Create: `routes/mailRegister.js`
- Modify: `app.js` (register router)

- [ ] **Step 1: Create controller**

`controllers/mailRegisterController.js`:

```javascript
const mailRegisterService = require('../services/mailRegisterService');
const logger = require('../config/logger');

const SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1mo4IBoUP5Yrs3s3r8d1sn_TYkwjistyrBaLl8fx90x4/edit?usp=sharing';

class MailRegisterController {
  async getSummaryPage(req, res, next) {
    try {
      const summary = await mailRegisterService.fetchAndSummarize();
      const username = (req.user && req.user.username) || '';
      const currentHandler = /^[A-Z]{3}$/i.test(username)
        ? username.toUpperCase()
        : null;

      res.render('mail-register', {
        markdown: false,
        summary,
        sheetUrl: SHEET_URL,
        currentHandler,
        messages: res.locals.messages || {},
      });
    } catch (error) {
      logger.error('Error rendering mail register page:', error);
      next(error);
    }
  }
}

module.exports = new MailRegisterController();
```

Note: current app uses shared login `user`, so `currentHandler` will be `null` until per-employee auth exists. Row highlight is a no-op until then — acceptable per spec.

- [ ] **Step 2: Create route**

`routes/mailRegister.js`:

```javascript
const express = require('express');
const router = express.Router();
const mailRegisterController = require('../controllers/mailRegisterController');
const { isAuthenticated } = require('../controllers/middlewares');
const { apiLimiter } = require('../middleware/rateLimiter');

router.get(
  '/',
  apiLimiter,
  isAuthenticated,
  mailRegisterController.getSummaryPage.bind(mailRegisterController),
);

module.exports = router;
```

- [ ] **Step 3: Register in `app.js`**

Add near other router imports (~line 41):

```javascript
const mailRegisterRouter = require('./routes/mailRegister');
```

Add near protected routes (~line 384):

```javascript
app.use('/mail-register', mailRegisterRouter);
```

- [ ] **Step 4: Smoke test route manually**

```bash
npm start
```

Visit `http://localhost:3000/mail-register` after login. Expected: page renders (view may 500 until Task 3 — that's OK for now).

- [ ] **Step 5: Commit**

```bash
git add controllers/mailRegisterController.js routes/mailRegister.js app.js
git commit -m "feat: add mail register summary route"
```

---

### Task 3: Summary page view

**Files:**
- Create: `views/mail-register.ejs`

- [ ] **Step 1: Create view** (follow `views/admin/monitoring.ejs` patterns)

Key elements:
- `include('../partials/navbar')`
- Title: "Mail Register Summary"
- Button: `Open Google Sheet ↗` → `sheetUrl`, `target="_blank"`
- If `summary.error`: Bulma `notification is-warning`
- Else if `summary.totalPending === 0`: `notification is-success` "모든 메일이 완료되었습니다"
- Three summary boxes: total / incoming / outgoing pending
- Handler table with `byHandler` data; add `has-background-info-light` when `handler === currentHandler`
- Items table: id, type, date, handler, client, status (tag), summary (truncate 50 chars)
- Footer: `Last updated: <%= summary.fetchedAt %>` formatted in America/Chicago

Use inline helper for status tag class:
- `진행중` → `is-warning`
- `-` or empty → `is-light`
- else → `is-info`

- [ ] **Step 2: Manual verify page**

```bash
npm start
```

Login → `/mail-register`. Expected: counts match live sheet (~57 pending as of spec date).

- [ ] **Step 3: Commit**

```bash
git add views/mail-register.ejs
git commit -m "feat: add mail register summary page view"
```

---

### Task 4: Navbar badge + locals middleware

**Files:**
- Create: `middleware/mailRegisterLocals.js`
- Modify: `views/partials/navbar.ejs`
- Modify: `app.js`

- [ ] **Step 1: Create middleware**

`middleware/mailRegisterLocals.js`:

```javascript
const mailRegisterService = require('../services/mailRegisterService');

async function mailRegisterLocals(req, res, next) {
  res.locals.mailPendingCount = null;
  res.locals.mailSummaryError = null;

  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return next();
  }

  try {
    const summary = await mailRegisterService.fetchAndSummarize();
    if (!summary.error) {
      res.locals.mailPendingCount = summary.totalPending;
    } else {
      res.locals.mailSummaryError = summary.error;
    }
  } catch {
    res.locals.mailPendingCount = null;
  }

  return next();
}

module.exports = mailRegisterLocals;
```

- [ ] **Step 2: Register middleware in `app.js`**

After CSRF `res.locals` block (~line 374), before protected routes:

```javascript
const mailRegisterLocals = require('./middleware/mailRegisterLocals');
app.use(mailRegisterLocals);
```

- [ ] **Step 3: Update navbar**

Replace Mail Register link block in `views/partials/navbar.ejs`:

```ejs
<a class="navbar-item" href="/mail-register">
    Mail Register
    <% if (typeof mailPendingCount === 'number' && mailPendingCount > 0) { %>
    <span class="tag is-warning is-light ml-2"><%= mailPendingCount %></span>
    <% } %>
</a>
```

- [ ] **Step 4: Manual verify badge**

Login → `/index`. Expected: navbar shows `Mail Register` with warning tag count. Click → `/mail-register`.

- [ ] **Step 5: Commit**

```bash
git add middleware/mailRegisterLocals.js views/partials/navbar.ejs app.js
git commit -m "feat: show mail register pending count in navbar"
```

---

### Task 5: Environment docs + full test run

**Files:**
- Create: `.env.example`
- Modify: `docs/superpowers/specs/2026-07-07-mail-register-summary-design.md` (status → Implemented after done)

- [ ] **Step 1: Create `.env.example`**

```env
# Required (existing)
MONGODB_URI=mongodb://localhost:27017/timesheet
SESSION_SECRET=change-me
PASSWORD=change-me

# Mail Register (optional — defaults to production sheet)
MAIL_REGISTER_SHEET_ID=1mo4IBoUP5Yrs3s3r8d1sn_TYkwjistyrBaLl8fx90x4
MAIL_REGISTER_GID=0
```

- [ ] **Step 2: Run full test suite**

```bash
npm test
```

Expected: all tests PASS

- [ ] **Step 3: Run linter**

```bash
npm run lint
```

Expected: no errors in new files

- [ ] **Step 4: Commit**

```bash
git add .env.example
git commit -m "docs: add env example for mail register sheet config"
```

---

### Task 6: Manual acceptance checklist

- [ ] `/mail-register` loads without error when sheet is public
- [ ] Pending count matches sheet (filter: `진행상황` ≠ `완료`)
- [ ] Navbar badge matches `totalPending`
- [ ] Mark one row `완료` in sheet → refresh → count decreases by 1
- [ ] `Open Google Sheet` opens original spreadsheet
- [ ] Temporarily set bad `MAIL_REGISTER_SHEET_ID` → page shows warning, app still works

---

## Performance note

Each authenticated page triggers one Google Sheets fetch via `mailRegisterLocals`. For a small team this is acceptable per spec. If latency becomes an issue later, add a short TTL cache in `mailRegisterService` (out of scope for v1).

## Out of scope (do not implement)

- Google Sheets API / service account
- Writing back to the sheet
- Email/Slack notifications
- Per-user auth / employee login
