const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { isAuthenticated } = require('../controllers/middlewares');
const { apiLimiter } = require('../middleware/rateLimiter');

// Flash messages
const flash = require('express-flash');
router.use(flash());

// 모든 관리자 라우트는 인증 필요
router.use(isAuthenticated);
router.use(apiLimiter);

// ==================== Monitoring 라우트 ====================
router.get('/monitoring', adminController.getMonitoringPage.bind(adminController));

// ==================== Export 라우트 ====================
router.get('/export/timesheets', adminController.exportTimesheetsCSV.bind(adminController));

// ==================== Employee 라우트 ====================
router.get('/employees', adminController.getEmployeesPage.bind(adminController));
router.get('/employees/:id', adminController.getEmployee.bind(adminController));
router.post('/employees', adminController.createEmployee.bind(adminController));
router.put('/employees/:id', adminController.updateEmployee.bind(adminController));
router.post('/employees/:id/deactivate', adminController.deactivateEmployee.bind(adminController));
router.post('/employees/:id/activate', adminController.activateEmployee.bind(adminController));
router.delete('/employees/:id', adminController.deleteEmployee.bind(adminController));

// ==================== Client 라우트 ====================
router.get('/clients', adminController.getClientsPage.bind(adminController));
router.get('/clients/:id', adminController.getClient.bind(adminController));
router.post('/clients', adminController.createClient.bind(adminController));
router.put('/clients/:id', adminController.updateClient.bind(adminController));
router.post('/clients/:id/deactivate', adminController.deactivateClient.bind(adminController));
router.post('/clients/:id/activate', adminController.activateClient.bind(adminController));
router.delete('/clients/:id', adminController.deleteClient.bind(adminController));

module.exports = router;
