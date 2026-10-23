const fs = require('fs');
const path = require('path');

describe('timesheet hour inputs', () => {
  it('requires a positive hour on the new entry form', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../views/index.ejs'), 'utf8');
    expect(src).toContain('name="hoursWorked" step="0.25" min="0.01"');
  });

  it('keeps zero available on the edit form', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../views/edit.ejs'), 'utf8');
    expect(src).toContain('name="hoursWorked" step="0.25" min="0"');
  });
});
