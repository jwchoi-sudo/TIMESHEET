require('dotenv').config();

const mongoose = require('mongoose');
const logger = require('../config/logger');
const { runReminder } = require('../services/timesheetReminderService');
const { createTeamsBotFromEnv } = require('../services/teamsBotService');

async function main({
  argv = process.argv,
  env = process.env,
  connect = (uri) => mongoose.connect(uri),
  disconnect = () => mongoose.connection.close(),
  run = runReminder,
  createBot = (botEnv) => {
    const axios = require('axios');
    return createTeamsBotFromEnv(botEnv, axios);
  },
  logger: log = logger,
} = {}) {
  if (!env.MONGODB_URI) {
    log.error('MONGODB_URI is required');
    return 1;
  }
  try {
    await connect(env.MONGODB_URI);
  } catch (error) {
    log.error('MongoDB connection failed', { message: error.message });
    return 1;
  }
  const dryRun = argv.includes('--dry-run');
  try {
    const bot = dryRun ? null : createBot(env);
    const result = await run({
      now: new Date(),
      dryRun,
      env,
      bot,
      logger: log,
    });
    return result.exitCode;
  } finally {
    await disconnect();
  }
}

if (require.main === module) {
  main().then((code) => {
    process.exit(code);
  }).catch((error) => {
    logger.error('Timesheet reminder crashed', { message: error.message });
    process.exit(1);
  });
}

module.exports = { main };
