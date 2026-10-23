const fs = require('fs');
const path = require('path');

describe('monitoring zero entries table', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../views/admin/monitoring.ejs'), 'utf8');

  it('renders a separate zero-entry table', () => {
    expect(src).toContain('Zero entries');
    expect(src).toContain('zeroEntries');
    expect(src).toContain('No zero entries this week');
  });
});
