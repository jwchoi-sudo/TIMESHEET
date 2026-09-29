function activityVisibleForProject(projectCode, activityCode) {
  const project = String(projectCode || '').trim();
  const activity = Number.parseInt(String(activityCode || '').trim(), 10);
  if (!Number.isFinite(activity)) return false;
  if (project === '000') return activity >= 600;
  return activity >= 0 && activity <= 12;
}

function projectVisibleForClient(clientCode, projectCode) {
  const client = String(clientCode || '').trim();
  const project = String(projectCode || '').trim();
  if (!project) return false;
  if (client === 'CKP') return project === '000';
  return project !== '000';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { activityVisibleForProject, projectVisibleForClient };
}
