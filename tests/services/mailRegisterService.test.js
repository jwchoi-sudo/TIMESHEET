const fs = require('fs');
const path = require('path');
const mailRegisterService = require('../../services/mailRegisterService');

const fixturePath = path.join(__dirname, '../fixtures/mail-register-sample.csv');
const fixtureCsv = fs.readFileSync(fixturePath, 'utf8');

describe('mailRegisterService', () => {
  describe('parseCsvText', () => {
    it('parses rows and skips non-id rows', () => {
      const rows = mailRegisterService.parseCsvText(fixtureCsv);
      expect(rows).toHaveLength(4);
      expect(rows.map((r) => r.id)).toEqual([
        '25-I-001',
        '25-I-002',
        '26-I-003',
        '26-I-004',
      ]);
    });
  });

  describe('summarizeRows', () => {
    it('counts pending as 진행상황 !== 완료', () => {
      const rows = mailRegisterService.parseCsvText(fixtureCsv);
      const summary = mailRegisterService.summarizeRows(rows);
      expect(summary.totalPending).toBe(3);
      expect(summary.incomingPending).toBe(3);
      expect(summary.outgoingPending).toBe(0);
      expect(summary.byHandler).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ handler: 'CYK', total: 2, inProgress: 1, unset: 1 }),
          expect.objectContaining({ handler: 'SMJ', total: 1, inProgress: 0, unset: 1 }),
        ]),
      );
    });

    it('sorts items by date descending', () => {
      const rows = mailRegisterService.parseCsvText(fixtureCsv);
      const summary = mailRegisterService.summarizeRows(rows);
      expect(summary.items[0].id).toBe('26-I-004');
    });
  });

  describe('fetchAndSummarize', () => {
    beforeEach(() => {
      global.fetch = jest.fn();
    });

    it('returns error when fetch fails', async () => {
      global.fetch.mockResolvedValue({ ok: false, status: 500 });
      const result = await mailRegisterService.fetchAndSummarize();
      expect(result.error).toBeTruthy();
      expect(result.totalPending).toBe(0);
    });

    it('returns summary on success', async () => {
      global.fetch.mockResolvedValue({ ok: true, text: async () => fixtureCsv });
      const result = await mailRegisterService.fetchAndSummarize();
      expect(result.error).toBeNull();
      expect(result.totalPending).toBe(3);
      expect(result.fetchedAt).toBeInstanceOf(Date);
    });
  });
});
