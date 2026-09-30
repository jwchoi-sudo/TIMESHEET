function pad(n) {
  return String(n).padStart(2, '0');
}

function ymd(y, m, d) {
  return `${y}-${pad(m)}-${pad(d)}`;
}

function parseYmd(value) {
  const [y, m, d] = value.split('-').map(Number);
  return { y, m, d };
}

function formatUtc(date) {
  return ymd(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function addDays(value, count) {
  const { y, m, d } = parseYmd(value);
  return formatUtc(new Date(Date.UTC(y, m - 1, d + count)));
}

function weekdayIndex(value) {
  const { y, m, d } = parseYmd(value);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function isWeekendYmd(value) {
  const day = weekdayIndex(value);
  return day === 0 || day === 6;
}

function nthWeekdayOfMonth(year, month, weekday, n) {
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const day = 1 + ((weekday - firstDow + 7) % 7) + (n - 1) * 7;
  return ymd(year, month, day);
}

function lastWeekdayOfMonth(year, month, weekday) {
  const last = new Date(Date.UTC(year, month, 0));
  const delta = (last.getUTCDay() - weekday + 7) % 7;
  return ymd(year, month, last.getUTCDate() - delta);
}

function observeFixed(actual) {
  const dow = weekdayIndex(actual);
  if (dow === 6) return addDays(actual, -1);
  if (dow === 0) return addDays(actual, 1);
  return actual;
}

function nextFreeWeekday(start, taken) {
  let cursor = start;
  while (taken.has(cursor) || isWeekendYmd(cursor)) {
    cursor = addDays(cursor, 1);
  }
  return cursor;
}

function placeObserved(actuals) {
  const taken = new Set();
  return actuals.slice().sort().map((actual) => {
    const date = nextFreeWeekday(observeFixed(actual), taken);
    taken.add(date);
    return date;
  });
}

function holidayActuals(year) {
  return [
    ymd(year, 1, 1),
    nthWeekdayOfMonth(year, 1, 1, 3),
    nthWeekdayOfMonth(year, 2, 1, 3),
    lastWeekdayOfMonth(year, 5, 1),
    ymd(year, 6, 19),
    ymd(year, 7, 4),
    nthWeekdayOfMonth(year, 9, 1, 1),
    nthWeekdayOfMonth(year, 10, 1, 2),
    ymd(year, 11, 11),
    nthWeekdayOfMonth(year, 11, 4, 4),
    ymd(year, 12, 25),
  ];
}

function observedSet(year) {
  return new Set(placeObserved(holidayActuals(year)));
}

function isUsFederalHoliday(dateStr) {
  const { y } = parseYmd(dateStr);
  return observedSet(y - 1).has(dateStr)
    || observedSet(y).has(dateStr)
    || observedSet(y + 1).has(dateStr);
}

module.exports = {
  isUsFederalHoliday,
  placeObserved,
};
