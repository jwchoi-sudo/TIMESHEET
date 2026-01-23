const Employee = require('../model/employee');
const Client = require('../model/client');
const logger = require('../config/logger');

/**
 * 관리자 서비스 레이어
 * 직원 및 고객 관리 비즈니스 로직
 */
class AdminService {
  // ==================== Employee 관련 메서드 ====================
  
  /**
   * 직원 목록 조회 (재직자/퇴사자 구분)
   * @param {Object} options - 검색 및 필터 옵션
   * @returns {Promise<Object>} - 재직자 및 퇴사자 목록
   */
  async getEmployees(options = {}) {
    try {
      const { search = '', status = null } = options;
      
      // 검색 조건 구성
      const searchCondition = search
        ? {
            $or: [
              { employeeCode: { $regex: search, $options: 'i' } },
              { employeeName: { $regex: search, $options: 'i' } },
            ],
          }
        : {};
      
      // 상태 필터
      const statusCondition = status ? { status } : {};
      
      // 전체 조건
      const query = { ...searchCondition, ...statusCondition };
      
      // 재직자 조회
      const activeEmployees = await Employee.find({
        ...query,
        status: 'active',
      }).sort({ employeeCode: 1 });
      
      // 퇴사자 조회
      const inactiveEmployees = await Employee.find({
        ...query,
        status: 'inactive',
      }).sort({ deactivatedAt: -1, employeeCode: 1 });
      
      return {
        active: activeEmployees,
        inactive: inactiveEmployees,
        total: activeEmployees.length + inactiveEmployees.length,
      };
    } catch (error) {
      logger.error('Error getting employees:', error);
      throw error;
    }
  }
  
  /**
   * 직원 상세 조회
   * @param {String} id - 직원 ID
   * @returns {Promise<Object>} - 직원 정보
   */
  async getEmployeeById(id) {
    try {
      const employee = await Employee.findById(id);
      if (!employee) {
        throw new Error('Employee not found');
      }
      return employee;
    } catch (error) {
      logger.error('Error getting employee by ID:', error);
      throw error;
    }
  }
  
  /**
   * 새 직원 추가
   * @param {Object} data - 직원 데이터
   * @returns {Promise<Object>} - 생성된 직원 정보
   */
  async createEmployee(data) {
    try {
      const { employeeCode, employeeName } = data;
      
      // 중복 검증
      const existing = await Employee.findOne({ employeeCode: employeeCode.toUpperCase() });
      if (existing) {
        throw new Error(`Employee with code ${employeeCode} already exists`);
      }
      
      const employee = await Employee.create({
        employeeCode: employeeCode.toUpperCase(),
        employeeName,
        status: 'active',
      });
      
      logger.info('Employee created', { id: employee._id, employeeCode: employee.employeeCode });
      return employee;
    } catch (error) {
      logger.error('Error creating employee:', error);
      throw error;
    }
  }
  
  /**
   * 직원 정보 수정
   * @param {String} id - 직원 ID
   * @param {Object} data - 수정할 데이터
   * @returns {Promise<Object>} - 수정된 직원 정보
   */
  async updateEmployee(id, data) {
    try {
      const { employeeCode, employeeName } = data;
      
      const employee = await Employee.findById(id);
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      // 직원 코드 변경 시 중복 검증
      if (employeeCode && employeeCode.toUpperCase() !== employee.employeeCode) {
        const existing = await Employee.findOne({ employeeCode: employeeCode.toUpperCase() });
        if (existing) {
          throw new Error(`Employee with code ${employeeCode} already exists`);
        }
        employee.employeeCode = employeeCode.toUpperCase();
      }
      
      if (employeeName) {
        employee.employeeName = employeeName;
      }
      
      await employee.save();
      logger.info('Employee updated', { id: employee._id });
      return employee;
    } catch (error) {
      logger.error('Error updating employee:', error);
      throw error;
    }
  }
  
  /**
   * 퇴사 처리
   * @param {String} id - 직원 ID
   * @returns {Promise<Object>} - 수정된 직원 정보
   */
  async deactivateEmployee(id) {
    try {
      const employee = await Employee.findById(id);
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      employee.status = 'inactive';
      employee.deactivatedAt = new Date();
      await employee.save();
      
      logger.info('Employee deactivated', { id: employee._id, employeeCode: employee.employeeCode });
      return employee;
    } catch (error) {
      logger.error('Error deactivating employee:', error);
      throw error;
    }
  }
  
  /**
   * 복직 처리
   * @param {String} id - 직원 ID
   * @returns {Promise<Object>} - 수정된 직원 정보
   */
  async activateEmployee(id) {
    try {
      const employee = await Employee.findById(id);
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      employee.status = 'active';
      employee.deactivatedAt = null;
      await employee.save();
      
      logger.info('Employee activated', { id: employee._id, employeeCode: employee.employeeCode });
      return employee;
    } catch (error) {
      logger.error('Error activating employee:', error);
      throw error;
    }
  }
  
  /**
   * 직원 삭제 (주의: timesheet 데이터와의 연관성 고려 필요)
   * @param {String} id - 직원 ID
   * @returns {Promise<void>}
   */
  async deleteEmployee(id) {
    try {
      const employee = await Employee.findById(id);
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      await Employee.findByIdAndDelete(id);
      logger.info('Employee deleted', { id, employeeCode: employee.employeeCode });
    } catch (error) {
      logger.error('Error deleting employee:', error);
      throw error;
    }
  }
  
