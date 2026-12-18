import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { Pool, RowDataPacket } from 'mysql2/promise';
import { MYSQL_POOL } from '../../database/mysql/mysql-pool.module';
import { NotificationsService } from '../../modules/notifications/notifications.service';
import { AttendanceSummaryService, MonthlyRecordItem, EmployeeDaySummary } from '../../attendance/services/attendance-summary.service';
import {
  AssessCompetencyDto,
  EmployeeSalaryDto,
  GrossNetCalculateDto,
  PayrollExtraDto,
  PayrollSettingsDto,
  SalaryGradeDto,
  DepartmentPieceworkRateDto,
  SkillGradeDto,
  WorkerAssignmentDto,
  BatchWorkerAssignmentDto,
  MonthlyKpiDto,
  BatchMonthlyKpiDto,
} from '../dto/payroll.dto';
import { COMPETENCY_SEED_DATA } from '../data/competency-seed.data';
import {
  CreateCompetencyDto,
  ImportPositionCsvDto,
  SaveAssessmentDto,
  SavePositionStandardsDto,
} from '../dto/competency.dto';
import {
  calculateTax as mathCalculateTax,
  calculateInsurance as mathCalculateInsurance,
  calculateGrossNetUniversal,
  PayrollSettingsMath,
} from '../utils/payroll-math.util';

export type PayrollSettings = PayrollSettingsMath;

export const DEFAULT_PAYROLL_SETTINGS: PayrollSettings = {
  congChuan: 26,
  gioCong: 8,
  heSoOT: 1.5,
  luongCoSo: 2340000,
  ltVung: 5310000,
  bhxhNLD: 8,
  bhytNLD: 1.5,
  bhtnNLD: 1,
  bhxhDN: 17.5,
  bhytDN: 3,
  bhtnDN: 1,
  kpcdDN: 2,
  gtBanThan: 15500000,
  gtNPT: 6200000,
  bacThue: [
    { den: 10000000, ts: 5 },
    { den: 30000000, ts: 10 },
    { den: 60000000, ts: 20 },
    { den: 100000000, ts: 30 },
    { den: 0, ts: 35 },
  ],
};

@Injectable()
export class PayrollService implements OnModuleInit {
  private readonly logger = new Logger(PayrollService.name);

  // In-memory cache cho Settings để tối ưu hiệu năng và giảm tải DB
  private cachedSettings: PayrollSettings | null = null;
  private cachedSettingsTime = 0;
  private readonly SETTINGS_CACHE_TTL_MS = 60 * 1000; // 1 phút

