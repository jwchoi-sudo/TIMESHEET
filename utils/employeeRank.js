const EMPLOYEE_RANKS = [
  { rank: 1, label: 'Partner' },
  { rank: 2, label: 'Principal/Junior Partner' },
  { rank: 3, label: 'Director' },
  { rank: 4, label: 'Senior Manager' },
  { rank: 5, label: 'Manager' },
  { rank: 6, label: 'Senior Associate' },
  { rank: 7, label: 'Staff Associate' },
];

function employeeRankLabel(rank) {
  const match = EMPLOYEE_RANKS.find((item) => item.rank === Number(rank));
  return match ? match.label : '';
}

function parseEmployeeRank(value) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return { ok: false, error: 'Rank is required' };
  }
  const rank = Number(String(value).trim());
  const match = EMPLOYEE_RANKS.find((item) => item.rank === rank);
  if (!match) {
    return {
      ok: false,
      error: 'Rank must be Partner, Principal/Junior Partner, Director, Senior Manager, Manager, Senior Associate, or Staff Associate',
    };
  }
  return { ok: true, rank: match.rank };
}

module.exports = {
  EMPLOYEE_RANKS,
  employeeRankLabel,
  parseEmployeeRank,
};
