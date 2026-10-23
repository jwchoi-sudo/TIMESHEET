const express = require('express');
const router = express.Router();
router.use(express.json());

// Modules
const flash = require('express-flash');
router.use(flash());

// Controllers
const timesheetController = require('../controllers/timesheetController');
const changelog = require('../controllers/changelog');
const { isAuthenticated } = require('../controllers/middlewares');

// Validation & Rate Limiting
const { validateTimesheetCreate, validateTimesheetUpdate } = require('../middleware/validators/timesheetValidator');
const { timesheetLimiter } = require('../middleware/rateLimiter');
const { enforceTimesheetPolicy } = require('../middleware/timesheetPolicy');

/* GET home page with pagination */
router.get('/', isAuthenticated, timesheetController.getTimesheets.bind(timesheetController));

/* GET edit page */
router.get('/edit/:id', isAuthenticated, timesheetController.getEditPage.bind(timesheetController));

/* POST update timesheet */
router.post(
  '/edit/:id',
  isAuthenticated,
  timesheetLimiter,
  validateTimesheetUpdate,
  enforceTimesheetPolicy,
  changelog.updateDocumentAndLogChanges,
  timesheetController.updateTimesheet.bind(timesheetController)
);

/* POST create timesheet */
router.post(
  '/',
  isAuthenticated,
  timesheetLimiter,
  validateTimesheetCreate,
  timesheetController.createTimesheet.bind(timesheetController)
);

module.exports = router;
