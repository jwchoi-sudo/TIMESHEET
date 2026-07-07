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
