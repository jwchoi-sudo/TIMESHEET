#!/usr/bin/env node
/**
 * Create indexes for Analysis feature
 * Run this script once to ensure all required indexes exist
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Timesheet = require('../model/timesheet');
const ClientNote = require('../model/clientNote');

const MongodbURI = process.env.MONGODB_URI;

async function createIndexes() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MongodbURI);
    console.log('Connected successfully');

    // Create indexes on Timesheet collection
    console.log('\nCreating Timesheet indexes...');
    await Timesheet.collection.createIndex({ clientCode: 1, timesheetDate: -1 });
    console.log('✓ Created index: { clientCode: 1, timesheetDate: -1 }');

    // Create indexes on ClientNote collection
    console.log('\nCreating ClientNote indexes...');
    await ClientNote.createIndexes();
    console.log('✓ Created ClientNote model indexes');

    // List all indexes
    console.log('\n--- Timesheet Indexes ---');
    const timesheetIndexes = await Timesheet.collection.indexes();
    timesheetIndexes.forEach(idx => {
      console.log(`- ${JSON.stringify(idx.key)} (${idx.name})`);
    });

    console.log('\n--- ClientNote Indexes ---');
    const noteIndexes = await ClientNote.collection.indexes();
    noteIndexes.forEach(idx => {
      console.log(`- ${JSON.stringify(idx.key)} (${idx.name})`);
    });

    console.log('\n✓ All indexes created successfully!');
  } catch (error) {
    console.error('Error creating indexes:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('\nMongoDB connection closed');
  }
}

createIndexes();
