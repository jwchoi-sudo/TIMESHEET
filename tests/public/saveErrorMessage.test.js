const fs = require('fs');
const path = require('path');

describe('new entry save errors', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../public/javascripts/app.js'), 'utf8');

  it('alerts the server field message', () => {
    expect(src).toContain('data.errors[0].msg');
    expect(src).toContain('alert(err.message');
  });
});
