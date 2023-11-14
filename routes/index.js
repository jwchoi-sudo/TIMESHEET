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
    const timesheets = await Timesheet.find(); // Wait for the find operation to complete
    
    const employee = clients.employee; // Ensure these variables are properly defined
    const client = clients.clients;
    const project = projects.projects;
    const activity = projects.activities;

    res.render('index', { employee, client, project, activity, timesheets, moment});
  } catch (error) {
    // Handle any errors here
    next(error);
  }
});

// Define a route to handle the POST request to save timesheet data
router.post('/', async (req, res, next) => {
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
router.get('/edit/:id', async function(req, res, next) {
  try {
    const timesheetId = req.params.id;
    const timesheet = await Timesheet.findById(timesheetId);
    const changelog = await ChangeLog.find({"documentId": timesheetId});

    if (!timesheet) {
      // If the timesheet with the given ID is not found, handle appropriately (e.g., show an error page).
      return res.status(404).send('Timesheet not found');
    }

    const employee = clients.employee; // Ensure these variables are properly defined
    const client = clients.clients;
    const project = projects.projects;
    const activity = projects.activities;

    res.render('edit', {employee, client, project, activity, timesheet, changelog, moment});
  } catch (error) {
    // Handle any errors here
    next(error);
  }
});

// Define a route to handle the POST request to update a timesheet entry
router.post('/edit/:id', changelog.updateDocumentAndLogChanges, async (req, res) => {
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
