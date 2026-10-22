const fs = require('fs');
const path = require('path');

describe('employees rank form', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../views/admin/employees.ejs'), 'utf8');

  it('requires rank on add and edit, and shows it in both lists', () => {
    expect(src).toContain('name="rank"');
    expect(src).toContain('id="edit-employee-rank"');
    expect(src).toContain('data-rank="<%= emp.rank || \'\' %>"');
    expect(src).toContain('rankLabel(emp.rank)');
    expect(src.match(/required/g).length).toBeGreaterThanOrEqual(4);
    expect(src.match(/<th>Rank<\/th>/g)).toHaveLength(2);
  });
});
