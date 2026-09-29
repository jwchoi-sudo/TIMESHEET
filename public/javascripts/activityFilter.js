function activityVisibleForProject(projectCode, activityCode, clientCode) {
  const client = String(clientCode || '').trim();
  const project = String(projectCode || '').trim();
  const activityText = String(activityCode || '').trim();
  if (client === 'IND') return activityText === '000';
  const activity = Number.parseInt(activityText, 10);
  if (!Number.isFinite(activity)) return false;
  if (project === '000') return activity >= 600;
  return activity >= 0 && activity <= 12;
}

function projectVisibleForClient(clientCode, projectCode) {
  const client = String(clientCode || '').trim();
  const project = String(projectCode || '').trim();
  if (!project) return false;
  if (client === 'CKP') return project === '000';
  if (client === 'IND') return project === '201';
  return project !== '000';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { activityVisibleForProject, projectVisibleForClient };
}
