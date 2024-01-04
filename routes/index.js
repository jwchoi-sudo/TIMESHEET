const express = require('express');
const router = express.Router();
router.use(express.json());

// Modules
const moment = require('moment-timezone');
const flash = require('express-flash');

router.use(flash());

// MongoDB Implementation
const mongoose = require('mongoose');

const clients = require('../data/client')
const projects = require('../data/project');

const Timesheet = require('../model/timesheet');
const ChangeLog = require('../model/changeLog'); 

// Controllers
const changelog = require('../controllers/changelog'); // Adjust the path as needed
const {isAuthenticated} = require('../controllers/middlewares'); // Adjust the path as needed

/* GET home page. */
router.get('/', isAuthenticated, async function(req, res, next) {
  try { 
    // Fetch timesheets from the database and sort by timesheetDate and employeeCode
    const timesheets = await Timesheet.find({ hoursWorked: { $ne: 0 } }).sort({ timesheetDate: 1, employeeCode: 1 });

    // Fetch other data (employee, company, project, activity) from the 'clients' and 'projects' objects
    const employee = clients.employee;
    const company = clients.clients;
    const project = projects.projects;
    const activity = projects.activities;

    // Render the 'index' view, passing sorted data to the view
    res.render('index', { markdown: false, employee, company, project, activity, timesheets, moment });

  } catch (error) {
    // Handle any errors here and pass them to the next middleware
    next(error);
  }
});

// Define a route to handle the POST request to save timesheet data
router.post('/', isAuthenticated, async (req, res, next) => {
  try {
     const timesheetData = req.body;
     const timesheet = new Timesheet(timesheetData);
     await timesheet.save();
     console.log('Timesheet data saved to DB.');
     const successMessage = 'Timesheet data saved to DB';
     req.flash('success', successMessage);
     res.redirect('/index');
  } catch (error) {
     console.error('Error saving data:', error.message);
     const errorMessage = error.message;
     req.flash('error', errorMessage);
     res.redirect('/index');
  }
});

// Define a route to handle the GET request to edit a timesheet entry
router.get('/edit/:id', isAuthenticated, async function(req, res, next) {
  try {
    const markdown = false;
    const timesheetId = req.params.id;
    const timesheet = await Timesheet.findById(timesheetId);
    const changelog = await ChangeLog.find({"documentId": timesheetId});

    if (!timesheet) {
      // If the timesheet with the given ID is not found, handle appropriately (e.g., show an error page).
      return res.status(404).send('Timesheet not found');
    }

    const employee = clients.employee; // Ensure these variables are properly defined
    const company = clients.clients; // If you using "include" in .ejs file, don't use client https://github.com/mde/ejs/issues/525#issuecomment-1195690388
    const project = projects.projects;
    const activity = projects.activities;

    res.render('edit', {employee, company, project, activity, timesheet, changelog, moment, markdown});
  } catch (error) {
    // Handle any errors here
    next(error);
  }
});

// Define a route to handle the POST request to update a timesheet entry
router.post('/edit/:id', isAuthenticated, changelog.updateDocumentAndLogChanges, async (req, res) => {
  try {
    const timesheetData = req.body;
    const timesheetId = req.params.id;
    const updatedTimesheet = await Timesheet.findByIdAndUpdate(timesheetId, timesheetData, { new: true });
    console.log('Timesheet data updated in MongoDB.');
  } catch (error) {
    console.error('Error updating data:', error);
    const message = error.message;
    res.render('error', { error, message });
    next(error);
  }
});

module.exports = router;
