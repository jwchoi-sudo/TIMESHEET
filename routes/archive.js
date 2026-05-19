const express = require('express');
const router = express.Router();
const archiveController = require('../controllers/archiveController');
const { isAuthenticated } = require('../controllers/middlewares');
const { apiLimiter } = require('../middleware/rateLimiter');
const dataService = require('../services/dataService');
const projectData = require('../data/project');

router.use(isAuthenticated);

router.get('/', async (req, res, next) => {
  try {
    const clients = (await dataService.getClients()).filter(
      (client) => client.clientalias !== 'ALIAS',
    );
    const projects = projectData.projects.filter((project) => project.projectcode !== '000');

    res.render('archive/index', {
      markdown: false,
      clients,
      projects,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/api/records', apiLimiter, archiveController.createRecord.bind(archiveController));
router.post('/api/verify', apiLimiter, archiveController.verifyRecord.bind(archiveController));
router.get('/api/records', apiLimiter, archiveController.getRecords.bind(archiveController));

module.exports = router;
