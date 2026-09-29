const { activityVisibleForProject, projectVisibleForClient } = require('../../public/javascripts/activityFilter');

describe('activityVisibleForProject', () => {
  it('shows only activity 600 and above when the project is 000', () => {
    expect(activityVisibleForProject('000', '600')).toBe(true);
    expect(activityVisibleForProject('000', '611')).toBe(true);
    expect(activityVisibleForProject('000', '012')).toBe(false);
    expect(activityVisibleForProject('000', '000')).toBe(false);
  });

  it('shows only activity 000 through 012 for every other project', () => {
    expect(activityVisibleForProject('100', '000')).toBe(true);
    expect(activityVisibleForProject('100', '012')).toBe(true);
    expect(activityVisibleForProject('406', '010')).toBe(true);
    expect(activityVisibleForProject('100', '013')).toBe(false);
    expect(activityVisibleForProject('100', '600')).toBe(false);
  });

  it('locks CKP to project 000 and lets other clients choose other projects', () => {
    expect(projectVisibleForClient('CKP', '000')).toBe(true);
    expect(projectVisibleForClient('CKP', '100')).toBe(false);
    expect(projectVisibleForClient('ACME', '100')).toBe(true);
    expect(projectVisibleForClient('ACME', '000')).toBe(false);
  });
});
