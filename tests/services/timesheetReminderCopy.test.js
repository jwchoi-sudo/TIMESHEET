const {
  formatHours,
  personalMessage,
  channelMessage,
  DEFAULT_PUBLIC_URL,
} = require('../../services/timesheetReminderService');

describe('timesheet reminder copy', () => {
  it('formats whole hours without a decimal and rounds half up', () => {
    expect(formatHours(8)).toBe('8');
    expect(formatHours(0)).toBe('0');
    expect(formatHours(6.5)).toBe('6.5');
    expect(formatHours(6.25)).toBe('6.3');
  });

  it('builds the personal chat from the spec', () => {
    expect(personalMessage({ date: '2026-09-29', hours: 6.5, publicUrl: DEFAULT_PUBLIC_URL })).toBe(
      '오늘(2026-09-29) 타임시트가 8시간 미만입니다. 현재 6.5시간. 5시 전에 입력을 마쳐 주세요.\n'
      + 'https://timesheet-z58n.onrender.com',
    );
  });

  it('splits the channel report into disjoint groups and drops empty lines', () => {
    const text = channelMessage({
      date: '2026-09-29',
      employees: [
        { employeeCode: 'ANN', employeeName: 'Kim', hours: 8, teamsUpn: 'a@firm.com', dmSent: false, dmFailed: false },
        { employeeCode: 'BOB', employeeName: 'Kim', hours: 6.5, teamsUpn: 'b@firm.com', dmSent: true, dmFailed: false },
        { employeeCode: 'CY', employeeName: 'Cy', hours: 0, teamsUpn: null, dmSent: false, dmFailed: false },
        { employeeCode: 'DEE', employeeName: 'Dee', hours: 1, teamsUpn: 'd@firm.com', dmSent: false, dmFailed: true },
      ],
    });

    expect(text).toBe([
      '2026-09-29 타임시트',
      '달성: Kim (ANN)',
      '미달성: Kim (BOB) (6.5시간)',
      '메일 없음: Cy',
      '발송 실패: Dee (1시간)',
    ].join('\n'));
  });

  it('lists only the met line when everyone is complete', () => {
    expect(channelMessage({
      date: '2026-09-29',
      employees: [
        { employeeCode: 'ANN', employeeName: 'Ann', hours: 8, teamsUpn: null, dmSent: false, dmFailed: false },
      ],
    })).toBe('2026-09-29 타임시트\n달성: Ann');
  });

  it('says there is nobody when the roster is empty', () => {
    expect(channelMessage({ date: '2026-09-29', employees: [] })).toBe(
      '2026-09-29 타임시트\n대상 직원 없음',
    );
  });
});
