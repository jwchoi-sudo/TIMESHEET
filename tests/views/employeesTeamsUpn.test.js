const fs = require('fs');
const path = require('path');

describe('employees Teams email form', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../views/admin/employees.ejs'), 'utf8');

  it('has the field on add, both lists, and the edit modal', () => {
    expect(src).toContain('name="teamsUpn"');
    expect(src).toContain('id="edit-employee-upn"');
    expect(src).toContain('data-upn="<%= emp.teamsUpn || \'\' %>"');
    expect(src.match(/Teams email/g).length).toBeGreaterThanOrEqual(3);
  });
});
