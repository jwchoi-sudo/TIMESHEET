const axios = require('axios');
const { planGoogleSync } = require('./calendarSchedule');

const TOKEN_URL = 'https://oauth2.googleapis.com/token';

function isConfigured(env = process.env) {
  return Boolean(
    env.GOOGLE_CLIENT_ID
    && env.GOOGLE_CLIENT_SECRET
    && env.GOOGLE_REFRESH_TOKEN
    && env.GOOGLE_CALENDAR_ID,
  );
}

function eventsUrl(calendarId, eventId) {
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
  return eventId ? `${base}/${encodeURIComponent(eventId)}` : base;
}

async function accessToken(env, http) {
  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    refresh_token: env.GOOGLE_REFRESH_TOKEN,
    grant_type: 'refresh_token',
  });
  const response = await http.post(TOKEN_URL, body.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return response.data.access_token;
}

async function syncSchedule(schedule, options = {}) {
  const env = options.env || process.env;
  const http = options.http || axios;
  if (!isConfigured(env)) {
    const error = new Error('Google Calendar is not connected.');
    error.statusCode = 400;
    throw error;
  }
  const token = await accessToken(env, http);
  const headers = { Authorization: `Bearer ${token}` };
  const ids = [];
  const actions = planGoogleSync(schedule);
  for (let i = 0; i < actions.length; i += 1) {
    const action = actions[i];
    if (action.op === 'patch') {
      await http.patch(eventsUrl(env.GOOGLE_CALENDAR_ID, action.eventId), action.body, { headers });
      ids.push(action.eventId);
    } else if (action.op === 'insert') {
      const response = await http.post(eventsUrl(env.GOOGLE_CALENDAR_ID), action.body, { headers });
      ids.push(response.data.id);
    } else if (action.op === 'delete') {
      try {
        await http.delete(eventsUrl(env.GOOGLE_CALENDAR_ID, action.eventId), { headers });
      } catch (error) {
        const status = error.response && error.response.status;
        if (status !== 404 && status !== 410) throw error;
      }
    }
  }
  return ids;
}

async function listEvents(timeMin, timeMax, options = {}) {
  const env = options.env || process.env;
  const http = options.http || axios;
  if (!isConfigured(env)) {
    const error = new Error('Google Calendar is not connected.');
    error.statusCode = 400;
    throw error;
  }
  const token = await accessToken(env, http);
  const items = [];
  let pageToken = '';
  do {
    const response = await http.get(eventsUrl(env.GOOGLE_CALENDAR_ID), {
      headers: { Authorization: `Bearer ${token}` },
      params: {
        singleEvents: true,
        orderBy: 'startTime',
        timeMin,
        timeMax,
        maxResults: 250,
        ...(pageToken ? { pageToken } : {}),
      },
    });
    items.push(...(response.data.items || []));
    pageToken = response.data.nextPageToken || '';
  } while (pageToken);
  return items;
}

module.exports = {
  isConfigured,
  syncSchedule,
  listEvents,
};
