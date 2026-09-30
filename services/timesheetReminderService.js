const DEFAULT_PUBLIC_URL = 'https://timesheet-z58n.onrender.com';

function formatHours(hours) {
  const n = Number(hours) || 0;
  const rounded = Math.round(n * 10) / 10;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(1);
}

function personalMessage({ date, hours, publicUrl }) {
  const url = publicUrl || DEFAULT_PUBLIC_URL;
  return `오늘(${date}) 타임시트가 8시간 미만입니다. 현재 ${formatHours(hours)}시간. 5시 전에 입력을 마쳐 주세요.\n${url}`;
}

function withLabels(employees) {
  const counts = new Map();
  employees.forEach((employee) => {
    counts.set(employee.employeeName, (counts.get(employee.employeeName) || 0) + 1);
  });
  return employees.map((employee) => ({
    ...employee,
    label: counts.get(employee.employeeName) > 1
      ? `${employee.employeeName} (${employee.employeeCode})`
      : employee.employeeName,
  }));
}

function classify(employees) {
  const labeled = withLabels(employees.slice().sort((a, b) => a.employeeCode.localeCompare(b.employeeCode)));
  const groups = { met: [], missingEmail: [], sendFailed: [], incomplete: [] };
  labeled.forEach((employee) => {
    if (employee.hours >= 8) {
      groups.met.push(employee);
      return;
    }
    if (!employee.teamsUpn) {
      groups.missingEmail.push(employee);
      return;
    }
    if (employee.dmFailed && !employee.dmSent) {
      groups.sendFailed.push(employee);
      return;
    }
    groups.incomplete.push(employee);
  });
  return groups;
}

function channelMessage({ date, employees }) {
  const header = `${date} 타임시트`;
  if (!employees.length) return `${header}\n대상 직원 없음`;
  const groups = classify(employees);
  const lines = [header];
  if (groups.met.length) lines.push(`달성: ${groups.met.map((e) => e.label).join(', ')}`);
  if (groups.incomplete.length) {
    lines.push(`미달성: ${groups.incomplete.map((e) => `${e.label} (${formatHours(e.hours)}시간)`).join(', ')}`);
  }
  if (groups.missingEmail.length) lines.push(`메일 없음: ${groups.missingEmail.map((e) => e.label).join(', ')}`);
  if (groups.sendFailed.length) {
    lines.push(`발송 실패: ${groups.sendFailed.map((e) => `${e.label} (${formatHours(e.hours)}시간)`).join(', ')}`);
  }
  return lines.join('\n');
}

module.exports = {
  DEFAULT_PUBLIC_URL,
  formatHours,
  personalMessage,
  classify,
  channelMessage,
};
