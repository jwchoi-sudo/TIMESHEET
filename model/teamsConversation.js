const mongoose = require('mongoose');

const teamsConversationSchema = new mongoose.Schema({
  employeeCode: { type: String, required: true, unique: true },
  aadUserId: { type: String, default: null },
  conversationId: { type: String, required: true },
  serviceUrl: { type: String, required: true },
}, { timestamps: true });

module.exports = mongoose.models.TeamsConversation
  || mongoose.model('TeamsConversation', teamsConversationSchema);
