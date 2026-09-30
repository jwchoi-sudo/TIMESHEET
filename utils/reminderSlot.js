const moment = require('moment-timezone');

const TZ = 'America/Chicago';

const WINDOWS = [
  ['1630', 16 * 60 + 30, 16 * 60 + 40],
  ['1640', 16 * 60 + 40, 16 * 60 + 50],
  ['1650', 16 * 60 + 50, 17 * 60],
  ['1700', 17 * 60, 17 * 60 + 10],
];

function reminderSlot(instant) {
  const zoned = moment(instant).tz(TZ);
  const minutes = zoned.hours() * 60 + zoned.minutes();
  const found = WINDOWS.find(([, start, end]) => minutes >= start && minutes < end);
  if (!found) return null;
  return { date: zoned.format('YYYY-MM-DD'), slot: found[0] };
}

function isChicagoWeekday(dateStr) {
  const day = moment.tz(dateStr, 'YYYY-MM-DD', TZ).day();
  return day >= 1 && day <= 5;
}

module.exports = {
  TZ,
  reminderSlot,
  isChicagoWeekday,
};
