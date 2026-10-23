const fs = require('fs');
const path = require('path');

describe('new entry save errors', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../public/javascripts/app.js'), 'utf8');

  it('alerts the server field message', () => {
    expect(src).toContain('data.errors[0].msg');
    expect(src).toContain('alert(err.message');
  });

  it('tells the user on Save that only vacation can be dated in the future', () => {
    expect(src).toContain('휴가(CKP / 000 / 605) 이외에는 미래 일정을 넣을 수 없습니다.');
    expect(src).toContain('futureEntryBlock(form)');
    expect(src).toContain('form[action*="/edit/"]');
  });
});
