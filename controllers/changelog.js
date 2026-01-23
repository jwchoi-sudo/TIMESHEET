// changelog.js
const Timesheet = require('../model/timesheet');
const ChangeLog = require('../model/changeLog');
const logger = require('../config/logger');

/**
 * 문서 변경사항을 로깅하는 미들웨어
 * 문서 업데이트 전에 호출되어 변경사항을 기록
 */
async function updateDocumentAndLogChanges(req, res, next) {
  const documentId = req.params.id;
  const updatedData = req.body;

  try {
    // Fetch the current document
    const existingDoc = await Timesheet.findById(documentId);

    if (!existingDoc) {
      return next(new Error('Document not found'));
    }

    // Calculate changes
    const changes = {};
    for (const key in updatedData) {
      if (key === 'timesheetDate') {
        if (existingDoc[key] && existingDoc[key].toISOString().split('T')[0] !== updatedData[key]) {
          changes[key] = {
            oldValue: existingDoc[key],
            newValue: updatedData[key],
          };
        }
      } else if (key === 'entryDate') {
        // pass - entryDate는 변경하지 않음
      } else if (key === 'editDate') {
        if (existingDoc[key] !== updatedData[key]) {
          if (existingDoc[key]) {
            changes[key] = {
              oldValue: existingDoc[key].toISOString().split('T')[0],
              newValue: updatedData[key],
            };
          } else {
            changes[key] = {
              oldValue: '-',
              newValue: updatedData[key],
            };
          }
        }
      } else {
        if (existingDoc[key] !== updatedData[key]) {
          changes[key] = {
            oldValue: existingDoc[key],
            newValue: updatedData[key],
          };
        }
      }
    }

    // 변경사항이 있는 경우에만 로깅
    if (Object.keys(changes).length > 0) {
      await ChangeLog.create({
        documentId: documentId,
        changes: changes,
      });
      logger.info('Change log created', { documentId, changes: Object.keys(changes) });
    }

    // 다음 미들웨어로 진행 (리다이렉트는 컨트롤러에서 처리)
    next();
  } catch (error) {
    logger.error('Error logging changes', { documentId, error: error.message });
    next(error);
  }
}

module.exports = {
  updateDocumentAndLogChanges,
  // Add other controller functions as needed
};
