const express = require('express');
const flash = require('express-flash');
const calendarController = require('../controllers/calendarController');
const { isAuthenticated } = require('../controllers/middlewares');

const router = express.Router();

router.use(flash());
router.use(isAuthenticated);
router.get('/', calendarController.index);
router.get('/new', calendarController.newForm);
router.post('/works', calendarController.addWork);
router.post('/import', calendarController.importEvents);
router.post('/apply', calendarController.apply);
router.get('/:id/edit', calendarController.editForm);
router.post('/:id/delete', calendarController.remove);
router.post('/:id', calendarController.update);
router.post('/', calendarController.create);

module.exports = router;
