const Timesheet = require('../model/timesheet');
const { assertTimesheetPolicy } = require('../services/timesheetPolicy');

async function enforceTimesheetPolicy(req, res, next) {
  try {
    const existing = await Timesheet.findById(req.params.id);
    if (!existing) return next();
    assertTimesheetPolicy({ existing, data: req.body });
    return next();
  } catch (error) {
    if (error.statusCode !== 400) return next(error);
    if (req.accepts(['html', 'json']) === 'json') {
      return res.status(400).json({
        ok: false,
        errors: [{
          type: 'field',
          msg: error.message,
          path: error.field || 'timesheetDate',
          location: 'body',
        }],
      });
    }
    req.flash('error', error.message);
    return res.redirect('back');
  }
}

module.exports = { enforceTimesheetPolicy };