  constructor(
    @Inject(MYSQL_POOL) private readonly pool: Pool,
    private readonly attendanceSummaryService: AttendanceSummaryService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async onModuleInit() {
    await this.initDatabaseTables();
  }

  /**
   * Tự động khởi tạo bảng ngạch lương và các trường đánh giá năng lực P2
   */
  private async initDatabaseTables() {
    try {
      // 1. Tạo bảng ngạch bậc lương theo vị trí (P1)
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS att_salary_grades (
          id INT AUTO_INCREMENT PRIMARY KEY,
          code VARCHAR(50) NOT NULL UNIQUE,
          name VARCHAR(150) NOT NULL,
          salaryP1 DECIMAL(15,2) NOT NULL DEFAULT 0,
          description TEXT,
          competencyStandards TEXT,
          createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS att_payslip_access (
          monthPeriod VARCHAR(7) NOT NULL PRIMARY KEY,
          isOpen TINYINT(1) NOT NULL DEFAULT 0,
          allowedRoles TEXT NOT NULL,
          allowedDepartments TEXT NULL,
          noticeMessage VARCHAR(255) NULL,
          updatedBy VARCHAR(50) NULL,
          updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // 2. Bổ sung các cột P2 vào bảng hồ sơ lương nhân sự nếu chưa có
      const alterCols = [
        `ALTER TABLE att_payroll_salaries ADD COLUMN gradeCode VARCHAR(50) NULL`,
        `ALTER TABLE att_payroll_salaries ADD COLUMN competencyRate DECIMAL(5,2) DEFAULT 100.00`,
        `ALTER TABLE att_payroll_salaries ADD COLUMN competencyNote TEXT NULL`,
        `ALTER TABLE att_payroll_salaries ADD COLUMN luongP2 DECIMAL(15,2) DEFAULT 0.00`,
        `ALTER TABLE att_department_piecework_rates ADD COLUMN supportSkillMultiplier DECIMAL(5,2) NOT NULL DEFAULT 1.00`,
      ];
      for (const q of alterCols) {
        try {
          await this.pool.query(q);
        } catch {
          // Bỏ qua nếu cột đã tồn tại
        }
      }

      // 4. Tạo bảng Từ điển Năng lực ASK
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS att_competency_dictionary (
          id INT AUTO_INCREMENT PRIMARY KEY,
          code VARCHAR(30) NOT NULL UNIQUE,
          groupCode VARCHAR(10) NOT NULL,
          name VARCHAR(255) NOT NULL,
          definition TEXT,
          levelsJson LONGTEXT,
          status TINYINT NOT NULL DEFAULT 1,
          createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // 5. Tạo bảng Khung Tiêu chuẩn Vị trí
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS att_position_competencies (
          id INT AUTO_INCREMENT PRIMARY KEY,
          positionCode VARCHAR(100) NOT NULL,
          positionName VARCHAR(150) NOT NULL,
          competencyCode VARCHAR(30) NOT NULL,
          weight INT NOT NULL DEFAULT 1,
          targetLevel INT NOT NULL DEFAULT 3,
          sortOrder INT NOT NULL DEFAULT 0,
          createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY uq_pos_comp (positionCode, competencyCode)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // 6. Tạo bảng Đợt đánh giá BM01_P2
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS att_competency_assessments (
          id INT AUTO_INCREMENT PRIMARY KEY,
          formCode VARCHAR(50) NOT NULL DEFAULT 'BM01_P2',
          issueVersion VARCHAR(20) NOT NULL DEFAULT 'Lần 02',
          issueDate VARCHAR(30) DEFAULT '15/04/2025',
          period VARCHAR(30) NOT NULL DEFAULT '2025',
          employeeCode VARCHAR(30) NOT NULL,
          employeeName VARCHAR(150) NOT NULL,
          departmentName VARCHAR(100) NULL,
          positionName VARCHAR(150) NULL,
          blockName VARCHAR(100) NULL,
          gradeCode VARCHAR(50) NULL,
          totalTargetScore INT NOT NULL DEFAULT 0,
          totalActualScore INT NOT NULL DEFAULT 0,
          p2Rate DECIMAL(7,4) NOT NULL DEFAULT 1.0000,
          status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
          deptHeadNote TEXT NULL,
          deptHeadSignedAt DATETIME NULL,
          managerNote TEXT NULL,
          managerSignedAt DATETIME NULL,
          hrNote TEXT NULL,
          hrSignedAt DATETIME NULL,
          createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // 7. Tạo bảng Chi tiết chấm điểm BM01_P2
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS att_competency_assessment_details (
          id INT AUTO_INCREMENT PRIMARY KEY,
          assessmentId INT NOT NULL,
          competencyCode VARCHAR(30) NOT NULL,
          weight INT NOT NULL DEFAULT 1,
          targetLevel INT NOT NULL DEFAULT 3,
          previousLevel INT NOT NULL DEFAULT 0,
          actualLevel DECIMAL(4,2) NOT NULL DEFAULT 1.00,
          targetScore DECIMAL(6,2) NOT NULL DEFAULT 0.00,
          actualScore DECIMAL(6,2) NOT NULL DEFAULT 0.00,
          achievedBehaviorsJson LONGTEXT NULL,
          notes TEXT NULL,
          sortOrder INT NOT NULL DEFAULT 0,
          INDEX idx_assessment_id (assessmentId)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // Migration nâng cấp kiểu dữ liệu cho chấm điểm vi mô (bước nhảy 0.2)
      try {
        await this.pool.query(`
          ALTER TABLE att_competency_assessment_details
            MODIFY COLUMN actualLevel DECIMAL(4,2) NOT NULL DEFAULT 1.00,
            MODIFY COLUMN targetScore DECIMAL(6,2) NOT NULL DEFAULT 0.00,
            MODIFY COLUMN actualScore DECIMAL(6,2) NOT NULL DEFAULT 0.00;
        `);
      } catch {}
      try {
        await this.pool.query(`
          ALTER TABLE att_competency_assessment_details
            ADD COLUMN achievedBehaviorsJson LONGTEXT NULL;
        `);
      } catch {}
      try {
        await this.pool.query(`
          ALTER TABLE att_competency_assessments
            MODIFY COLUMN totalActualScore DECIMAL(7,2) NOT NULL DEFAULT 0.00;
        `);
      } catch {}

      // Khởi tạo 33 tiêu chuẩn gốc ASK và khung BM01_P2
      await this.initCompetencySeedData();
    } catch (err: any) {
      this.logger.error(`Error initializing database tables: ${err.message}`);
    }
  }

  /**
   * Khởi tạo 33 tiêu chuẩn năng lực ASK và dữ liệu mẫu BM01_P2
   */
  private async initCompetencySeedData() {
    try {
      // 1. Seed Từ điển Năng lực ASK nếu chưa có
      const [compRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT COUNT(*) as cnt FROM att_competency_dictionary`,
      );
      if (Number(compRows[0]?.cnt || 0) === 0) {
        for (const item of COMPETENCY_SEED_DATA) {
          await this.pool.query(
            `INSERT INTO att_competency_dictionary (code, groupCode, name, definition, levelsJson, status)
             VALUES (?, ?, ?, ?, ?, 1)`,
            [
              item.code,
              item.groupCode,
              item.name,
              item.definition,
              JSON.stringify(item.levels),
            ],
          );
        }
        this.logger.log(`Đã nạp thành công 33 tiêu chuẩn năng lực gốc vào Từ điển ASK`);
      }
    } catch (err: any) {
      this.logger.error(`Error initializing competency seed data: ${err.message}`);
    }
  }

  // 1. Cài đặt chính sách lương & thuế (có bộ nhớ đệm Cache TTL)
  async getSettings(forceRefresh = false): Promise<PayrollSettings> {
    const now = Date.now();
    if (!forceRefresh && this.cachedSettings && now - this.cachedSettingsTime < this.SETTINGS_CACHE_TTL_MS) {
      return this.cachedSettings;
    }

    try {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT settingValue FROM att_payroll_settings WHERE settingKey = 'default' LIMIT 1`,
      );
      if (rows.length > 0) {
        const val = rows[0].settingValue;
        const parsed = typeof val === 'string' ? JSON.parse(val) : val;
        this.cachedSettings = parsed;
        this.cachedSettingsTime = now;
        return parsed;
      }
    } catch (err: any) {
      this.logger.error(`Error loading payroll settings: ${err.message}`);
    }

    this.cachedSettings = DEFAULT_PAYROLL_SETTINGS;
    this.cachedSettingsTime = now;
    return DEFAULT_PAYROLL_SETTINGS;
  }

  async updateSettings(dto: PayrollSettingsDto): Promise<PayrollSettings> {
    const current = await this.getSettings();
    const merged: PayrollSettings = {
      ...current,
      ...dto,
      bacThue: dto.bacThue || current.bacThue,
    };
    await this.pool.query(
      `
      INSERT INTO att_payroll_settings (settingKey, settingValue)
      VALUES ('default', ?)
      ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue)
    `,
      [JSON.stringify(merged)],
    );
    // Cập nhật bộ nhớ đệm ngay lập tức
    this.cachedSettings = merged;
    this.cachedSettingsTime = Date.now();
    return merged;
  }

  private resolveIsWorker(sal: any, departmentName?: string, positionName?: string): boolean {
    if (sal?.isWorker !== undefined && sal?.isWorker !== null) {
      return Number(sal.isWorker) === 1 || sal.isWorker === true;
    }
    const role = String(positionName || sal?.positionName || '').trim().toUpperCase();
    const dept = String(departmentName || sal?.departmentName || '').trim().toUpperCase();

    if (
      role === 'QĐ' ||
      role === 'TT' ||
      role === 'TP' ||
      role === 'PT' ||
      role === 'TGĐ' ||
      role === 'GĐ' ||
      role.includes('QUẢN ĐỐC') ||
      role.includes('TỔ TRƯỞNG') ||
      role.includes('TRƯỞNG PHÒNG') ||
      role.includes('PHÓ') ||
      role.includes('GIÁM ĐỐC') ||
      role.includes('THƯ KÝ')
    ) {
      return false;
    }

    if (
      role === 'CN' ||
      role.includes('CÔNG NHÂN') ||
      dept.startsWith('PX') ||
      dept.includes('XƯỞNG')
    ) {
      return true;
    }

    return false;
  }

  // 2. Quản lý mức lương cơ bản, phụ cấp & Ngạch P1/P2 nhân viên
  async listEmployeeSalaries() {
    const [rows] = await this.pool.query<RowDataPacket[]>(`
      SELECT
        nv.employee_code as employeeCode,
        nv.full_name as employeeName,
        pb.name as departmentName,
        nv.job_title as positionName,
        COALESCE(s.luongCB, nv.contract_salary, nv.base_salary, 0) as luongCB,
        COALESCE(s.luongBH, s.luongP2, s.luongCB, nv.contract_salary, 0) as luongBH,
        COALESCE(s.pcChiuThue, 0) as pcChiuThue,
        COALESCE(s.pcKhongThue, 0) as pcKhongThue,
        COALESCE(s.soNPT, 0) as soNPT,
        s.mst,
        COALESCE(s.cccd, nv.national_id) as cccd,
        s.stk,
        s.nganHang,
        s.gradeCode,
        g.name as gradeName,
        COALESCE(g.salaryP1, 0) as salaryP1,
        COALESCE(s.competencyRate, 0) as competencyRate,
        s.competencyNote,
        COALESCE(s.luongP2, s.luongBH, 0) as luongP2
      FROM employees nv
      LEFT JOIN departments pb ON nv.department_code = pb.department_code
      LEFT JOIN att_payroll_salaries s ON nv.employee_code = s.employeeCode
      LEFT JOIN att_salary_grades g ON s.gradeCode = g.code
      WHERE COALESCE(nv.is_inactive, 0) = 0 AND COALESCE(nv.is_enabled, 'True') <> 'False'
      ORDER BY pb.name, nv.full_name
    `);
    return rows;
  }

  // Quản lý Danh mục Ngạch lương theo Vị trí (P1)
  async listSalaryGrades() {
    const [rows] = await this.pool.query<RowDataPacket[]>(`
      SELECT 
        g.id, g.code, g.name, g.salaryP1, g.description, g.competencyStandards,
        COUNT(s.employeeCode) as employeeCount
      FROM att_salary_grades g
      LEFT JOIN att_payroll_salaries s ON g.code = s.gradeCode
      GROUP BY g.id, g.code, g.name, g.salaryP1, g.description, g.competencyStandards
      ORDER BY g.salaryP1 DESC
    `);
    return rows;
  }

  async saveSalaryGrade(dto: SalaryGradeDto) {
    await this.pool.query(
      `
      INSERT INTO att_salary_grades (code, name, salaryP1, description, competencyStandards)
      VALUES (?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        salaryP1 = VALUES(salaryP1),
        description = VALUES(description),
        competencyStandards = VALUES(competencyStandards)
    `,
      [
        dto.code.trim().toUpperCase(),
        dto.name.trim(),
        Number(dto.salaryP1) || 0,
        dto.description?.trim() || null,
        dto.competencyStandards?.trim() || null,
      ],
    );
    return { success: true, code: dto.code.trim().toUpperCase() };
  }

  async deleteSalaryGrade(code: string) {
    const [assigned] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) as count FROM att_payroll_salaries WHERE gradeCode = ?`,
      [code],
    );
    if (Number(assigned[0]?.count || 0) > 0) {
      throw new BadRequestException(
        `Không thể xóa ngạch lương "${code}" vì hiện có ${assigned[0].count} nhân sự trong bảng lương đang áp dụng ngạch này.`,
      );
    }
    const [assignedAssessments] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) as count FROM att_competency_assessments WHERE gradeCode = ?`,
      [code],
    );
    if (Number(assignedAssessments[0]?.count || 0) > 0) {
      throw new BadRequestException(
        `Không thể xóa ngạch lương "${code}" vì hiện có ${assignedAssessments[0].count} hồ sơ BM01_P2 đang áp dụng ngạch này.`,
      );
    }
    await this.pool.query(`DELETE FROM att_salary_grades WHERE code = ?`, [code]);
    return { success: true, message: `Đã xóa ngạch lương "${code}" thành công!` };
  }

  // Đánh giá Năng lực cá nhân & Tính lương đóng bảo hiểm P2 = Lương ngạch * % năng lực
  async assessEmployeeCompetency(dto: AssessCompetencyDto) {
    const [grades] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM att_salary_grades WHERE code = ? LIMIT 1`,
      [dto.gradeCode],
    );
    if (grades.length === 0) {
      throw new NotFoundException(`Không tìm thấy ngạch lương với mã ${dto.gradeCode}`);
    }

    const grade = grades[0];
    const salaryP1 = Number(grade.salaryP1 || 0);
    const rate = Number(dto.competencyRate || 100);
    // Công thức tính P2: Lương đóng BH = Lương ngạch * % năng lực
    const luongP2 = Math.round(salaryP1 * (rate / 100));

    await this.pool.query(
      `
      INSERT INTO att_payroll_salaries (employeeCode, gradeCode, competencyRate, competencyNote, luongP2, luongBH)
      VALUES (?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        gradeCode = VALUES(gradeCode),
        competencyRate = VALUES(competencyRate),
        competencyNote = VALUES(competencyNote),
        luongP2 = VALUES(luongP2),
        luongBH = IF(? = 1, VALUES(luongP2), luongBH)
    `,
      [
        dto.employeeCode,
        dto.gradeCode,
        rate,
        dto.competencyNote?.trim() || null,
        luongP2,
        dto.applyToInsurance !== false ? luongP2 : 0,
        dto.applyToInsurance !== false ? 1 : 0,
      ],
    );

    return {
      success: true,
      employeeCode: dto.employeeCode,
      gradeCode: dto.gradeCode,
      gradeName: grade.name,
      salaryP1,
      competencyRate: rate,
      luongP2,
      appliedToInsurance: dto.applyToInsurance !== false,
    };
  }

  async updateEmployeeSalary(dto: EmployeeSalaryDto) {
    await this.pool.query(
      `
      INSERT INTO att_payroll_salaries (employeeCode, luongCB, luongBH, pcChiuThue, pcKhongThue, soNPT, mst, cccd, stk, nganHang)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        luongCB = VALUES(luongCB),
        luongBH = VALUES(luongBH),
        pcChiuThue = VALUES(pcChiuThue),
        pcKhongThue = VALUES(pcKhongThue),
        soNPT = VALUES(soNPT),
        mst = VALUES(mst),
        cccd = VALUES(cccd),
        stk = VALUES(stk),
        nganHang = VALUES(nganHang)
    `,
      [
        dto.employeeCode,
        dto.luongCB ?? 0,
        dto.luongBH ?? dto.luongCB ?? 0,
        dto.pcChiuThue ?? 0,
        dto.pcKhongThue ?? 730000,
        dto.soNPT ?? 0,
        dto.mst || null,
        dto.cccd || null,
        dto.stk || null,
        dto.nganHang || null,
      ],
    );
    return { success: true, employeeCode: dto.employeeCode };
  }

  // 3. Nhập thưởng / tạm ứng / khấu trừ theo tháng
  async saveMonthlyExtra(dto: PayrollExtraDto) {
    await this.pool.query(
      `
      INSERT INTO att_payroll_extras (monthPeriod, employeeCode, thuong, tamUng, khauTru, ghiChu)
      VALUES (?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        thuong = VALUES(thuong),
        tamUng = VALUES(tamUng),
        khauTru = VALUES(khauTru),
        ghiChu = VALUES(ghiChu)
    `,
      [
        dto.monthPeriod,
        dto.employeeCode,
        dto.thuong ?? 0,
        dto.tamUng ?? 0,
        dto.khauTru ?? 0,
        dto.ghiChu || null,
      ],
    );
    return { success: true };
  }

  // 4. Các hàm lõi tính Thuế & Bảo hiểm (Tái sử dụng từ payroll-math.util)
  calculateTax(taxableIncome: number, brackets: Array<{ den: number; ts: number }>): number {
    return mathCalculateTax(taxableIncome, brackets);
  }

  calculateInsurance(baseSalary: number, settings: PayrollSettings, isEmployee = true) {
    return mathCalculateInsurance(baseSalary, settings, isEmployee);
  }

  // 5. Tính toán bảng lương toàn diện theo tháng
  async calculateMonthlyPayroll(
    targetMonth?: string,
    department?: string,
    cachedSettings?: PayrollSettings,
  ) {
    const month = targetMonth || this.attendanceSummaryService.getCurrentVnMonth();
    const settings = cachedSettings || (await this.getSettings());

    // Lấy bảng tổng hợp công tháng từ AttendanceSummaryService
    const monthlySummary = await this.attendanceSummaryService.getMonthlySummary(month);

    // Lấy thông tin lương nhân viên
    const [salaryRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM att_payroll_salaries`,
    );
    const salaryMap = new Map<string, any>();
    for (const s of salaryRows) {
      salaryMap.set(s.employeeCode, s);
    }

    // Lấy danh sách thưởng/tạm ứng trong tháng
    const [extraRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM att_payroll_extras WHERE monthPeriod = ?`,
      [month],
    );
    const extraMap = new Map<string, any>();
    for (const ex of extraRows) {
      extraMap.set(ex.employeeCode, ex);
    }

    // 1. Lấy danh sách ngạch bậc lương P1
    const [gradeRows] = await this.pool.query<RowDataPacket[]>(`SELECT * FROM att_salary_grades`);
    const gradeMap = new Map<string, any>();
    for (const g of gradeRows) {
      gradeMap.set(g.code, g);
    }

    // 2. Lấy đơn giá lương khoán mặc định & hệ số hỗ trợ theo bộ phận
    const [deptRateRows] = await this.pool.query<RowDataPacket[]>(`SELECT * FROM att_department_piecework_rates`);
    const deptRateMap = new Map<string, { baseHourlyRate: number; supportSkillMultiplier: number }>();
    for (const dr of deptRateRows) {
      deptRateMap.set(dr.departmentName, {
        baseHourlyRate: Number(dr.baseHourlyRate || 35000),
        supportSkillMultiplier: Number(dr.supportSkillMultiplier || 1.0),
      });
    }

    // 3. Lấy danh mục bậc tay nghề và hệ số
    const [skillRows] = await this.pool.query<RowDataPacket[]>(`SELECT * FROM att_skill_grades`);
    const skillMap = new Map<string, any>();
    for (const sk of skillRows) {
      skillMap.set(sk.code, sk);
    }

    // 4. Lấy KPI tháng của cá nhân và phòng ban
    const [kpiRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM att_payroll_monthly_kpi WHERE monthPeriod = ?`,
      [month],
    );
    const empKpiMap = new Map<string, number>();
    const deptKpiMap = new Map<string, number>();
    for (const kp of kpiRows) {
      if (kp.employeeCode && kp.personalKpiRate != null) {
        empKpiMap.set(kp.employeeCode, Number(kp.personalKpiRate));
      }
      if (kp.departmentName && kp.deptKpiRate != null) {
        deptKpiMap.set(kp.departmentName, Number(kp.deptKpiRate));
      }
    }

    const cc = settings.congChuan || 26;
    const gioCong = settings.gioCong || 8;
    const heSoOT = settings.heSoOT || 1.5;

    const primaryAttendanceRecords = monthlySummary.records.filter(
      (r: MonthlyRecordItem) => !r.isSupportRow,
    );

    let records = primaryAttendanceRecords.map((rec: MonthlyRecordItem, idx: number) => {
      const code = rec.employeeCode;
      const sal = salaryMap.get(code) || {};
      const ex = extraMap.get(code) || {};

      const isWorker = this.resolveIsWorker(sal, rec.departmentName, sal.positionName);
      const gradeCode = sal.gradeCode || '';
      const gradeObj = gradeMap.get(gradeCode);
      const salaryP1 = Number(gradeObj?.salaryP1 ?? sal.luongCB ?? 0);
      const gradeName = gradeObj?.name || (isWorker ? 'Công nhân sản xuất' : 'Nhân viên');

      // Tỷ lệ đánh giá năng lực %P2 (mặc định 0% khi chưa đánh giá)
      const p2Percent = sal.competencyRate != null ? Number(sal.competencyRate) : 0;
      const p2Rate = p2Percent / 100;

      // KPI cá nhân & KPI bộ phận (mặc định 1.0 = 100%)
      const kpiCN = empKpiMap.has(code) ? empKpiMap.get(code)! : 1.0;
      const kpiBP = deptKpiMap.has(rec.departmentName) ? deptKpiMap.get(rec.departmentName)! : 1.0;

      const luongCB = Number(sal.luongCB ?? salaryP1 ?? 0);
      // Lương đóng bảo hiểm (ưu tiên lấy luongP2 sau đánh giá năng lực)
      const luongBH = Number(sal.luongP2 ?? sal.luongBH ?? salaryP1 ?? 0);
      const pcChiuThue = Number(sal.pcChiuThue ?? 0);
      const pcKhongThue = Number(sal.pcKhongThue ?? 0);
      const soNPT = Number(sal.soNPT || 0);

      // Thống kê ngày công
      const congThucTe = Number(rec.totalDaysWorked || 0);
      const congNghiPhep = Number(rec.totalPaidLeaveDays ?? rec.totalLeaveDays ?? 0);
      const congHuongLuong = Math.min(cc, congThucTe + congNghiPhep);
      const gioOT = Number(rec.totalApprovedOtHours || 0);

      // Đếm số ngày nghỉ không lương / ngừng việc / vắng không đề nghị
      let congKhongLuong = 0;
      if (rec.days) {
        for (const d of Object.values(rec.days) as EmployeeDaySummary[]) {
          const c = String(d.code || '').trim();
          if (d.status === 'absent' || c === 'Ro' || c === 'N') {
            congKhongLuong++;
          }
        }
      }

      // 1. Lương Hành Chính (HC) = Tỷ lệ ngày công * Ngạch * %P2 * KPI CN * KPI BP
      // Theo yêu cầu: "lương hành chính có tính theo thực tế nghỉ phép nghỉ không lương bình thường"
      const congRatio = cc > 0 ? (congHuongLuong / cc) : 1;
      const luongHC = Math.round(congRatio * salaryP1 * p2Rate * kpiCN * kpiBP);

      // 2. Lương Khoán Sản Phẩm (SP), Tăng Ca (OT), Làm thêm CN (*1) & Ngày Lễ (*2):
      // - Tách theo từng ngày để hỗ trợ:
      //   + Đi hỗ trợ bộ phận khác: dùng Đơn giá & Mốc hệ số hỗ trợ của bộ phận được hỗ trợ.
      //   + Giờ HC Quản lý set: loại trừ hoàn toàn khỏi giờ tính Lương SP.
      //   + CN: số giờ CN * 1 * mặc định | Lễ: số giờ Lễ * 2 * mặc định
      let luongSP = 0;
      let tienOT = 0;
      let tienCN = 0;
      let tienLe = 0;
      let otMienThue = 0;
      let pieceworkRate = 0;
      let skillMultiplier = 1.0;
      let gioHCSet = 0;
      let gioSP = 0;
      let gioCN = Number(rec.totalSundayHours || 0);
      let gioLe = Number(rec.totalHolidayHours || 0);
      let supportDays = 0;

      const skillGradeCode = sal.skillGradeCode || 'BAC_1';
      const skillGradeName = skillMap.get(skillGradeCode)?.name || 'Bậc 1/7';
      const tongGio = Number(rec.totalWorkHours || Math.round(congThucTe * gioCong));

      if (isWorker) {
        const homeDeptInfo = deptRateMap.get(rec.departmentName) || {
          baseHourlyRate: 35000,
          supportSkillMultiplier: 1.0,
        };
        pieceworkRate = Number(sal.customPieceworkHourlyRate || homeDeptInfo.baseHourlyRate);
        skillMultiplier =
          sal.skillMultiplier != null
            ? Number(sal.skillMultiplier)
            : Number(skillMap.get(skillGradeCode)?.multiplier || 1.0);

        let luongSPRaw = 0;
        let tienOTRaw = 0;
        let tienCNRaw = 0;
        let tienLeRaw = 0;

        const dayList = rec.days ? (Object.values(rec.days) as EmployeeDaySummary[]) : [];
        if (dayList.length > 0) {
          gioCN = 0;
          gioLe = 0;
          for (const d of dayList) {
            const supportDept =
              d.supportDepartment && d.supportDepartment !== rec.departmentName
                ? d.supportDepartment
                : null;
            const supInfo = supportDept ? deptRateMap.get(supportDept) : null;

            const dayRate = supportDept
              ? Number(supInfo?.baseHourlyRate || 35000)
              : pieceworkRate;
            const dayMult = supportDept
              ? Number(supInfo?.supportSkillMultiplier || 1.0)
              : skillMultiplier;

            const dWork = Number(d.workHours || 0);
            const dAdmin = Number(d.adminHours || 0);
            const dPiece =
              d.pieceworkHours != null
                ? Number(d.pieceworkHours)
                : Math.max(0, dWork - dAdmin);
            const dOt = Number(d.otHours || 0);
            const dSun = Number(d.sundayHours || 0);
            const dHol = Number(d.holidayHours || 0);

            gioHCSet += dAdmin;
            gioSP += dPiece;
            gioCN += dSun;
            gioLe += dHol;
            if (supportDept && dWork > 0) supportDays += 1;

            luongSPRaw += dayRate * dayMult * dPiece;
            tienOTRaw += dOt * 0.5 * dayRate;
            tienCNRaw += dSun * 1.0 * dayRate;
            tienLeRaw += dHol * 2.0 * dayRate;
          }
          luongSP = Math.round(luongSPRaw);
          tienOT = Math.round(tienOTRaw);
          tienCN = Math.round(tienCNRaw);
          tienLe = Math.round(tienLeRaw);
        } else {
          gioSP = tongGio;
          luongSP = Math.round(pieceworkRate * skillMultiplier * tongGio);
          tienOT = Math.round(gioOT * 0.5 * pieceworkRate);
          tienCN = Math.round(gioCN * 1.0 * pieceworkRate);
          tienLe = Math.round(gioLe * 2.0 * pieceworkRate);
        }
        otMienThue = 0;
      } else {
        luongSP = 0;
        const luongNgay = salaryP1 / cc;
        const luongGio = luongNgay / gioCong;
        tienOT = Math.round(luongGio * gioOT * heSoOT);
        tienCN = Math.round(luongGio * gioCN * 2.0);
        tienLe = Math.round(luongGio * gioLe * 3.0);
        otMienThue = Math.round(
          luongGio * gioOT * Math.max(0, heSoOT - 1) +
            luongGio * gioCN * 1.0 +
            luongGio * gioLe * 2.0,
        );
      }

      // Tổng lương công việc = Lương HC + Lương Khoán SP
      const luongCong = luongHC + luongSP;

      // 3. Thưởng
      const thuong = Number(ex.thuong || 0);

      // 4. Gross (Tổng thu nhập)
      const gross = luongCong + pcChiuThue + pcKhongThue + tienOT + tienCN + tienLe + thuong;

      // 5. Bảo hiểm (Nếu nghỉ không lương >= 14 ngày hoặc luongBH <= 0 thì không đóng BH tháng đó)
      const noBH = congKhongLuong >= 14 || luongBH <= 0;
      const insNLD = noBH
        ? { bhxh: 0, bhyt: 0, bhtn: 0, total: 0 }
        : this.calculateInsurance(luongBH, settings, true);
      const insDN = noBH
        ? { bhxh: 0, bhyt: 0, bhtn: 0, kpcd: 0, total: 0 }
        : this.calculateInsurance(luongBH, settings, false);

      // 6. Thuế TNCN
      const tnChiuThue = Math.max(0, gross - pcKhongThue - otMienThue);
      const giamTruGiaCanh = settings.gtBanThan + soNPT * settings.gtNPT;
      const tnTinhThue = Math.max(0, tnChiuThue - insNLD.total - giamTruGiaCanh);
      const thueTNCN = this.calculateTax(tnTinhThue, settings.bacThue);

      // 7. Khấu trừ & Thực lĩnh
      const tamUng = Number(ex.tamUng || 0);
      const khauTru = Number(ex.khauTru || 0);
      const thucLinh = gross - insNLD.total - thueTNCN - tamUng - khauTru;
      const chiPhiDN = gross + insDN.total;

      return {
        stt: idx + 1,
        employeeCode: code,
        machineUserId: rec.machineUserId,
        employeeName: rec.employeeName,
        departmentName: rec.departmentName,
        positionName: sal.positionName || '',
        isWorker,
        gradeCode,
        gradeName,
        salaryP1,
        p2Percent,
        p2Rate,
        kpiCN,
        kpiBP,
        congRatio,
        luongHC,
        luongSP,
        skillGradeCode,
        skillGradeName,
        skillMultiplier,
        pieceworkRate,
        tongGio,
        gioHCSet: Math.round(gioHCSet * 100) / 100,
        gioSP: Math.round(gioSP * 100) / 100,
        supportDays,
        luongCB,
        luongBH,
        pcChiuThue,
        pcKhongThue,
        soNPT,
        congThucTe,
        congNghiPhep,
        congKhongLuong,
        congHuongLuong,
        gioOT,
        gioCN: Math.round(gioCN * 100) / 100,
        gioLe: Math.round(gioLe * 100) / 100,
        luongCong,
        tienOT,
        tienCN,
        tienLe,
        otMienThue,
        thuong,
        gross,
        noBH,
        bhxhNLD: insNLD.bhxh,
        bhytNLD: insNLD.bhyt,
        bhtnNLD: insNLD.bhtn,
        tongBhNLD: insNLD.total,
        bhxhDN: (insDN as any).bhxh || 0,
        bhytDN: (insDN as any).bhyt || 0,
        bhtnDN: (insDN as any).bhtn || 0,
        kpcdDN: (insDN as any).kpcd || 0,
        tongBhDN: insDN.total,
        tnChiuThue,
        giamTruGiaCanh,
        tnTinhThue,
        thueTNCN,
        tamUng,
        khauTru,
        thucLinh,
        chiPhiDN,
        mst: sal.mst || '',
        cccd: sal.cccd || '',
        stk: sal.stk || '',
        nganHang: sal.nganHang || '',
      };
    });

    if (department) {
      records = records.filter((r: any) => r.departmentName === department);
    }

    // Tổng hợp KPI toàn công ty
    const totals = {
      totalEmployees: records.length,
      totalWorkers: records.filter((r: any) => r.isWorker).length,
      totalOffice: records.filter((r: any) => !r.isWorker).length,
      totalGross: records.reduce((s: number, r: any) => s + r.gross, 0),
      totalLuongHC: records.reduce((s: number, r: any) => s + r.luongHC, 0),
      totalLuongSP: records.reduce((s: number, r: any) => s + r.luongSP, 0),
      totalTienOT: records.reduce((s: number, r: any) => s + r.tienOT, 0),
      totalThucLinh: records.reduce((s: number, r: any) => s + r.thucLinh, 0),
      totalBhNLD: records.reduce((s: number, r: any) => s + r.tongBhNLD, 0),
      totalBhDN: records.reduce((s: number, r: any) => s + r.tongBhDN, 0),
      totalThueTNCN: records.reduce((s: number, r: any) => s + r.thueTNCN, 0),
      totalChiPhiDN: records.reduce((s: number, r: any) => s + r.chiPhiDN, 0),
      totalTamUng: records.reduce((s: number, r: any) => s + r.tamUng, 0),
      totalKhauTru: records.reduce((s: number, r: any) => s + r.khauTru, 0),
      totalGioOT: records.reduce((s: number, r: any) => s + r.gioOT, 0),
      nopThueCount: records.filter((r: any) => r.thueTNCN > 0).length,
    };

    return {
      month,
      settings,
      departments: monthlySummary.departments,
      totals,
      records,
    };
  }

  // 6. Lấy phiếu lương chi tiết cho 1 nhân viên
  async getPayslipAccess(month: string) {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM att_payslip_access WHERE monthPeriod = ?`,
      [month],
    );
    if (rows.length === 0) {
      return {
        monthPeriod: month,
        isOpen: false,
        allowedRoles: ['employee', 'manager', 'hr', 'director'],
        allowedDepartments: [] as string[],
        noticeMessage:
          'Phiếu lương tháng này đang được khóa để kiểm tra. Vui lòng chờ Admin kích hoạt mở xem.',
        updatedBy: null,
        updatedAt: null,
      };
    }
    const r = rows[0];
    let allowedRoles = ['employee', 'manager', 'hr', 'director'];
    let allowedDepartments: string[] = [];
    try {
      allowedRoles = JSON.parse(r.allowedRoles || '[]');
    } catch {}
    try {
      allowedDepartments = r.allowedDepartments ? JSON.parse(r.allowedDepartments) : [];
    } catch {}
    return {
      monthPeriod: r.monthPeriod,
      isOpen: Boolean(Number(r.isOpen) === 1),
      allowedRoles,
      allowedDepartments,
      noticeMessage:
        r.noticeMessage ||
        'Phiếu lương tháng này đang được khóa để kiểm tra. Vui lòng chờ Admin kích hoạt mở xem.',
      updatedBy: r.updatedBy || null,
      updatedAt: r.updatedAt || null,
    };
  }

  async listPayslipAccess() {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM att_payslip_access ORDER BY monthPeriod DESC`,
    );
    return rows.map((r) => {
      let allowedRoles = ['employee', 'manager', 'hr', 'director'];
      let allowedDepartments: string[] = [];
      try {
        allowedRoles = JSON.parse(r.allowedRoles || '[]');
      } catch {}
      try {
        allowedDepartments = r.allowedDepartments ? JSON.parse(r.allowedDepartments) : [];
      } catch {}
      return {
        monthPeriod: r.monthPeriod,
        isOpen: Boolean(Number(r.isOpen) === 1),
        allowedRoles,
        allowedDepartments,
        noticeMessage: r.noticeMessage || '',
        updatedBy: r.updatedBy || null,
        updatedAt: r.updatedAt || null,
      };
    });
  }

  async savePayslipAccess(
    dto: {
      monthPeriod: string;
      isOpen: boolean;
      allowedRoles: string[];
      allowedDepartments?: string[];
      noticeMessage?: string;
    },
    updatedBy?: string,
  ) {
    const prev = await this.getPayslipAccess(dto.monthPeriod);
    await this.pool.query(
      `INSERT INTO att_payslip_access (monthPeriod, isOpen, allowedRoles, allowedDepartments, noticeMessage, updatedBy)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         isOpen = VALUES(isOpen),
         allowedRoles = VALUES(allowedRoles),
         allowedDepartments = VALUES(allowedDepartments),
         noticeMessage = VALUES(noticeMessage),
         updatedBy = VALUES(updatedBy)`,
      [
        dto.monthPeriod,
        dto.isOpen ? 1 : 0,
        JSON.stringify(dto.allowedRoles || []),
        dto.allowedDepartments && dto.allowedDepartments.length > 0
          ? JSON.stringify(dto.allowedDepartments)
          : null,
        dto.noticeMessage || null,
        updatedBy || null,
      ],
    );

    if (dto.isOpen && !prev.isOpen && this.notificationsService) {
      void (async () => {
        try {
          const depts = Array.isArray(dto.allowedDepartments)
            ? dto.allowedDepartments.filter(Boolean)
            : [];
          const [empRows] =
            depts.length > 0
              ? await this.pool.query<RowDataPacket[]>(
                  `SELECT nv.employee_code AS MaNhanVien FROM employees nv
                   LEFT JOIN departments pb ON pb.department_code = nv.department_code
                   WHERE COALESCE(nv.is_inactive, 0) = 0
                     AND pb.name IN (?)`,
                  [depts],
                )
              : await this.pool.query<RowDataPacket[]>(
                  `SELECT employee_code AS MaNhanVien FROM employees WHERE COALESCE(is_inactive, 0) = 0`,
                );
          const codes = empRows.map((r) => String(r.MaNhanVien || '').trim()).filter(Boolean);
          if (codes.length > 0) {
            await this.notificationsService!.notifyEmployees(codes, {
              title: `Phiếu lương tháng ${dto.monthPeriod} đã mở`,
              message:
                dto.noticeMessage?.trim() ||
                `Phiếu lương tháng ${dto.monthPeriod} đã được mở xem. Bấm để kiểm tra chi tiết.`,
              endpoint: '/phieu-luong-cua-toi',
              category: 'payslip',
            });
          }
        } catch {
          // ignore notification error
        }
      })();
    }

    return this.getPayslipAccess(dto.monthPeriod);
  }

  async checkUserCanViewPayslip(
    month: string,
    role?: string,
    departmentName?: string,
  ): Promise<{ allowed: boolean; reason?: string; config: any }> {
    const config = await this.getPayslipAccess(month);
    if (role === 'admin') {
      return { allowed: true, config };
    }
    if (!config.isOpen) {
      return {
        allowed: false,
        reason:
          config.noticeMessage ||
          `Phiếu lương tháng ${month} chưa được Admin kích hoạt mở xem.`,
        config,
      };
    }
    if (role && Array.isArray(config.allowedRoles) && !config.allowedRoles.includes(role)) {
      return {
        allowed: false,
        reason: `Phiếu lương tháng ${month} hiện chưa mở cho nhóm tài khoản của bạn.`,
        config,
      };
    }
    if (
      Array.isArray(config.allowedDepartments) &&
      config.allowedDepartments.length > 0 &&
      departmentName &&
      !config.allowedDepartments.includes(departmentName)
    ) {
      return {
        allowed: false,
        reason: `Phiếu lương tháng ${month} hiện chưa mở cho bộ phận "${departmentName}".`,
        config,
      };
    }
    return { allowed: true, config };
  }

  async getEmployeePayslip(
    employeeCode: string,
    targetMonth?: string,
    role?: string,
    userDept?: string,
  ) {
    const month = targetMonth || this.attendanceSummaryService.getCurrentVnMonth();
    const access = await this.checkUserCanViewPayslip(month, role, userDept);
    if (!access.allowed) {
      return {
        month,
        locked: true,
        lockReason: access.reason,
        record: null,
      };
    }

    const payroll = await this.calculateMonthlyPayroll(month);
    const item = payroll.records.find((r: any) => r.employeeCode === employeeCode);
    if (!item) {
      throw new NotFoundException(
        `Không tìm thấy dữ liệu bảng lương của nhân viên ${employeeCode} trong tháng ${month}`,
      );
    }
    return {
      month,
      locked: false,
      settings: payroll.settings,
      record: item,
    };
  }

  // 7. Công cụ chuyển đổi nhanh Gross <-> Net (Tái sử dụng từ payroll-math.util)
  calculateGrossNet(dto: GrossNetCalculateDto, settings: PayrollSettings) {
    return calculateGrossNetUniversal(dto, settings);
  }

  // 8. Báo cáo Quyết toán Thuế TNCN & Bảo hiểm cả năm
  // TỐI ƯU HÓA: Chạy song song 12 tháng bằng Promise.all thay vì tuần tự, giảm 80-90% thời gian xử lý
  async getAnnualTaxReport(targetYear?: string) {
    const year = targetYear || this.attendanceSummaryService.getCurrentVnDate().slice(0, 4);
    const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
    const settings = await this.getSettings();

    // Chạy đồng thời 12 tháng, tái sử dụng settings đã cache
    const payrollMonths = await Promise.all(
      months.map(async (m) => {
        try {
          return await this.calculateMonthlyPayroll(m, undefined, settings);
        } catch (err: any) {
          this.logger.warn(`Could not compute payroll for month ${m}: ${err.message}`);
          return null;
        }
      }),
    );

    const monthlySummaries: any[] = [];
    const employeeMap = new Map<string, any>();

    for (const p of payrollMonths) {
      if (!p || !p.records || p.records.length === 0) continue;
      const m = p.month;
      monthlySummaries.push({
        month: m,
        monthName: `Tháng ${m.slice(5)}/${year}`,
        employeeCount: p.records.length,
        totalGross: p.totals.totalGross,
        totalTnChiuThue: p.records.reduce((s: number, r: any) => s + r.tnChiuThue, 0),
        totalBhNLD: p.totals.totalBhNLD,
        totalBhDN: p.totals.totalBhDN,
        totalThueTNCN: p.totals.totalThueTNCN,
        totalThucLinh: p.totals.totalThucLinh,
      });

      // Tích lũy số liệu cho từng nhân viên
      for (const r of p.records) {
        const code = r.employeeCode;
        let emp = employeeMap.get(code);
        if (!emp) {
          emp = {
            employeeCode: code,
            employeeName: r.employeeName,
            departmentName: r.departmentName,
            mst: r.mst,
            soNPT: r.soNPT,
            monthsWorked: 0,
            totalGross: 0,
            totalTnChiuThue: 0,
            totalBhNLD: 0,
            totalGiamTru: 0,
            totalThueTNCN: 0,
            totalThucLinh: 0,
          };
          employeeMap.set(code, emp);
        }
        emp.monthsWorked++;
        emp.totalGross += r.gross;
        emp.totalTnChiuThue += r.tnChiuThue;
        emp.totalBhNLD += r.tongBhNLD;
        emp.totalGiamTru += r.giamTruGiaCanh;
        emp.totalThueTNCN += r.thueTNCN;
        emp.totalThucLinh += r.thucLinh;
      }
    }

    const employeeRecords = Array.from(employeeMap.values()).sort(
      (a, b) => b.totalThueTNCN - a.totalThueTNCN,
    );

    return {
      year,
      monthlySummaries,
      employeeRecords,
    };
  }

  // 9. Báo cáo Phân tích Nhân sự & Lương tháng (Analytics Dashboard)
  // TỐI ƯU HÓA: Duyệt đơn kỳ O(N) đồng thời tính phân bổ phòng ban, top thu nhập và top nghỉ
  async getPayrollAnalytics(targetMonth?: string) {
    const month = targetMonth || this.attendanceSummaryService.getCurrentVnMonth();
    const payroll = await this.calculateMonthlyPayroll(month);
    const records = payroll.records || [];

    const deptMap = new Map<
      string,
      {
        count: number;
        gross: number;
        thucLinh: number;
        bhNLD: number;
        bhDN: number;
        thue: number;
        chiPhiDN: number;
      }
    >();

    const topEarners: any[] = [];
    const topAbsentees: any[] = [];

    // Duyệt 1 vòng duy nhất qua tất cả bản ghi
    for (const r of records) {
      // 1. Phân bổ chi phí phòng ban
      const d = r.departmentName || 'Chưa phân bổ';
      let stat = deptMap.get(d);
      if (!stat) {
        stat = { count: 0, gross: 0, thucLinh: 0, bhNLD: 0, bhDN: 0, thue: 0, chiPhiDN: 0 };
        deptMap.set(d, stat);
      }
      stat.count++;
      stat.gross += r.gross;
      stat.thucLinh += r.thucLinh;
      stat.bhNLD += r.tongBhNLD;
      stat.bhDN += r.tongBhDN;
      stat.thue += r.thueTNCN;
      stat.chiPhiDN += r.chiPhiDN;

      // 2. Bounded insertion top 5 thu nhập Gross
      if (topEarners.length < 5 || r.gross > topEarners[topEarners.length - 1].gross) {
        topEarners.push({
          employeeCode: r.employeeCode,
          employeeName: r.employeeName,
          departmentName: r.departmentName,
          gross: r.gross,
          thucLinh: r.thucLinh,
        });
        topEarners.sort((a, b) => b.gross - a.gross);
        if (topEarners.length > 5) topEarners.pop();
      }

      // 3. Bounded insertion top 6 nghỉ nhiều nhất
      const leaveDays = r.congNghiPhep + r.congKhongLuong;
      if (leaveDays > 0) {
        if (topAbsentees.length < 6 || leaveDays > topAbsentees[topAbsentees.length - 1].leaveDays) {
          topAbsentees.push({
            employeeCode: r.employeeCode,
            employeeName: r.employeeName,
            departmentName: r.departmentName,
            leaveDays,
            congKhongLuong: r.congKhongLuong,
            congNghiPhep: r.congNghiPhep,
          });
          topAbsentees.sort((a, b) => b.leaveDays - a.leaveDays);
          if (topAbsentees.length > 6) topAbsentees.pop();
        }
      }
    }

    const departmentStats = Array.from(deptMap.entries())
      .map(([department, data]) => ({
        department,
        ...data,
      }))
      .sort((a, b) => b.gross - a.gross);

    // 4. Sinh nhật nhân viên trong tháng
    const monthNum = parseInt(month.slice(5), 10);
    const [birthdays] = await this.pool.query<RowDataPacket[]>(
      `
      SELECT 
        nv.employee_code as employeeCode, 
        nv.full_name as employeeName, 
        nv.job_title as positionName, 
        pb.name as departmentName, 
        DATE_FORMAT(nv.birth_date, '%d/%m/%Y') as birthDate,
        DAY(nv.birth_date) as birthDay
      FROM employees nv
      LEFT JOIN departments pb ON nv.department_code = pb.department_code
      WHERE nv.birth_date IS NOT NULL AND MONTH(nv.birth_date) = ?
        AND COALESCE(nv.is_inactive, 0) = 0 AND COALESCE(nv.is_enabled, 'True') <> 'False'
      ORDER BY DAY(nv.birth_date) ASC
    `,
      [monthNum],
    );

    return {
      month,
      departmentStats,
      topEarners,
      topAbsentees,
      birthdays,
    };
  }

  // =========================================================================
  // PHÂN HỆ TỪ ĐIỂN NĂNG LỰC ASK & BỘ KHUNG TIÊU CHUẨN THEO VỊ TRÍ
  // =========================================================================

  /**
   * Lấy danh sách Từ điển Năng lực ASK
   */
  async listCompetencies() {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, code, groupCode, name, definition, levelsJson, status, createdAt, updatedAt
       FROM att_competency_dictionary
       ORDER BY FIELD(groupCode, 'KT', 'KN', 'TD', 'QL'), code ASC`,
    );
    return rows.map((r) => ({
      ...r,
      levels:
        typeof r.levelsJson === 'string'
          ? JSON.parse(r.levelsJson || '[]')
          : r.levelsJson || [],
    }));
  }

  /**
   * Quản lý thêm mới hoặc chỉnh sửa năng lực trong từ điển
   */
  async saveCompetency(dto: CreateCompetencyDto) {
    const { code, groupCode, name, definition, levels } = dto;
    const levelsJson = JSON.stringify(levels || []);
    await this.pool.query(
      `INSERT INTO att_competency_dictionary (code, groupCode, name, definition, levelsJson, status)
       VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         groupCode = VALUES(groupCode),
         name = VALUES(name),
         definition = VALUES(definition),
         levelsJson = VALUES(levelsJson),
         status = 1`,
      [code, groupCode, name, definition || '', levelsJson],
    );
    return { success: true, message: `Đã lưu thành công năng lực ${code} - ${name}` };
  }

  /**
   * Xóa năng lực khỏi từ điển
   */
  async deleteCompetency(code: string) {
    const [used] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) as cnt FROM att_position_competencies WHERE competencyCode = ?`,
      [code],
    );
    if (Number(used[0]?.cnt || 0) > 0) {
      throw new BadRequestException(
        `Năng lực ${code} đang được áp dụng trong khung tiêu chuẩn vị trí, không thể xóa`,
      );
    }
    await this.pool.query(`DELETE FROM att_competency_dictionary WHERE code = ?`, [code]);
    return { success: true, message: `Đã xóa năng lực ${code}` };
  }

  /**
   * Danh sách các vị trí công việc đã được cấu hình khung tiêu chuẩn
   */
  async listPositionsWithStandards() {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT 
         pc.positionCode,
         pc.positionName,
         COUNT(pc.id) as competencyCount,
         SUM(pc.weight * pc.targetLevel) as totalTargetScore,
         (SELECT COUNT(*) FROM employees nv WHERE nv.job_title = pc.positionName) as employeeCount
       FROM att_position_competencies pc
       GROUP BY pc.positionCode, pc.positionName
       ORDER BY pc.positionName ASC`,
    );
    return rows;
  }

  /**
   * Lấy chi tiết bộ khung tiêu chuẩn của 1 vị trí
   */
  async getPositionStandards(positionCode: string) {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT 
         pc.id,
         pc.positionCode,
         pc.positionName,
         pc.competencyCode,
         pc.weight,
         pc.targetLevel,
         pc.sortOrder,
         (pc.weight * pc.targetLevel) as targetScore,
         d.groupCode,
         d.name as competencyName,
         d.definition as competencyDefinition,
         d.levelsJson
       FROM att_position_competencies pc
       LEFT JOIN att_competency_dictionary d ON pc.competencyCode = d.code
       WHERE pc.positionCode = ?
       ORDER BY pc.sortOrder ASC, pc.id ASC`,
      [positionCode],
    );
    return rows.map((r) => ({
      ...r,
      levels:
        typeof r.levelsJson === 'string'
          ? JSON.parse(r.levelsJson || '[]')
          : r.levelsJson || [],
    }));
  }

  /**
   * Lưu / Cập nhật khung tiêu chuẩn cho vị trí
   */
  async savePositionStandards(dto: SavePositionStandardsDto) {
    const { positionCode, positionName, items } = dto;
    if (!positionCode || !items || items.length === 0) {
      throw new BadRequestException('Dữ liệu vị trí hoặc danh sách năng lực không hợp lệ');
    }
    await this.pool.query(
      `DELETE FROM att_position_competencies WHERE positionCode = ?`,
      [positionCode],
    );
    let sortOrder = 1;
    let totalTargetScore = 0;
    for (const it of items) {
      await this.pool.query(
        `INSERT INTO att_position_competencies (positionCode, positionName, competencyCode, weight, targetLevel, sortOrder)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [positionCode, positionName, it.competencyCode, it.weight, it.targetLevel, it.sortOrder || sortOrder++],
      );
      totalTargetScore += it.weight * it.targetLevel;
    }
    return {
      success: true,
      positionCode,
      positionName,
      competencyCount: items.length,
      totalTargetScore,
      message: `Đã lưu thành công khung tiêu chuẩn cho vị trí "${positionName}" (${items.length} năng lực, Tổng điểm chuẩn: ${totalTargetScore})`,
    };
  }

  async deletePositionStandards(positionCode: string) {
    if (!positionCode) {
      throw new BadRequestException('Mã vị trí không hợp lệ');
    }
    await this.pool.query(
      `DELETE FROM att_position_competencies WHERE positionCode = ?`,
      [positionCode],
    );
    return {
      success: true,
      positionCode,
      message: `Đã xóa thành công bộ khung tiêu chuẩn của vị trí "${positionCode}"`,
    };
  }

  /**
   * Import bộ khung tiêu chuẩn cho từng vị trí riêng từ file Excel/CSV
   */
  async importPositionFromCsv(dto: ImportPositionCsvDto) {
    const { positionCode, positionName, csvContent } = dto;
    if (!positionCode || !csvContent) {
      throw new BadRequestException('Mã vị trí và nội dung CSV không được để trống');
    }

    const lines = this.splitCsvLines(csvContent);
    if (lines.length < 2) {
      throw new BadRequestException('File CSV không có dữ liệu hợp lệ');
    }

    const parsedItems: Array<{
      code: string;
      name: string;
      groupCode: string;
      definition: string;
      weight: number;
      targetLevel: number;
      levels?: any[];
    }> = [];

    let currentItem: any = null;

    for (let i = 0; i < lines.length; i++) {
      const row = this.parseCsvRow(lines[i]);
      if (row.length < 3) continue;

      const cell0 = (row[0] || '').trim();
      const cell1 = (row[1] || '').trim();
      const cell2 = (row[2] || '').trim();

      const codeMatch = cell1.match(/^(KT|KN|TĐ|TD|QL)\.\d+/i) || cell0.match(/^(KT|KN|TĐ|TD|QL)\.\d+/i);
      if (codeMatch) {
        const originalCode = codeMatch[0];
        const isCell1Code = !!cell1.match(/^(KT|KN|TĐ|TD|QL)\.\d+/i);
        const name = (isCell1Code ? row[3] : row[1]) || `Năng lực ${originalCode}`;
        const definition = (isCell1Code ? row[4] : row[2]) || '';
        const weight = parseInt(isCell1Code ? row[5] : row[3], 10) || 1;
        const targetLevel = parseInt(isCell1Code ? row[6] : row[4], 10) || 3;

        let groupCode = 'KT';
        if (originalCode.startsWith('KN')) groupCode = 'KN';
        else if (originalCode.startsWith('TĐ') || originalCode.startsWith('TD')) groupCode = 'TD';
        else if (originalCode.startsWith('QL')) groupCode = 'QL';

        const offset = isCell1Code ? 8 : 6;
        const levelConcepts = [
          row[offset] || '',
          row[offset + 1] || '',
          row[offset + 2] || '',
          row[offset + 3] || '',
          row[offset + 4] || '',
        ];

        currentItem = {
          code: originalCode,
          name: name.replace(/^["']|["']$/g, '').trim(),
          groupCode,
          definition: definition.replace(/^["']|["']$/g, '').trim(),
          weight: Math.max(1, Math.min(5, weight)),
          targetLevel: Math.max(1, Math.min(5, targetLevel)),
          levels: [1, 2, 3, 4, 5].map((lvl, idx) => ({
            level: lvl,
            title: `Cấp độ ${lvl}`,
            concept: levelConcepts[idx] || `Cấp độ ${lvl}`,
            behaviors: [],
          })),
        };
        parsedItems.push(currentItem);
      } else if (currentItem && (cell2.includes('-2') || (row[7] || '').includes('Yêu cầu cụ thể'))) {
        const offset = 8;
        for (let lvl = 0; lvl < 5; lvl++) {
          const behaviorStr = row[offset + lvl] || '';
          if (behaviorStr) {
            const rawBehaviors = behaviorStr.split(/;\s*|\n+/).filter((b) => b.trim().length > 0);
            if (currentItem.levels && currentItem.levels[lvl]) {
              currentItem.levels[lvl].behaviors = rawBehaviors;
            }
          }
        }
      }
    }

    if (parsedItems.length === 0) {
      throw new BadRequestException(
        'Không tìm thấy dòng năng lực nào hợp lệ trong file CSV. Vui lòng kiểm tra định dạng.',
      );
    }

    // 1. Tự động kiểm tra và thêm mới vào Từ điển nếu chưa có
    for (const item of parsedItems) {
      const [existing] = await this.pool.query<RowDataPacket[]>(
        `SELECT code FROM att_competency_dictionary WHERE code = ?`,
        [item.code],
      );
      if (existing.length === 0) {
        await this.pool.query(
          `INSERT INTO att_competency_dictionary (code, groupCode, name, definition, levelsJson, status)
           VALUES (?, ?, ?, ?, ?, 1)`,
          [item.code, item.groupCode, item.name, item.definition, JSON.stringify(item.levels || [])],
        );
        this.logger.log(`Tự động bổ sung năng lực mới vào từ điển: ${item.code} - ${item.name}`);
      }
    }

    // 2. Lưu bộ khung tiêu chuẩn cho vị trí
    await this.pool.query(
      `DELETE FROM att_position_competencies WHERE positionCode = ?`,
      [positionCode],
    );

    let sortOrder = 1;
    let totalTargetScore = 0;
    for (const item of parsedItems) {
      await this.pool.query(
        `INSERT INTO att_position_competencies (positionCode, positionName, competencyCode, weight, targetLevel, sortOrder)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [positionCode, positionName, item.code, item.weight, item.targetLevel, sortOrder++],
      );
      totalTargetScore += item.weight * item.targetLevel;
    }

    return {
      success: true,
      positionCode,
      positionName,
      competenciesImported: parsedItems.length,
      totalTargetScore,
      message: `Đã import thành công ${parsedItems.length} tiêu chuẩn năng lực cho vị trí "${positionName}" (Tổng điểm chuẩn = ${totalTargetScore}).`,
    };
  }

  // =========================================================================
  // PHÂN HỆ BIỂU MẪU ĐÁNH GIÁ NĂNG LỰC BM01_P2
  // =========================================================================

  /**
   * Danh sách phiếu đánh giá năng lực BM01_P2
   */
  async listAssessments(period?: string, department?: string, status?: string) {
    let query = `
      SELECT 
        a.*,
        COALESCE(g.salaryP1, 0) as salaryP1,
        g.name as gradeName,
        ROUND(COALESCE(g.salaryP1, 0) * a.p2Rate) as luongP2Calc,
        COALESCE(s.luongP2, ROUND(COALESCE(g.salaryP1, 0) * a.p2Rate)) as luongP2,
        s.luongBH,
        s.competencyRate as currentSalaryCompetencyRate
      FROM att_competency_assessments a
      LEFT JOIN att_payroll_salaries s ON a.employeeCode = s.employeeCode
      LEFT JOIN att_salary_grades g ON COALESCE(a.gradeCode, s.gradeCode) = g.code
      WHERE 1=1
    `;
    const params: any[] = [];
    if (period) {
      query += ` AND a.period = ?`;
      params.push(period);
    }
    if (department) {
      query += ` AND a.departmentName = ?`;
      params.push(department);
    }
    if (status) {
      query += ` AND a.status = ?`;
      params.push(status);
    }
    query += ` ORDER BY a.updatedAt DESC, a.id DESC`;
    const [rows] = await this.pool.query<RowDataPacket[]>(query, params);
    return rows;
  }

  /**
   * Lấy chi tiết 1 biểu mẫu BM01_P2 (đầy đủ 33 tiêu chuẩn và mô tả cấp độ)
   */
  async getAssessmentById(id: number) {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT a.*, COALESCE(g.salaryP1, 0) as salaryP1, s.luongCB, s.luongBH
       FROM att_competency_assessments a
       LEFT JOIN att_payroll_salaries s ON a.employeeCode = s.employeeCode
       LEFT JOIN att_salary_grades g ON s.gradeCode = g.code
       WHERE a.id = ?`,
      [id],
    );
    if (rows.length === 0) {
      throw new NotFoundException(`Không tìm thấy biểu mẫu đánh giá với ID ${id}`);
    }
    const assessment = rows[0];

    const [details] = await this.pool.query<RowDataPacket[]>(
      `SELECT 
         d.*,
         c.name as competencyName,
         c.groupCode,
         c.definition as competencyDefinition,
         c.levelsJson
       FROM att_competency_assessment_details d
       LEFT JOIN att_competency_dictionary c ON d.competencyCode = c.code
       WHERE d.assessmentId = ?
       ORDER BY d.sortOrder ASC, d.id ASC`,
      [id],
    );

    return {
      ...assessment,
      totalActualScore: Number(assessment.totalActualScore || 0),
      p2Rate: Number(assessment.p2Rate || 1.0),
      items: details.map((dt) => ({
        ...dt,
        actualLevel: Number(dt.actualLevel || 1.0),
        actualScore: Number(dt.actualScore || 0),
        achievedBehaviors:
          typeof dt.achievedBehaviorsJson === 'string'
            ? JSON.parse(dt.achievedBehaviorsJson || '[]')
            : dt.achievedBehaviorsJson || [],
        levels:
          typeof dt.levelsJson === 'string'
            ? JSON.parse(dt.levelsJson || '[]')
            : dt.levelsJson || [],
      })),
    };
  }

  /**
   * Tạo mới hoặc lưu kết quả biểu mẫu BM01_P2 và đồng bộ sang Lương P2
   */
  async saveAssessment(dto: SaveAssessmentDto) {
    const {
      formCode = 'BM01_P2',
      issueVersion = 'Lần 02',
      issueDate = '15/04/2025',
      period,
      employeeCode,
      employeeName,
      departmentName,
      positionName,
      blockName,
      gradeCode,
      items,
      deptHeadNote,
      managerNote,
      hrNote,
      status = 'DRAFT',
      applyToInsurance = false,
    } = dto;

    if (!employeeCode || !items || items.length === 0) {
      throw new BadRequestException('Mã nhân viên và danh sách năng lực đánh giá không được để trống');
    }

    let totalTargetScore = 0;
    let totalActualScore = 0;
    for (const it of items) {
      totalTargetScore += it.weight * it.targetLevel;
      totalActualScore += Math.round(it.weight * it.actualLevel * 100) / 100;
    }
    totalActualScore = Math.round(totalActualScore * 100) / 100;

    const p2Rate =
      totalTargetScore > 0
        ? Math.round((totalActualScore / totalTargetScore) * 10000) / 10000
        : 1.0;

    const [existing] = await this.pool.query<RowDataPacket[]>(
      `SELECT id FROM att_competency_assessments WHERE employeeCode = ? AND period = ? LIMIT 1`,
      [employeeCode, period],
    );

    let assessmentId: number;
    if (existing.length > 0) {
      assessmentId = existing[0].id;
      await this.pool.query(
        `UPDATE att_competency_assessments SET
           formCode = ?,
           issueVersion = ?,
           issueDate = ?,
           employeeName = ?,
           departmentName = ?,
           positionName = ?,
           blockName = ?,
           gradeCode = ?,
           totalTargetScore = ?,
           totalActualScore = ?,
           p2Rate = ?,
           status = ?,
           deptHeadNote = ?,
           managerNote = ?,
           hrNote = ?
         WHERE id = ?`,
        [
          formCode,
          issueVersion,
          issueDate,
          employeeName,
          departmentName || null,
          positionName || null,
          blockName || null,
          gradeCode || null,
          totalTargetScore,
          totalActualScore,
          p2Rate,
          status,
          deptHeadNote || null,
          managerNote || null,
          hrNote || null,
          assessmentId,
        ],
      );
      await this.pool.query(
        `DELETE FROM att_competency_assessment_details WHERE assessmentId = ?`,
        [assessmentId],
      );
    } else {
      const [res]: any = await this.pool.query(
        `INSERT INTO att_competency_assessments
         (formCode, issueVersion, issueDate, period, employeeCode, employeeName, departmentName, positionName, blockName, gradeCode, totalTargetScore, totalActualScore, p2Rate, status, deptHeadNote, managerNote, hrNote)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          formCode,
          issueVersion,
          issueDate,
          period,
          employeeCode,
          employeeName,
          departmentName || null,
          positionName || null,
          blockName || null,
          gradeCode || null,
          totalTargetScore,
          totalActualScore,
          p2Rate,
          status,
          deptHeadNote || null,
          managerNote || null,
          hrNote || null,
        ],
      );
      assessmentId = res.insertId;
    }

    let sortOrder = 1;
    for (const it of items) {
      const targetScore = Math.round(it.weight * it.targetLevel * 100) / 100;
      const actualScore = Math.round(it.weight * it.actualLevel * 100) / 100;
      await this.pool.query(
        `INSERT INTO att_competency_assessment_details
         (assessmentId, competencyCode, weight, targetLevel, previousLevel, actualLevel, targetScore, actualScore, achievedBehaviorsJson, notes, sortOrder)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          assessmentId,
          it.competencyCode,
          it.weight,
          it.targetLevel,
          it.previousLevel || 0,
          it.actualLevel,
          targetScore,
          actualScore,
          JSON.stringify(it.achievedBehaviors || []),
          it.notes || null,
          sortOrder++,
        ],
      );
    }

    let syncedSalary: any = null;
    if (applyToInsurance) {
      const competencyRatePercent = Math.round(p2Rate * 10000) / 100;
      const targetGradeCode = gradeCode || null;
      let salaryP1 = 0;
      if (targetGradeCode) {
        const [gRows] = await this.pool.query<RowDataPacket[]>(
          `SELECT salaryP1 FROM att_salary_grades WHERE code = ? LIMIT 1`,
          [targetGradeCode],
        );
        salaryP1 = Number(gRows[0]?.salaryP1 || 0);
      }
      if (!salaryP1) {
        const [salRows] = await this.pool.query<RowDataPacket[]>(
          `SELECT s.gradeCode, g.salaryP1 
           FROM att_payroll_salaries s
           LEFT JOIN att_salary_grades g ON s.gradeCode = g.code
           WHERE s.employeeCode = ?`,
          [employeeCode],
        );
        salaryP1 = Number(salRows[0]?.salaryP1 || 0);
      }
      const luongP2 = Math.round(salaryP1 * p2Rate);

      await this.pool.query(
        `UPDATE att_payroll_salaries SET
           gradeCode = COALESCE(?, gradeCode),
           competencyRate = ?,
           competencyNote = ?,
           luongP2 = ?,
           luongBH = CASE WHEN ? > 0 THEN ? ELSE luongBH END
         WHERE employeeCode = ?`,
        [
          targetGradeCode,
          competencyRatePercent,
          `Đánh giá theo biểu mẫu ${formCode} (${totalActualScore}/${totalTargetScore} điểm = ${competencyRatePercent}%)`,
          luongP2,
          luongP2,
          luongP2,
          employeeCode,
        ],
      );

      syncedSalary = {
        salaryP1,
        competencyRate: competencyRatePercent,
        luongP2,
        appliedToInsurance: true,
      };
    }

    return {
      success: true,
      assessmentId,
      employeeCode,
      employeeName,
      period,
      totalTargetScore,
      totalActualScore,
      p2Rate,
      p2Percentage: `${(p2Rate * 100).toFixed(2)}%`,
      status,
      syncedSalary,
      message: `Đã lưu biểu mẫu BM01_P2 thành công (Điểm: ${totalActualScore}/${totalTargetScore} - Tỷ lệ: ${(p2Rate * 100).toFixed(2)}%)`,
    };
  }

  /**
   * Ký duyệt / Cập nhật trạng thái biểu mẫu BM01_P2
   */
  async updateAssessmentStatus(id: number, status: string, note?: string) {
    let setClause = 'status = ?';
    const params: any[] = [status];

    const now = new Date();
    if (status === 'DEPT_HEAD_SUBMITTED') {
      setClause += ', deptHeadSignedAt = ?, deptHeadNote = COALESCE(?, deptHeadNote)';
      params.push(now, note || null);
    } else if (status === 'MANAGER_CONFIRMED') {
      setClause += ', managerSignedAt = ?, managerNote = COALESCE(?, managerNote)';
      params.push(now, note || null);
    } else if (status === 'HR_APPROVED') {
      setClause += ', hrSignedAt = ?, hrNote = COALESCE(?, hrNote)';
      params.push(now, note || null);
    }

    params.push(id);
    await this.pool.query(`UPDATE att_competency_assessments SET ${setClause} WHERE id = ?`, params);

    if (status === 'HR_APPROVED') {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT employeeCode, p2Rate, totalActualScore, totalTargetScore, formCode, gradeCode, positionName 
         FROM att_competency_assessments WHERE id = ?`,
        [id],
      );
      if (rows.length > 0) {
        const { employeeCode, p2Rate, totalActualScore, totalTargetScore, formCode, gradeCode, positionName } = rows[0];
        const ratePercent = Math.round(Number(p2Rate) * 10000) / 100;
        
        let salaryP1 = 0;
        if (gradeCode) {
          const [gRows] = await this.pool.query<RowDataPacket[]>(
            `SELECT salaryP1 FROM att_salary_grades WHERE code = ? LIMIT 1`,
            [gradeCode],
          );
          salaryP1 = Number(gRows[0]?.salaryP1 || 0);
        }
        if (!salaryP1) {
          const [salRows] = await this.pool.query<RowDataPacket[]>(
            `SELECT s.gradeCode, g.salaryP1 
             FROM att_payroll_salaries s 
             LEFT JOIN att_salary_grades g ON s.gradeCode = g.code 
             WHERE s.employeeCode = ?`,
            [employeeCode],
          );
          salaryP1 = Number(salRows[0]?.salaryP1 || 0);
        }

        const luongP2 = Math.round(salaryP1 * Number(p2Rate));
        await this.pool.query(
          `UPDATE att_payroll_salaries SET
             gradeCode = COALESCE(?, gradeCode),
             competencyRate = ?,
             competencyNote = ?,
             luongP2 = ?,
             luongBH = CASE WHEN ? > 0 THEN ? ELSE luongBH END
           WHERE employeeCode = ?`,
          [
            gradeCode || null,
            ratePercent,
            `HR duyệt ${formCode} (${totalActualScore}/${totalTargetScore} điểm = ${ratePercent}%)`,
            luongP2,
            luongP2,
            luongP2,
            employeeCode,
          ],
        );
      }
    }

    return {
      success: true,
      id,
      status,
      message: `Đã cập nhật trạng thái biểu mẫu sang ${status}`,
    };
  }