  // ==================== Client 관련 메서드 ====================
  
  /**
   * 고객 목록 조회
   * @param {Object} options - 검색 및 필터 옵션
   * @returns {Promise<Object>} - 활성 및 비활성 고객 목록
   */
  async getClients(options = {}) {
    try {
      const { search = '', status = null } = options;
      
      // 검색 조건 구성
      const searchCondition = search
        ? {
            $or: [
              { clientAlias: { $regex: search, $options: 'i' } },
              { clientName: { $regex: search, $options: 'i' } },
            ],
          }
        : {};
      
      // 상태 필터
      const statusCondition = status ? { status } : {};
      
      // 전체 조건
      const query = { ...searchCondition, ...statusCondition };
      
      // 활성 고객 조회
      const activeClients = await Client.find({
        ...query,
        status: 'active',
      }).sort({ clientAlias: 1 });
      
      // 비활성 고객 조회
      const inactiveClients = await Client.find({
        ...query,
        status: 'inactive',
      }).sort({ clientAlias: 1 });
      
      return {
        active: activeClients,
        inactive: inactiveClients,
        total: activeClients.length + inactiveClients.length,
      };
    } catch (error) {
      logger.error('Error getting clients:', error);
      throw error;
    }
  }
  
  /**
   * 고객 상세 조회
   * @param {String} id - 고객 ID
   * @returns {Promise<Object>} - 고객 정보
   */
  async getClientById(id) {
    try {
      const client = await Client.findById(id);
      if (!client) {
        throw new Error('Client not found');
      }
      return client;
    } catch (error) {
      logger.error('Error getting client by ID:', error);
      throw error;
    }
  }
  
  /**
   * 새 고객 추가
   * @param {Object} data - 고객 데이터
   * @returns {Promise<Object>} - 생성된 고객 정보
   */
  async createClient(data) {
    try {
      const { clientAlias, clientName } = data;
      
      // 중복 검증
      const existing = await Client.findOne({ clientAlias: clientAlias.toUpperCase() });
      if (existing) {
        throw new Error(`Client with alias ${clientAlias} already exists`);
      }
      
      const client = await Client.create({
        clientAlias: clientAlias.toUpperCase(),
        clientName,
        status: 'active',
      });
      
      logger.info('Client created', { id: client._id, clientAlias: client.clientAlias });
      return client;
    } catch (error) {
      logger.error('Error creating client:', error);
      throw error;
    }
  }
  
  /**
   * 고객 정보 수정
   * @param {String} id - 고객 ID
   * @param {Object} data - 수정할 데이터
   * @returns {Promise<Object>} - 수정된 고객 정보
   */
  async updateClient(id, data) {
    try {
      const { clientAlias, clientName } = data;
      
      const client = await Client.findById(id);
      if (!client) {
        throw new Error('Client not found');
      }
      
      // 고객 코드 변경 시 중복 검증
      if (clientAlias && clientAlias.toUpperCase() !== client.clientAlias) {
        const existing = await Client.findOne({ clientAlias: clientAlias.toUpperCase() });
        if (existing) {
          throw new Error(`Client with alias ${clientAlias} already exists`);
        }
        client.clientAlias = clientAlias.toUpperCase();
      }
      
      if (clientName) {
        client.clientName = clientName;
      }
      
      await client.save();
      logger.info('Client updated', { id: client._id });
      return client;
    } catch (error) {
      logger.error('Error updating client:', error);
      throw error;
    }
  }
  
  /**
   * 고객 비활성화
   * @param {String} id - 고객 ID
   * @returns {Promise<Object>} - 수정된 고객 정보
   */
  async deactivateClient(id) {
    try {
      const client = await Client.findById(id);
      if (!client) {
        throw new Error('Client not found');
      }
      
      client.status = 'inactive';
      await client.save();
      
      logger.info('Client deactivated', { id: client._id, clientAlias: client.clientAlias });
      return client;
    } catch (error) {
      logger.error('Error deactivating client:', error);
      throw error;
    }
  }
  
  /**
   * 고객 활성화
   * @param {String} id - 고객 ID
   * @returns {Promise<Object>} - 수정된 고객 정보
   */
  async activateClient(id) {
    try {
      const client = await Client.findById(id);
      if (!client) {
        throw new Error('Client not found');
      }
      
      client.status = 'active';
      await client.save();
      
      logger.info('Client activated', { id: client._id, clientAlias: client.clientAlias });
      return client;
    } catch (error) {
      logger.error('Error activating client:', error);
      throw error;
    }
  }
  
  /**
   * 고객 삭제 (주의: timesheet 데이터와의 연관성 고려 필요)
   * @param {String} id - 고객 ID
   * @returns {Promise<void>}
   */
  async deleteClient(id) {
    try {
      const client = await Client.findById(id);
      if (!client) {
        throw new Error('Client not found');
      }
      
      await Client.findByIdAndDelete(id);
      logger.info('Client deleted', { id, clientAlias: client.clientAlias });
    } catch (error) {
      logger.error('Error deleting client:', error);
      throw error;
    }
  }
}

module.exports = new AdminService();
