const fs = require('fs');
const path = require('path');
const ejs = require('ejs');
const { buildTimesheetListPath } = require('../../utils/timesheetListQuery');

function renderIndex() {
  const listPath = (pageNumber, employeeOverride) => buildTimesheetListPath({
    page: pageNumber,
    limit: 1000,
    employee: employeeOverride === undefined ? '' : employeeOverride,
  });

  return ejs.renderFile(path.join(__dirname, '../../views/index.ejs'), {
    messages: {},
    employee: [{ employeecode: 'JS', employeename: 'Jane Smith' }],
    company: [
      { clientalias: 'ACME', clientname: 'Acme Co' },
      { clientalias: 'CKP', clientname: 'CKP_AUBURN' },
    ],
    project: [
      { projectcode: '000', projectdescription: 'Internal' },
      { projectcode: 'P1', projectdescription: 'Audit' },
    ],
    recentClients: ['ACME'],
    activity: [{ activitycode: 'A1', activitydescription: 'Review' }],
    timesheets: [{
      _id: 'abc',
      employeeCode: 'JS',
      clientCode: 'ACME',
      projectCode: 'P1',
      activityCode: 'A1',
      timesheetDate: new Date('2026-09-01T12:00:00Z'),
      entryDate: new Date('2026-09-02T12:00:00Z'),
      editDate: null,
      hoursWorked: 3.5,
      notes: 'Called client',
    }],
    moment: require('moment-timezone'),
    page: 1,
    limit: 1000,
    totalPages: 1,
    selectedEmployee: 'JS',
    listPath,
  });
}

describe('timesheet index entries', () => {
  it('renders a phone card and the desktop row for the same entry', async () => {
    const html = await renderIndex();

    expect(html).toContain('class="table-container index-table"');
    expect(html).toContain('class="entry-card js-timesheet-entry"');
    expect(html).toContain('js-timesheet-entry');
    expect(html).toContain('Jane Smith');
    expect(html).toContain('Acme Co');
    expect(html).toContain('Audit');
    expect(html).toContain('Review');
    expect(html).toContain('3.5');
    expect(html).toContain('data-note="Called client"');
    expect(html).toContain('class="entry-card-day">T<');
    expect(html).toContain('<option value="JS" selected>JS | Jane Smith</option>');
    expect(html).toContain('<optgroup label="Recent">');
    expect(html).toContain('<option value="CKP">CKP | CKP_AUBURN</option>');
    expect(html).not.toContain('value="CKP" selected');
    expect(html).toContain('<option value="000" selected>000 | Internal</option>');
    expect(html).toContain('id="nav-loading"');
    expect(html).toContain('>Loading<');

    const filterAt = html.indexOf('id="table-filter"');
    const cardsAt = html.indexOf('class="entry-cards"');
    const tableAt = html.indexOf('class="table-container index-table"');
    const pagesAt = html.indexOf('aria-label="pagination"');
    expect(filterAt).toBeLessThan(cardsAt);
    expect(cardsAt).toBeLessThan(pagesAt);
    expect(tableAt).toBeLessThan(pagesAt);
  });

  it('hides the table and shows cards only under 768px', () => {
    const css = fs.readFileSync(path.join(__dirname, '../../public/stylesheets/style.css'), 'utf8');
    expect(css).toContain('.entry-cards');
    expect(css).toContain('.index-table');
    expect(css).toMatch(/@media \(max-width: 768px\)/);
  });

  it('stacks the new-entry modal fields on a phone', async () => {
    const html = await renderIndex();
    const css = fs.readFileSync(path.join(__dirname, '../../public/stylesheets/style.css'), 'utf8');
    const appJs = fs.readFileSync(path.join(__dirname, '../../public/javascripts/app.js'), 'utf8');

    expect(html).toContain('data-label="Employee Information"');
    expect(html).toContain('data-label="Client"');
    expect(html).toContain('data-label="Project"');
    expect(html).toContain('data-label="Activity"');
    expect(html).toContain('data-label="Created At"');
    expect(html).toContain('data-label="Date"');
    expect(html).toContain('data-label="Hours Worked"');
    expect(html).toContain('data-label="Memo"');
    expect(appJs).toContain('data-label="Hours"');
    expect(css).toContain('#modal-new-entry td[data-label]::before');
    expect(css).toContain('#modal-new-entry .modal-content');
    expect(css).toMatch(/#modal-new-entry \.modal-content\s*\{[^}]*min-width:\s*0/);
  });
});
