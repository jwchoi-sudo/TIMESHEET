const fs = require('fs');
const path = require('path');

describe('monitoring rank groups', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../views/admin/monitoring.ejs'), 'utf8');

  it('inserts a rank heading before each employee group', () => {
    expect(src).toContain('rankLabel(stat.rank)');
    expect(src).toContain('Unassigned');
    expect(src).toContain('colspan="10"');
  });
});