  /**
   * Khởi tạo hàng loạt biểu mẫu BM01_P2 cho các nhân sự chưa có hồ sơ
   * Đưa về trạng thái 'PENDING_REVIEW' (Chưa được kiểm tra) để Quản lý rà soát
   */
  async batchGenerateAssessments(period = String(new Date().getFullYear()), departmentName?: string, defaultGradeCode?: string) {
    // 1. Lấy danh sách nhân viên cần lập hồ sơ từ bảng NHANVIEN & att_payroll_salaries
    let salQuery = `
      SELECT 
        nv.employee_code as employeeCode,
        nv.full_name as employeeName,
        pb.name as departmentName,
        nv.job_title as positionName,
        s.gradeCode
      FROM employees nv
      LEFT JOIN departments pb ON nv.department_code = pb.department_code
      LEFT JOIN att_payroll_salaries s ON nv.employee_code = s.employeeCode
      WHERE COALESCE(nv.is_inactive, 0) = 0 AND COALESCE(nv.is_enabled, 'True') <> 'False'
    `;
    const salParams: any[] = [];
    if (departmentName) {
      salQuery += ` AND pb.name = ?`;
      salParams.push(departmentName);
    }
    const [allSalaries] = await this.pool.query<RowDataPacket[]>(salQuery, salParams);

    // 2. Lấy danh sách đã có hồ sơ trong kỳ
    const [existing] = await this.pool.query<RowDataPacket[]>(
      `SELECT employeeCode FROM att_competency_assessments WHERE period = ?`,
      [period],
    );
    const existingSet = new Set(existing.map((e) => e.employeeCode));

    // Lọc ra các nhân viên chưa có hồ sơ
    const toCreate = allSalaries.filter((s) => !existingSet.has(s.employeeCode));
    if (toCreate.length === 0) {
      return {
        success: true,
        count: 0,
        message: 'Tất cả nhân sự trong phạm vi đã có hồ sơ BM01_P2 cho kỳ này.',
      };
    }

    // 3. Lấy danh mục các ngạch lương
    const [grades] = await this.pool.query<RowDataPacket[]>(`SELECT code, name, salaryP1 FROM att_salary_grades`);
    const gradeMap = new Map(grades.map((g) => [g.code, g]));

    // 4. Lấy khung tiêu chuẩn mẫu (lấy từ CHUYEN_VIEN_IT hoặc bất kỳ vị trí nào có tiêu chuẩn)
    const [standardRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT competencyCode, weight, targetLevel, sortOrder FROM att_position_competencies WHERE positionCode = 'CHUYEN_VIEN_IT' ORDER BY sortOrder ASC`,
    );

    let defaultStandards = standardRows;
    if (defaultStandards.length === 0) {
      const [dictRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT code as competencyCode, 1 as weight, 3 as targetLevel FROM att_competency_dictionary WHERE status = 1 ORDER BY id ASC`,
      );
      defaultStandards = dictRows;
    }

