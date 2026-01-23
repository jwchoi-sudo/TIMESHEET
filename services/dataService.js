const Employee = require('../model/employee');
const Client = require('../model/client');
const projects = require('../data/project'); // 프로젝트/액티비티는 아직 정적 파일 사용

/**
 * 데이터 서비스 레이어
 * MongoDB에서 직원/고객 데이터를 조회하고, 기존 정적 파일 형식과 호환되는 형태로 반환
 */
class DataService {
  /**
   * 모든 데이터 조회 (기존 형식과 호환)
   * @returns {Promise<Object>} - employee, clients, projects, activities
   */
  async getAllData() {
    try {
      // 활성 직원만 조회 (기존 timesheet 입력 시 사용)
      const employees = await Employee.find({ status: 'active' }).sort({ employeeCode: 1 });
      const clients = await Client.find({ status: 'active' }).sort({ clientAlias: 1 });
      
      // 기존 형식으로 변환 (호환성 유지)
      return {
        employee: employees.map(emp => ({
          employeecode: emp.employeeCode,
          employeename: emp.employeeName,
        })),
        clients: clients.map(cli => ({
          clientalias: cli.clientAlias,
          clientname: cli.clientName,
        })),
        projects: projects.projects,
        activities: projects.activities,
      };
    } catch (error) {
      // MongoDB 연결 실패 시 정적 파일로 폴백
      const staticClients = require('../data/client');
      return {
        employee: staticClients.employee,
        clients: staticClients.clients,
        projects: projects.projects,
        activities: projects.activities,
      };
    }
  }

  /**
   * 직원 목록 조회 (활성만)
   * @returns {Promise<Array>} - 직원 목록 (기존 형식)
   */
  async getEmployees() {
    try {
      const employees = await Employee.find({ status: 'active' }).sort({ employeeCode: 1 });
      return employees.map(emp => ({
        employeecode: emp.employeeCode,
        employeename: emp.employeeName,
      }));
    } catch (error) {
      // 폴백
      const staticClients = require('../data/client');
      return staticClients.employee;
    }
  }

  /**
   * 고객 목록 조회 (활성만)
   * @returns {Promise<Array>} - 고객 목록 (기존 형식)
   */
  async getClients() {
    try {
      const clients = await Client.find({ status: 'active' }).sort({ clientAlias: 1 });
      return clients.map(cli => ({
        clientalias: cli.clientAlias,
        clientname: cli.clientName,
      }));
    } catch (error) {
      // 폴백
      const staticClients = require('../data/client');
      return staticClients.clients;
    }
  }

  /**
   * 프로젝트 목록 조회
   * @returns {Array} - 프로젝트 목록
   */
  getProjects() {
    return projects.projects;
  }

  /**
   * 액티비티 목록 조회
   * @returns {Array} - 액티비티 목록
   */
  getActivities() {
    return projects.activities;
  }
}

module.exports = new DataService();
