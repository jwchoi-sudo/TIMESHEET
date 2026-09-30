function normalizeTeamsUpn(raw) {
  if (raw == null) return { ok: true, upn: null };
  const upn = String(raw).trim().toLowerCase();
  if (upn === '') return { ok: true, upn: null };
  const parts = upn.split('@');
  if (parts.length !== 2 || parts[0].length < 1 || parts[1].length < 1 || /\s/.test(upn)) {
    return { ok: false, error: 'Teams email must look like name@domain' };
  }
  return { ok: true, upn };
}

module.exports = { normalizeTeamsUpn };
