/**
 * Whole UTC calendar days from Audit Report Date to Archived At.
 * Matches the calendar basis used for 60-day compliance (not persisted).
 */
function getUtcCalendarDaysAfterReport(reportDate, serverTimestamp) {
  if (!reportDate || !serverTimestamp) return null;
  const r = new Date(reportDate);
  const s = new Date(serverTimestamp);
  if (Number.isNaN(r.getTime()) || Number.isNaN(s.getTime())) return null;
  const start = Date.UTC(r.getUTCFullYear(), r.getUTCMonth(), r.getUTCDate());
  const end = Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate());
  return Math.round((end - start) / 86400000);
}

module.exports = { getUtcCalendarDaysAfterReport };
