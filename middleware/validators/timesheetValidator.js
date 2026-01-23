const { body, validationResult } = require('express-validator');

// Timesheet 입력 검증 규칙
const validateTimesheet = [
  body('employeeCode')
    .trim()
    .notEmpty().withMessage('Employee code is required')
    .isLength({ min: 1, max: 50 }).withMessage('Employee code must be between 1 and 50 characters'),
  
  body('clientCode')
    .trim()
    .notEmpty().withMessage('Client code is required')
    .isLength({ min: 1, max: 50 }).withMessage('Client code must be between 1 and 50 characters'),
  
  body('timesheetDate')
    .optional()
    .isISO8601().withMessage('Invalid date format')
    .toDate(),
  
  body('hoursWorked')
    .isFloat({ min: 0.01, max: 24 }).withMessage('Hours worked must be between 0.01 and 24'),
  
  body('projectCode')
    .optional()
    .trim()
    .isLength({ max: 50 }).withMessage('Project code must be less than 50 characters'),
  
  body('activityCode')
    .optional()
    .trim()
    .isLength({ max: 50 }).withMessage('Activity code must be less than 50 characters'),
  
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 }).withMessage('Notes must be less than 1000 characters'),
  
  // 검증 결과 처리 미들웨어
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      if (req.accepts('json')) {
        return res.status(400).json({ 
          ok: false, 
          errors: errors.array() 
        });
      }
      req.flash('error', errors.array().map(e => e.msg).join(', '));
      return res.redirect('back');
    }
    next();
  }
];

module.exports = { validateTimesheet };
