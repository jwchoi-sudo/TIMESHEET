function normalizeEmployeeCode(value) {
  return String(value || '').trim().toUpperCase();
}

function buildTimesheetListPath({ page = 1, limit = 1000, employee = '', filter = '' } = {}) {
  const params = new URLSearchParams();
  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  params.set('page', String(Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1));
  params.set('limit', String(Number.isFinite(limitNum) && limitNum > 0 ? limitNum : 1000));

  const code = normalizeEmployeeCode(employee);
  if (code) params.set('employee', code);

  const term = String(filter || '').trim();
  if (term) params.set('filter', term);

  return `/index?${params.toString()}`;
}

module.exports = {
  normalizeEmployeeCode,
  buildTimesheetListPath,
};
