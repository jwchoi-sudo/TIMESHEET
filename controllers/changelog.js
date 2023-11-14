// changelog.js
const Timesheet = require('../model/timesheet');
const ChangeLog = require('../model/changeLog');

async function updateDocumentAndLogChanges(req, res, next) {
  const documentId = req.params.id
  const updatedData = req.body

   try {
    // Fetch the current document
    const existingDoc = await Timesheet.findById(documentId);

    if (!existingDoc) {
      throw new Error('Document not found');
    }

    // Calculate changes
    const changes = {};
    for (const key in updatedData) {
      if (key === 'timesheetDate') {
        if (existingDoc[key].toISOString().split('T')[0] !== updatedData[key]) {
          changes[key] = {
            oldValue: existingDoc[key],
            newValue: updatedData[key],
          };
        }
      } else if (key === 'entryDate') {
        //pass      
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

    // Update the document
    const updatedDoc = await Timesheet.findOneAndUpdate(
      { _id: documentId }, // Remove the spread operation here
      updatedData,
      { new: true }
    );

    // Log changes
    await ChangeLog.create({
      documentId: documentId,
      changes: changes,
    });
    res.redirect(`/index/edit/${documentId}`);
    
  } catch (error) {
    console.error('Error updating document and logging changes:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

module.exports = {
  updateDocumentAndLogChanges,
  // Add other controller functions as needed
};
