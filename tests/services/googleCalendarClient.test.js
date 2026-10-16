const googleCalendar = require('../../services/googleCalendarClient');

describe('googleCalendarClient', () => {
  const env = {
    GOOGLE_CLIENT_ID: 'client',
    GOOGLE_CLIENT_SECRET: 'secret',
    GOOGLE_REFRESH_TOKEN: 'refresh',
    GOOGLE_CALENDAR_ID: 'primary',
  };

  function httpDouble() {
    return {
      post: jest.fn(async (url) => {
        if (String(url).includes('oauth2')) return { data: { access_token: 'tok' } };
        return { data: { id: 'created-1' } };
      }),
      patch: jest.fn(async () => ({ data: { id: 'evt-1' } })),
      delete: jest.fn(async () => ({ data: {} })),
      get: jest.fn(async () => ({
        data: {
          items: [
            {
              id: 'evt-9',
              summary: 'DIA Review (JWC)',
              colorId: '9',
              start: { date: '2026-11-02' },
              end: { date: '2026-11-05' },
            },
          ],
        },
      })),
    };
  }

  it('reports missing credentials', () => {
    expect(googleCalendar.isConfigured({})).toBe(false);
    expect(googleCalendar.isConfigured(env)).toBe(true);
  });

  it('patches, inserts, and deletes so the returned ids match the ranges', async () => {
    const http = httpDouble();
    const ids = await googleCalendar.syncSchedule({
      summary: 'DCS_AL Audit (SJH)',
      color: 'basil',
      dates: ['2026-10-19', '2026-10-20', '2026-10-22'],
      googleEventIds: ['evt-1'],
    }, { env, http });

    expect(ids).toEqual(['evt-1', 'created-1']);
    expect(http.patch).toHaveBeenCalledWith(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events/evt-1',
      expect.objectContaining({ start: { date: '2026-10-19' }, end: { date: '2026-10-21' } }),
      expect.objectContaining({ headers: { Authorization: 'Bearer tok' } }),
    );
    expect(http.post).toHaveBeenCalledWith(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      expect.objectContaining({ start: { date: '2026-10-22' } }),
      expect.objectContaining({ headers: { Authorization: 'Bearer tok' } }),
    );
  });

  it('lists events for a month window', async () => {
    const http = httpDouble();
    const events = await googleCalendar.listEvents('2026-11-01T00:00:00Z', '2026-12-01T00:00:00Z', { env, http });
    expect(events).toHaveLength(1);
    expect(events[0].id).toBe('evt-9');
    expect(http.get).toHaveBeenCalledWith(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      expect.objectContaining({
        params: expect.objectContaining({ singleEvents: true, timeMin: '2026-11-01T00:00:00Z' }),
      }),
    );
  });
});
