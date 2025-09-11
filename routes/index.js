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

/* GET home page with pagination */
router.get('/', isAuthenticated, async function(req, res, next) {
  try { 
    // Pagination 설정
    const page = parseInt(req.query.page) || 1; // 기본 페이지 1
    const limit = parseInt(req.query.limit) || 1000; // 페이지당 항목 수 1000
    const skip = (page - 1) * limit;

    // 필터 쿼리 설정
    const filter = req.query.filter || ''; // 필터 입력값
    const filterQuery = filter
      ? { 
          $and: [
            { hoursWorked: { $ne: 0 } }, // 시간 값이 0이 아닌 경우
            {
              $or: [
                { employeeCode: { $regex: filter, $options: 'i' } },
                { clientCode: { $regex: filter, $options: 'i' } },
                { projectCode: { $regex: filter, $options: 'i' } },
                { activityCode: { $regex: filter, $options: 'i' } },
              ]
            }
          ]
        }
      : { hoursWorked: { $ne: 0 } }; // 필터가 없는 경우 기본 조건

    // 데이터 및 페이지네이션 처리
    const timesheets = await Timesheet.find(filterQuery)
      .sort({ timesheetDate: -1, employeeCode: 1 })
      .skip(skip)
      .limit(limit);

    const total = await Timesheet.countDocuments(filterQuery);
    const totalPages = Math.ceil(total / limit);

    const employee = clients.employee;
    const company = clients.clients;
    const project = projects.projects;
    const activity = projects.activities;

    // 데이터 및 페이지네이션 정보 렌더링
    res.render('index', {
      markdown: false,
      employee,
      company,
      project,
      activity,
      timesheets,
      moment,
      total,
      page,
      limit,
      totalPages,
      hasPrevPage: page > 1,
      hasNextPage: page < totalPages,
      filter // 필터 값 전달
    });
  } catch (error) {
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
     
     // 쿼리 유지
     const page = parseInt(req.query.page) || 1;
     const limit = parseInt(req.query.limit) || 1000;
     res.redirect(`/index?page=${page}&limit=${limit}`);
  } catch (error) {
     console.error('Error saving data:', error.message);
     const errorMessage = error.message;
     req.flash('error', errorMessage);

     // 쿼리 유지
     const page = parseInt(req.query.page) || 1;
     const limit = parseInt(req.query.limit) || 1000;
     res.redirect(`/index?page=${page}&limit=${limit}`);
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
      return res.status(404).send('Timesheet not found');
    }

    const employee = clients.employee;
    const company = clients.clients;
    const project = projects.projects;
    const activity = projects.activities;

    res.render('edit', {
      employee,
      company,
      project,
      activity,
      timesheet,
      changelog,
      moment,
      markdown
    });
  } catch (error) {
    next(error);
  }
});

// Define a route to handle the POST request to update a timesheet entry
router.post('/edit/:id', isAuthenticated, changelog.updateDocumentAndLogChanges, async (req, res) => {
  try {
    const timesheetData = req.body;
    const timesheetId = req.params.id;
    await Timesheet.findByIdAndUpdate(timesheetId, timesheetData, { new: true });
    console.log('Timesheet data updated in MongoDB.');
    req.flash('success', 'Timesheet updated successfully');

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 42;
    res.redirect(`/index?page=${page}&limit=${limit}`);
  } catch (error) {
    console.error('Error updating data:', error);
    const message = error.message;
    res.render('error', { error, message });
    next(error);
  }
});

// routes/index.js
router.post('/', isAuthenticated, async (req, res) => {
  try {
    const timesheet = new Timesheet(req.body);
    const saved = await timesheet.save();

    if (req.accepts('json')) {
      return res.json({ ok: true, entry: saved });
    }
    req.flash('success', 'Timesheet data saved');
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 1000;
    return res.redirect(`/index?page=${page}&limit=${limit}`);
  } catch (error) {
    if (req.accepts('json')) {
      return res.status(400).json({ ok:false, error: error.message });
    }
    req.flash('error', error.message);
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 1000;
    return res.redirect(`/index?page=${page}&limit=${limit}`);
  }
});

module.exports = router;
