const mongoose = require('mongoose');

/**
 * ClientNote Model Schema
 * Manages client-specific notes for the Analysis tab
 */
const clientNoteSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true,
    unique: true,
    index: true,
  },
  clientAlias: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    index: true,
  },
  note: {
    type: String,
    default: '',
    maxlength: 5000,
  },
  lastEditedBy: {
    type: String,
    default: 'user',
  },
}, {
  timestamps: true, // createdAt, updatedAt auto-generated
});

// Compound index for efficient queries
clientNoteSchema.index({ clientAlias: 1, updatedAt: -1 });

const ClientNote = mongoose.model('ClientNote', clientNoteSchema);

module.exports = ClientNote;
