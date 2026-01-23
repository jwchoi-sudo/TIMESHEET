/**
 * 기존 정적 데이터를 MongoDB로 마이그레이션하는 스크립트
 * 
 * 사용법:
 * node scripts/migrateData.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Employee = require('../model/employee');
const Client = require('../model/client');
const clientsData = require('../data/client');
const logger = require('../config/logger');

const MONGODB_URI = process.env.MONGODB_URI;

/**
 * 직원 데이터 마이그레이션
 * "-" 구분자 아래의 직원들은 status: 'inactive'로 설정
 */
async function migrateEmployees() {
  try {
    logger.info('Starting employee migration...');
    
    const employees = clientsData.employee;
    let activeCount = 0;
    let inactiveCount = 0;
    let skippedCount = 0;
    
    // "-" 구분자 찾기
    const separatorIndex = employees.findIndex(emp => emp.employeecode === '-' && emp.employeename === '-');
    const isSeparatorFound = separatorIndex !== -1;
    
    for (let i = 0; i < employees.length; i++) {
      const emp = employees[i];
      
      // "-" 구분자 자체는 건너뛰기
      if (emp.employeecode === '-' && emp.employeename === '-') {
        skippedCount++;
        continue;
      }
      
      // 기본값(CODE/NAME)도 건너뛰기
      if (emp.employeecode === 'CODE' || emp.employeename === 'NAME') {
        skippedCount++;
        continue;
      }
      
      // "-" 구분자 이후의 직원들은 inactive로 설정
      const isInactive = isSeparatorFound && i > separatorIndex;
      const status = isInactive ? 'inactive' : 'active';
      
      if (isInactive) {
        inactiveCount++;
      } else {
        activeCount++;
      }
      
      // 기존 직원이 있는지 확인
      const existing = await Employee.findOne({ employeeCode: emp.employeecode });
      
      if (existing) {
        // 이미 존재하면 업데이트 (이름 변경 가능)
        existing.employeeName = emp.employeename;
        existing.status = status;
        if (isInactive && !existing.deactivatedAt) {
          existing.deactivatedAt = new Date();
        }
        await existing.save();
        logger.info(`Updated employee: ${emp.employeecode} - ${emp.employeename} (${status})`);
      } else {
        // 새로 생성
        const employeeData = {
          employeeCode: emp.employeecode,
          employeeName: emp.employeename,
          status: status,
        };
        
        if (isInactive) {
          employeeData.deactivatedAt = new Date();
        }
        
        await Employee.create(employeeData);
        logger.info(`Created employee: ${emp.employeecode} - ${emp.employeename} (${status})`);
      }
    }
    
    logger.info(`Employee migration completed: ${activeCount} active, ${inactiveCount} inactive, ${skippedCount} skipped`);
  } catch (error) {
    logger.error('Error migrating employees:', error);
    throw error;
  }
}

/**
 * 고객 데이터 마이그레이션
 */
async function migrateClients() {
  try {
    logger.info('Starting client migration...');
    
    const clients = clientsData.clients;
    let activeCount = 0;
    let skippedCount = 0;
    
    for (const cli of clients) {
      // 기본값(ALIAS/NAME)은 건너뛰기
      if (cli.clientalias === 'ALIAS' || cli.clientname === 'NAME') {
        skippedCount++;
        continue;
      }
      
      activeCount++;
      
      // 기존 고객이 있는지 확인
      const existing = await Client.findOne({ clientAlias: cli.clientalias });
      
      if (existing) {
        // 이미 존재하면 업데이트 (이름 변경 가능)
        existing.clientName = cli.clientname;
        existing.status = 'active';
        await existing.save();
        logger.info(`Updated client: ${cli.clientalias} - ${cli.clientname}`);
      } else {
        // 새로 생성
        await Client.create({
          clientAlias: cli.clientalias,
          clientName: cli.clientname,
          status: 'active',
        });
        logger.info(`Created client: ${cli.clientalias} - ${cli.clientname}`);
      }
    }
    
    logger.info(`Client migration completed: ${activeCount} active, ${skippedCount} skipped`);
  } catch (error) {
    logger.error('Error migrating clients:', error);
    throw error;
  }
}

/**
 * 메인 마이그레이션 함수
 */
async function migrate() {
  try {
    // MongoDB 연결
    logger.info('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    logger.info('Connected to MongoDB');
    
    // 데이터 마이그레이션
    await migrateEmployees();
    await migrateClients();
    
    logger.info('Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    logger.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
  }
}

// 스크립트 실행
if (require.main === module) {
  migrate();
}

module.exports = { migrate, migrateEmployees, migrateClients };