    let createdCount = 0;
    for (const emp of toCreate) {
      // Xác định ngạch lương
      let targetGrade = emp.gradeCode;
      if (!targetGrade && defaultGradeCode) {
        targetGrade = defaultGradeCode;
      }
      if (!targetGrade) {
        const dUpper = (emp.departmentName || '').toUpperCase();
        if (dUpper.includes('R&D') || dUpper.includes('NGHIÊN CỨU')) targetGrade = 'KY_SU_RD';
        else if (dUpper.includes('ĐBCL') || dUpper.includes('DBCL')) targetGrade = 'KIEM_NGHIEM_DBCL';
        else if (dUpper.includes('KTCL') || dUpper.includes('KIỂM NGHIỆM')) targetGrade = 'KIEM_NGHIEM_KTCL';
        else if (dUpper.includes('CƠ ĐIỆN') || dUpper.includes('KỸ THUẬT') || dUpper.includes('BẢO TRÌ')) targetGrade = 'KY_THUAT_VIEN';
        else if (dUpper.includes('SẢN XUẤT') || dUpper.includes('SX')) targetGrade = 'CONG_NHAN_B3';
        else targetGrade = 'KY_THUAT_VIEN';
      }

      const gradeObj = gradeMap.get(targetGrade) || grades[0];
      const actualGradeCode = gradeObj?.code || 'KY_THUAT_VIEN';
      const posName = gradeObj?.name || emp.positionName || 'Nhân viên';

      // Xác định khối quản lý
      let block = 'SX';
      const dUpper = (emp.departmentName || '').toUpperCase();
      if (dUpper.includes('R&D')) block = 'R&D';
      else if (dUpper.includes('ĐBCL')) block = 'ĐBCL';
      else if (dUpper.includes('KTCL')) block = 'KTCL';
      else if (dUpper.includes('CƠ ĐIỆN') || dUpper.includes('KỸ THUẬT')) block = 'KT';
      else if (dUpper.includes('VĂN PHÒNG') || dUpper.includes('KẾ TOÁN') || dUpper.includes('HÀNH CHÍNH')) block = 'VP';
      else if (dUpper.includes('KINH DOANH')) block = 'KD';

      let totalTarget = 0;
      for (const st of defaultStandards) {
        totalTarget += (Number(st.weight) || 1) * (Number(st.targetLevel) || 3);
      }

      const [res]: any = await this.pool.query(
        `INSERT INTO att_competency_assessments
         (formCode, issueVersion, issueDate, period, employeeCode, employeeName, departmentName, positionName, blockName, gradeCode, totalTargetScore, totalActualScore, p2Rate, status, deptHeadNote)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'BM01_P2',
          'Lần 02',
          '15/04/2025',
          period,
          emp.employeeCode,
          emp.employeeName,
          emp.departmentName || null,
          posName,
          block,
          actualGradeCode,
          totalTarget,
          totalTarget,
          1.0000,
          'PENDING_REVIEW',
          'Khởi tạo tự động - Chờ Trưởng bộ phận & Quản lý kiểm tra chấm điểm',
        ],
      );

      const assessmentId = res.insertId;

      let sort = 1;
      for (const st of defaultStandards) {
        const targetLvl = Number(st.targetLevel) || 3;
        const targetScore = (Number(st.weight) || 1) * targetLvl;
        const achieved = [];
        for (let l = 1; l <= targetLvl; l++) {
          for (let b = 1; b <= 5; b++) {
            achieved.push(`${l}.${b}`);
          }
        }

        await this.pool.query(
          `INSERT INTO att_competency_assessment_details
           (assessmentId, competencyCode, weight, targetLevel, previousLevel, actualLevel, targetScore, actualScore, achievedBehaviorsJson, notes, sortOrder)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            assessmentId,
            st.competencyCode,
            st.weight || 1,
            targetLvl,
            targetLvl,
            targetLvl,
            targetScore,
            targetScore,
            JSON.stringify(achieved),
            null,
            sort++,
          ],
        );
      }

      createdCount++;
    }

    return {
      success: true,
      count: createdCount,
      message: `Đã khởi tạo thành công ${createdCount} hồ sơ BM01_P2 ở trạng thái "Chưa được kiểm tra"!`,
    };
  }

  // =========================================================================
  // HELPER BÓC TÁCH CSV CHUYÊN DỤNG
  // =========================================================================

  private splitCsvLines(csv: string): string[] {
    const lines: string[] = [];
    let currentLine = '';
    let inQuotes = false;
    for (let i = 0; i < csv.length; i++) {
      const char = csv[i];
      if (char === '"') {
        inQuotes = !inQuotes;
        currentLine += char;
      } else if ((char === '\n' || char === '\r') && !inQuotes) {
        if (char === '\r' && csv[i + 1] === '\n') {
          i++;
        }
        lines.push(currentLine);
        currentLine = '';
      } else {
        currentLine += char;
      }
    }
    if (currentLine.length > 0) {
      lines.push(currentLine);
    }
    return lines.filter((l) => l.trim().length > 0);
  }

  private parseCsvRow(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current);
    return result;
  }

  // =========================================================================
  // PHÂN HỆ LƯƠNG KHOÁN SẢN PHẨM & BẬC TAY NGHỀ CÔNG NHÂN (THEO BỘ PHẬN)
  // =========================================================================

  // 1. Quản lý mức lương khoán mặc định & mốc hệ số hỗ trợ theo từng bộ phận
  async listDepartmentPieceworkRates(scopedDept?: string) {
    let sql = `SELECT * FROM att_department_piecework_rates `;
    const params: any[] = [];
    if (scopedDept) {
      sql += ` WHERE departmentName = ? `;
      params.push(scopedDept);
    }
    sql += ` ORDER BY departmentName ASC`;
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => ({
      ...r,
      baseHourlyRate: Number(r.baseHourlyRate || 35000),
      supportSkillMultiplier: Number(r.supportSkillMultiplier || 1.0),
    }));
  }

  async saveDepartmentPieceworkRate(dto: DepartmentPieceworkRateDto) {
    const supMult = dto.supportSkillMultiplier != null ? Number(dto.supportSkillMultiplier) : 1.0;
    await this.pool.query(
      `INSERT INTO att_department_piecework_rates (departmentName, baseHourlyRate, supportSkillMultiplier, description)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         baseHourlyRate = VALUES(baseHourlyRate),
         supportSkillMultiplier = VALUES(supportSkillMultiplier),
         description = VALUES(description)`,
      [dto.departmentName, dto.baseHourlyRate, supMult, dto.description || null],
    );
    return { success: true, departmentName: dto.departmentName };
  }

  async deleteDepartmentPieceworkRate(departmentName: string) {
    await this.pool.query(
      `DELETE FROM att_department_piecework_rates WHERE departmentName = ?`,
      [departmentName],
    );
    return { success: true };
  }

  // 2. Quản lý danh mục bậc tay nghề và hệ số nhân
  async listSkillGrades() {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM att_skill_grades ORDER BY multiplier ASC`,
    );
    return rows.map((r) => ({
      ...r,
      multiplier: Number(r.multiplier || 1.0),
    }));
  }

  async saveSkillGrade(dto: SkillGradeDto) {
    await this.pool.query(
      `INSERT INTO att_skill_grades (code, name, multiplier, description)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), multiplier = VALUES(multiplier), description = VALUES(description)`,
      [dto.code, dto.name, dto.multiplier, dto.description || null],
    );
    return { success: true, code: dto.code };
  }

  async deleteSkillGrade(code: string) {
    await this.pool.query(`DELETE FROM att_skill_grades WHERE code = ?`, [code]);
    return { success: true };
  }

  // 3. Quản lý phân loại công nhân & gán bậc thợ
  async listWorkers(department?: string) {
    let sql = `
      SELECT
        nv.employee_code as employeeCode,
        nv.full_name as employeeName,
        pb.name as departmentName,
        nv.job_title as positionName,
        COALESCE(s.isWorker, 0) as isWorker,
        COALESCE(s.skillGradeCode, 'BAC_1') as skillGradeCode,
        COALESCE(sg.name, 'Bậc 1/7') as skillGradeName,
        COALESCE(s.skillMultiplier, sg.multiplier, 1.0) as skillMultiplier,
        s.customPieceworkHourlyRate,
        COALESCE(dpr.baseHourlyRate, 35000) as departmentBaseHourlyRate,
        COALESCE(s.customPieceworkHourlyRate, dpr.baseHourlyRate, 35000) as effectiveHourlyRate
      FROM employees nv
      LEFT JOIN departments pb ON nv.department_code = pb.department_code
      LEFT JOIN att_payroll_salaries s ON nv.employee_code = s.employeeCode
      LEFT JOIN att_skill_grades sg ON s.skillGradeCode = sg.code
      LEFT JOIN att_department_piecework_rates dpr ON pb.name = dpr.departmentName
      WHERE COALESCE(nv.is_inactive, 0) = 0 AND COALESCE(nv.is_enabled, 'True') <> 'False'
    `;
    const params: any[] = [];
    if (department) {
      sql += ` AND pb.name = ? `;
      params.push(department);
    }
    sql += ` ORDER BY pb.name ASC, nv.employee_code ASC `;
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => ({
      ...r,
      isWorker: Boolean(r.isWorker),
      skillMultiplier: Number(r.skillMultiplier || 1.0),
      departmentBaseHourlyRate: Number(r.departmentBaseHourlyRate || 35000),
      effectiveHourlyRate: Number(r.effectiveHourlyRate || 35000),
      customPieceworkHourlyRate: r.customPieceworkHourlyRate ? Number(r.customPieceworkHourlyRate) : null,
    }));
  }

  async updateWorkerAssignment(dto: WorkerAssignmentDto, scopedDept?: string) {
    if (scopedDept) {
      const [empRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT pb.name AS deptName
         FROM employees nv
         LEFT JOIN departments pb ON nv.department_code = pb.department_code
         WHERE nv.employee_code = ?`,
        [dto.employeeCode],
      );
      const empDept = empRows[0]?.deptName || '';
      if (empDept !== scopedDept) {
        throw new ForbiddenException(
          `Quản đốc chỉ được sửa bậc tay nghề của nhân viên thuộc xưởng mình ("${scopedDept}").`,
        );
      }
    }

    let multiplier = dto.skillMultiplier;
    if (dto.skillGradeCode && multiplier == null) {
      const [sgRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT multiplier FROM att_skill_grades WHERE code = ?`,
        [dto.skillGradeCode],
      );
      if (sgRows.length > 0) {
        multiplier = Number(sgRows[0].multiplier);
      }
    }

    await this.pool.query(
      `INSERT INTO att_payroll_salaries (employeeCode, isWorker, skillGradeCode, skillMultiplier, customPieceworkHourlyRate)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         isWorker = VALUES(isWorker),
         skillGradeCode = VALUES(skillGradeCode),
         skillMultiplier = VALUES(skillMultiplier),
         customPieceworkHourlyRate = VALUES(customPieceworkHourlyRate)`,
      [
        dto.employeeCode,
        dto.isWorker ? 1 : 0,
        dto.skillGradeCode || null,
        multiplier ?? 1.0,
        dto.customPieceworkHourlyRate || null,
      ],
    );
    return { success: true, employeeCode: dto.employeeCode };
  }

  async batchUpdateWorkers(dto: BatchWorkerAssignmentDto, scopedDept?: string) {
    for (const item of dto.items) {
      await this.updateWorkerAssignment(item, scopedDept);
    }
    return { success: true, updatedCount: dto.items.length };
  }

  // 4. Quản lý KPI tháng theo cá nhân và phòng ban
  async getMonthlyKpi(month: string) {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM att_payroll_monthly_kpi WHERE monthPeriod = ?`,
      [month],
    );
    return rows.map((r) => ({
      ...r,
      personalKpiRate: r.personalKpiRate != null ? Number(r.personalKpiRate) : null,
      deptKpiRate: r.deptKpiRate != null ? Number(r.deptKpiRate) : null,
    }));
  }

  async saveMonthlyKpi(dto: MonthlyKpiDto) {
    if (dto.employeeCode) {
      const [existing] = await this.pool.query<RowDataPacket[]>(
        `SELECT id FROM att_payroll_monthly_kpi WHERE monthPeriod = ? AND employeeCode = ?`,
        [dto.monthPeriod, dto.employeeCode],
      );
      if (existing.length > 0) {
        await this.pool.query(
          `UPDATE att_payroll_monthly_kpi
           SET personalKpiRate = ?, deptKpiRate = COALESCE(?, deptKpiRate), note = ?
           WHERE id = ?`,
          [dto.personalKpiRate ?? 1.0, dto.deptKpiRate ?? null, dto.note || null, existing[0].id],
        );
      } else {
        await this.pool.query(
          `INSERT INTO att_payroll_monthly_kpi (monthPeriod, employeeCode, departmentName, personalKpiRate, deptKpiRate, note)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            dto.monthPeriod,
            dto.employeeCode,
            dto.departmentName || null,
            dto.personalKpiRate ?? 1.0,
            dto.deptKpiRate ?? 1.0,
            dto.note || null,
          ],
        );
      }
    } else if (dto.departmentName) {
      const [existing] = await this.pool.query<RowDataPacket[]>(
        `SELECT id FROM att_payroll_monthly_kpi WHERE monthPeriod = ? AND departmentName = ? AND (employeeCode IS NULL OR employeeCode = '')`,
        [dto.monthPeriod, dto.departmentName],
      );
      if (existing.length > 0) {
        await this.pool.query(
          `UPDATE att_payroll_monthly_kpi
           SET deptKpiRate = ?, note = ?
           WHERE id = ?`,
          [dto.deptKpiRate ?? 1.0, dto.note || null, existing[0].id],
        );
      } else {
        await this.pool.query(
          `INSERT INTO att_payroll_monthly_kpi (monthPeriod, employeeCode, departmentName, personalKpiRate, deptKpiRate, note)
           VALUES (?, NULL, ?, 1.0, ?, ?)`,
          [dto.monthPeriod, dto.departmentName, dto.deptKpiRate ?? 1.0, dto.note || null],
        );
      }
    }
    return { success: true };
  }

  async batchSaveMonthlyKpi(dto: BatchMonthlyKpiDto) {
    for (const item of dto.items) {
      await this.saveMonthlyKpi({ ...item, monthPeriod: dto.monthPeriod });
    }
    return { success: true, count: dto.items.length };
  }
}
