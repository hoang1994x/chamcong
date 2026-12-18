import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { MYSQL_POOL } from '../../database/mysql/mysql-pool.module';
import { SyncHrmEmployeeDto } from '../dto/sync-hrm-employee.dto';

type DepartmentRow = RowDataPacket & {
  MaPhongBan: string;
  TenPhongBan: string;
  MaCongTy: string | null;
};

type EmployeeRow = RowDataPacket & {
  MaNhanVien: string;
  MaChamCong: number;
  TenNhanVien: string;
};

function removeVietnameseTones(str: string): string {
  let res = str;
  res = res.replace(/à|á|ạ|ả|ã|â|ầ|ấ|ậ|ẩ|ẫ|ă|ằ|ắ|ặ|ẳ|ẵ/g, 'a');
  res = res.replace(/è|é|ẹ|ẻ|ẽ|ê|ề|ế|ệ|ể|ễ/g, 'e');
  res = res.replace(/ì|í|ị|ỉ|ĩ/g, 'i');
  res = res.replace(/ò|ó|ọ|ỏ|õ|ô|ồ|ố|ộ|ổ|ỗ|ơ|ờ|ớ|ợ|ở|ỡ/g, 'o');
  res = res.replace(/ù|ú|ụ|ủ|ũ|ư|ừ|ứ|ự|ử|ữ/g, 'u');
  res = res.replace(/ỳ|ý|ỵ|ỷ|ỹ/g, 'y');
  res = res.replace(/đ/g, 'd');
  res = res.replace(/À|Á|Ạ|Ả|Ã|Â|Ầ|Ấ|Ậ|Ẩ|Ẫ|Ă|Ằ|Ắ|Ặ|Ẳ|Ẵ/g, 'A');
  res = res.replace(/È|É|Ẹ|Ẻ|Ẽ|Ê|Ề|Ế|Ệ|Ể|Ễ/g, 'E');
  res = res.replace(/Ì|Í|Ị|Ỉ|Ĩ/g, 'I');
  res = res.replace(/Ò|Ó|Ọ|Ỏ|Õ|Ô|Ồ|Ố|Ộ|Ổ|Ỗ|Ơ|Ờ|Ớ|Ợ|Ở|Ỡ/g, 'O');
  res = res.replace(/Ù|Ú|Ụ|Ủ|Ũ|Ư|Ừ|Ứ|Ự|Ử|Ữ/g, 'U');
  res = res.replace(/Ỳ|Ý|Ỵ|Ỷ|Ỹ/g, 'Y');
  res = res.replace(/Đ/g, 'D');
  return res.trim();
}

@Injectable()
export class HrmIntegrationService {
  private readonly logger = new Logger(HrmIntegrationService.name);
  private readonly configService: ConfigService;

  constructor(
    configService: ConfigService,
    @Inject(MYSQL_POOL) private readonly pool: Pool,
  ) {
    this.configService = configService;
  }

  async syncEmployee(dto: SyncHrmEmployeeDto) {
    const action = dto.action || 'upsert';

    if (action === 'delete' || dto.status === 'inactive') {
      await this.pool.execute(
        `
          UPDATE employees 
          SET is_inactive = 1, is_enabled = 'False'
          WHERE machine_user_id = ? OR employee_code = ?
        `,
        [dto.machineUserId, dto.employeeCode],
      );

      this.logger.log(
        `HRM Deactivated Employee: ${dto.employeeCode} (MCC: ${dto.machineUserId})`,
      );

      return {
        success: true,
        action: 'deactivated',
        employeeCode: dto.employeeCode,
        machineUserId: dto.machineUserId,
      };
    }

    // Resolve or auto-create department
    let companyCode: string | null = null;
    let departmentCode: string | null = null;
    let departmentName: string | null = null;
    if (dto.companyCode !== undefined) {
      const organization = await this.resolveEmployeeOrganization(dto.companyCode, dto.departmentCode);
      companyCode = organization.companyCode;
      departmentCode = organization.departmentCode;
      departmentName = organization.departmentName;
    } else if (dto.departmentCode || dto.departmentName) {
      departmentCode = await this.resolveDepartment(
        dto.departmentCode,
        dto.departmentName,
      );
    }

    const machineName =
      dto.machineName?.trim() || removeVietnameseTones(dto.employeeName);

    // Check if employee exists by MaChamCong or MaNhanVien
    const [existing] = await this.pool.execute<EmployeeRow[]>(
      `
        SELECT employee_code AS MaNhanVien, machine_user_id AS MaChamCong, full_name AS TenNhanVien, department_code AS MaPhongBan
        FROM employees
        WHERE machine_user_id = ? OR employee_code = ?
        LIMIT 1
      `,
      [dto.machineUserId, dto.employeeCode],
    );

    const genderNum =
      dto.gender === 'Nữ' ? 0 : dto.gender === 'Nam' ? 1 : null;

    if (existing.length > 0) {
      if (companyCode && !departmentCode && existing[0].MaPhongBan) {
        throw new BadRequestException('Vui lòng chọn phòng ban của công ty đích.');
      }
      const unifiedDepartment = departmentName ? await this.hasUnifiedDepartmentColumn() : false;
      await this.pool.execute(
        `
          UPDATE employees
          SET 
            employee_code = ?,
            full_name = ?,
            machine_name = ?,
            company_code = COALESCE(?, company_code),
            department_code = COALESCE(?, department_code),
            ${unifiedDepartment ? 'department = ?,' : ''}
            is_enabled = 'True',
            is_inactive = 0,
            Email = COALESCE(?, Email),
            phone = COALESCE(?, phone),
            job_title = COALESCE(?, job_title),
            gender_code = COALESCE(?, gender_code),
            birth_date = COALESCE(?, birth_date),
            national_id = COALESCE(?, national_id),
            hire_date = COALESCE(?, hire_date)
          WHERE machine_user_id = ? OR employee_code = ?
        `,
        [
          dto.employeeCode,
          dto.employeeName,
          machineName,
          companyCode,
          departmentCode || null,
          ...(unifiedDepartment ? [departmentName] : []),
          dto.email || null,
          dto.phone || null,
          dto.title || null,
          genderNum,
          dto.birthDate || null,
          dto.idCard || null,
          dto.hireDate || null,
          dto.machineUserId,
          dto.employeeCode,
        ],
      );

      await this.upsertSalaryMetaFromSync(dto.employeeCode, dto);

      this.logger.log(
        `HRM Updated Employee: ${dto.employeeCode} - ${dto.employeeName} (MCC: ${dto.machineUserId})`,
      );

      return {
        success: true,
        action: 'updated',
        employee: {
          employeeCode: dto.employeeCode,
          machineUserId: dto.machineUserId,
          employeeName: dto.employeeName,
          machineName,
          departmentCode,
        },
      };
    }

    // Insert new employee
    await this.pool.execute(
      `
        INSERT INTO employees (
          employee_code,
          full_name,
          machine_user_id,
          machine_name,
          company_code,
          area_code,
          department_code,
          is_enabled,
          is_inactive,
          Email,
          phone,
          job_title,
          gender_code,
          birth_date,
          national_id,
          hire_date
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, 'True', 0, ?, ?, ?, ?, ?, ?, ?
        )
      `,
      [
        dto.employeeCode,
        dto.employeeName,
        dto.machineUserId,
        machineName,
        dto.companyCode === undefined ? 'CT00001' : companyCode,
        dto.companyCode === undefined ? 'KV00001' : null,
        departmentCode,
        dto.email || null,
        dto.phone || null,
        dto.title || null,
        genderNum,
        dto.birthDate || null,
        dto.idCard || null,
        dto.hireDate || null,
      ],
    );

    await this.upsertSalaryMetaFromSync(dto.employeeCode, dto);

    this.logger.log(
      `HRM Inserted New Employee: ${dto.employeeCode} - ${dto.employeeName} (MCC: ${dto.machineUserId})`,
    );

    return {
      success: true,
      action: 'inserted',
      employee: {
        employeeCode: dto.employeeCode,
        machineUserId: dto.machineUserId,
        employeeName: dto.employeeName,
        machineName,
        departmentCode,
      },
    };
  }

  async syncBatch(employees: SyncHrmEmployeeDto[]) {
    const results = [];
    for (const emp of employees) {
      try {
        const res = await this.syncEmployee(emp);
        results.push(res);
      } catch (err) {
        results.push({
          success: false,
          employeeCode: emp.employeeCode,
          machineUserId: emp.machineUserId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return {
      total: employees.length,
      successCount: results.filter((r) => r.success).length,
      failCount: results.filter((r) => !r.success).length,
      results,
    };
  }

  async listEmployees(query?: { search?: string; companyCode?: string; department?: string; status?: string }) {
    let sql = `
      SELECT
        nv.employee_code AS employeeCode,
        nv.machine_user_id AS machineUserId,
        nv.full_name AS employeeName,
        nv.machine_name AS machineName,
        CASE WHEN nv.gender_code = 0 THEN 'Nữ' ELSE 'Nam' END AS gender,
        nv.job_title AS title,
        nv.Email AS email,
        nv.phone AS phone,
        COALESCE(NULLIF(s.cccd, ''), nv.national_id) AS idCard,
        DATE_FORMAT(nv.hire_date, '%Y-%m-%d') AS hireDate,
        DATE_FORMAT(nv.birth_date, '%Y-%m-%d') AS birthDate,
        nv.notes AS note,
        nv.company_code AS companyCode,
        ct.name AS companyName,
        nv.department_code AS departmentCode,
        pb.name AS departmentName,
        COALESCE(s.luongCB, nv.contract_salary, nv.base_salary, 0) AS luongCB,
        COALESCE(s.luongBH, s.luongP2, s.luongCB, 0) AS luongBH,
        COALESCE(s.pcChiuThue, 0) AS pcChiuThue,
        COALESCE(s.pcKhongThue, 0) AS pcKhongThue,
        COALESCE(s.soNPT, 0) AS soNPT,
        s.mst AS mst,
        s.nganHang AS nganHang,
        s.stk AS stk,
        CASE
          WHEN nv.is_inactive = 1 OR nv.is_enabled = 'False' THEN 'Nghỉ việc'
          WHEN COALESCE(nv.is_new_employee, 0) = 1 THEN 'Thử việc'
          ELSE 'Đang làm'
        END AS workState,
        CASE WHEN nv.is_inactive = 1 OR nv.is_enabled = 'False' THEN 'inactive' ELSE 'active' END AS status
      FROM employees nv
      LEFT JOIN companies ct ON ct.company_code = nv.company_code
      LEFT JOIN departments pb ON pb.department_code = nv.department_code
      LEFT JOIN att_payroll_salaries s ON nv.employee_code = s.employeeCode
      WHERE 1=1
    `;
    const params: Array<string | number> = [];

    if (query?.status === 'active') {
      sql += ` AND COALESCE(nv.is_inactive, 0) = 0 AND COALESCE(nv.is_enabled, 'True') <> 'False'`;
    } else if (query?.status === 'inactive') {
      sql += ` AND (nv.is_inactive = 1 OR nv.is_enabled = 'False')`;
    }

    if (query?.department) {
      sql += ` AND (pb.name = ? OR nv.department_code = ?)`;
      params.push(query.department, query.department);
    }

    if (query?.companyCode) {
      sql += ` AND nv.company_code = ?`;
      params.push(query.companyCode);
    }

    if (query?.search) {
      sql += ` AND (nv.full_name LIKE ? OR nv.employee_code LIKE ? OR CAST(nv.machine_user_id AS CHAR) LIKE ?)`;
      const s = `%${query.search}%`;
      params.push(s, s, s);
    }

    sql += ` ORDER BY status ASC, pb.name, nv.employee_code, nv.machine_user_id`;

    const [rows] = await this.pool.execute<RowDataPacket[]>(sql, params);
    return rows;
  }

  async getEmployeeByCode(employeeCode: string) {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `
        SELECT
          nv.employee_code AS employeeCode,
          nv.machine_user_id AS machineUserId,
          nv.full_name AS employeeName,
          nv.machine_name AS machineName,
          nv.job_title AS title,
          nv.Email AS email,
          nv.phone AS phone,
          nv.company_code AS companyCode,
          ct.name AS companyName,
          nv.department_code AS departmentCode,
          pb.name AS departmentName,
          CASE WHEN nv.is_inactive = 1 OR nv.is_enabled = 'False' THEN 'inactive' ELSE 'active' END AS status
        FROM employees nv
        LEFT JOIN companies ct ON ct.company_code = nv.company_code
        LEFT JOIN departments pb ON pb.department_code = nv.department_code
        WHERE nv.employee_code = ? OR CAST(nv.machine_user_id AS CHAR) = ?
        LIMIT 1
      `,
      [employeeCode, employeeCode],
    );
    if (rows.length === 0) {
      throw new NotFoundException(`Không tìm thấy nhân viên có mã ${employeeCode}`);
    }
    return rows[0];
  }

  async deactivateEmployee(employeeCode: string) {
    return this.updateEmployeeStatus(employeeCode, 'inactive');
  }

  async updateEmployeeStatus(
    employeeCode: string,
    status: 'active' | 'inactive',
    note?: string,
  ) {
    const isInactive = status === 'inactive';
    await this.pool.execute(
      `
        UPDATE employees
        SET is_inactive = ?,
            is_enabled = ?,
            notes = COALESCE(?, notes)
        WHERE employee_code = ? OR CAST(machine_user_id AS CHAR) = ?
      `,
      [isInactive ? 1 : 0, isInactive ? 'False' : 'True', note?.trim() || null, employeeCode, employeeCode],
    );
    return {
      success: true,
      action: isInactive ? 'deactivated' : 'reactivated',
      employeeCode,
      status,
    };
  }

  async batchUpdateEmployeeStatus(
    employeeCodes: string[],
    status: 'active' | 'inactive',
    note?: string,
  ) {
    let count = 0;
    for (const code of employeeCodes) {
      if (code?.trim()) {
        await this.updateEmployeeStatus(code.trim(), status, note);
        count++;
      }
    }
    return { success: true, count, status };
  }

  async updateEmployeeDetails(
    employeeCode: string,
    dto: {
      employeeName?: string;
      gender?: string;
      birthDate?: string;
      companyCode?: string;
      departmentCode?: string;
      departmentName?: string;
      title?: string;
      phone?: string;
      email?: string;
      idCard?: string;
      mst?: string;
      hireDate?: string;
      note?: string;
      workState?: string;
      status?: 'active' | 'inactive';
      luongCB?: number;
      luongBH?: number;
      pcChiuThue?: number;
      pcKhongThue?: number;
      soNPT?: number;
      nganHang?: string;
      stk?: string;
    },
  ) {
    const [existing] = await this.pool.execute<EmployeeRow[]>(
      `SELECT employee_code AS MaNhanVien, machine_user_id AS MaChamCong, department_code AS MaPhongBan FROM employees WHERE employee_code = ? LIMIT 1`,
      [employeeCode],
    );
    if (existing.length === 0) {
      throw new NotFoundException(`Không tìm thấy nhân viên có mã ${employeeCode}`);
    }

    let companyCode: string | null = null;
    let departmentCode: string | null = null;
    let departmentName: string | null = null;
    const updateOrganization = dto.companyCode !== undefined || dto.departmentCode !== undefined;
    if (updateOrganization) {
      if (!dto.departmentCode && existing[0].MaPhongBan) {
        throw new BadRequestException('Vui lòng chọn phòng ban của công ty đích.');
      }
      const organization = await this.resolveEmployeeOrganization(dto.companyCode, dto.departmentCode);
      companyCode = organization.companyCode;
      departmentCode = organization.departmentCode;
      departmentName = organization.departmentName;
    } else if (dto.departmentName) {
      departmentCode = await this.resolveDepartment(undefined, dto.departmentName);
    }

    let isInactive: boolean | undefined = dto.status ? dto.status === 'inactive' : undefined;
    let isProbation: number | null = null;
    if (dto.workState) {
      if (dto.workState === 'Nghỉ việc') {
        isInactive = true;
        isProbation = 0;
      } else if (dto.workState === 'Thử việc') {
        isInactive = false;
        isProbation = 1;
      } else {
        isInactive = false;
        isProbation = 0;
      }
    }

    const genderNum = dto.gender ? (dto.gender === 'Nữ' ? 0 : 1) : null;
    const unifiedDepartment = departmentName ? await this.hasUnifiedDepartmentColumn() : false;

    await this.pool.execute(
      `
        UPDATE employees
        SET full_name = COALESCE(?, full_name),
            gender_code = COALESCE(?, gender_code),
            birth_date = COALESCE(?, birth_date),
            ${updateOrganization ? 'company_code = ?,' : ''}
            department_code = COALESCE(?, department_code),
            ${unifiedDepartment ? 'department = ?,' : ''}
            job_title = COALESCE(?, job_title),
            phone = COALESCE(?, phone),
            Email = COALESCE(?, Email),
            national_id = COALESCE(?, national_id),
            hire_date = COALESCE(?, hire_date),
            notes = ?,
            is_inactive = COALESCE(?, is_inactive),
            is_enabled = COALESCE(?, is_enabled),
            is_new_employee = COALESCE(?, is_new_employee)
        WHERE employee_code = ?
      `,
      [
        dto.employeeName?.trim() || null,
        genderNum,
        dto.birthDate || null,
        ...(updateOrganization ? [companyCode] : []),
        departmentCode || null,
        ...(unifiedDepartment ? [departmentName] : []),
        dto.title?.trim() ?? null,
        dto.phone?.trim() ?? null,
        dto.email?.trim() ?? null,
        dto.idCard?.trim() ?? null,
        dto.hireDate || null,
        dto.note?.trim() || null,
        isInactive === undefined ? null : isInactive ? 1 : 0,
        isInactive === undefined ? null : isInactive ? 'False' : 'True',
        isProbation,
        employeeCode,
      ],
    );

    if (
      dto.luongCB != null ||
      dto.luongBH != null ||
      dto.pcChiuThue != null ||
      dto.pcKhongThue != null ||
      dto.soNPT != null ||
      dto.mst !== undefined ||
      dto.idCard !== undefined ||
      dto.nganHang !== undefined ||
      dto.stk !== undefined
    ) {
      await this.pool.execute(
        `
          INSERT INTO att_payroll_salaries
            (employeeCode, luongCB, luongBH, pcChiuThue, pcKhongThue, soNPT, mst, cccd, nganHang, stk)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            luongCB = VALUES(luongCB),
            luongBH = VALUES(luongBH),
            pcChiuThue = VALUES(pcChiuThue),
            pcKhongThue = VALUES(pcKhongThue),
            soNPT = VALUES(soNPT),
            mst = VALUES(mst),
            cccd = VALUES(cccd),
            nganHang = VALUES(nganHang),
            stk = VALUES(stk)
        `,
        [
          employeeCode,
          Number(dto.luongCB ?? 0),
          Number(dto.luongBH ?? 0),
          Number(dto.pcChiuThue ?? 0),
          Number(dto.pcKhongThue ?? 730000),
          Number(dto.soNPT ?? 0),
          dto.mst?.trim() || null,
          dto.idCard?.trim() || null,
          dto.nganHang?.trim() || null,
          dto.stk?.trim() || null,
        ],
      );
    }

    return this.getEmployeeByCode(employeeCode);
  }

  async getNextMachineUserId(): Promise<{ nextId: number }> {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT MAX(machine_user_id) AS maxId FROM employees`,
    );
    const maxId = Number(rows[0]?.maxId ?? 0);
    return { nextId: maxId + 1 };
  }

  async updateMachineUserId(dto: {
    employeeCode: string;
    newMachineUserId: number;
    newMachineName?: string;
  }) {
    if (!Number.isInteger(dto.newMachineUserId) || dto.newMachineUserId === 0) {
      throw new BadRequestException('Mã máy chấm công phải là số nguyên khác 0 (có thể nhập số dương hoặc số âm).');
    }

    // 1. Kiểm tra mã mới đã bị nhân viên nào khác dùng chưa
    const [conflict] = await this.pool.execute<EmployeeRow[]>(
      `SELECT employee_code AS MaNhanVien, full_name AS TenNhanVien, machine_user_id AS MaChamCong, is_inactive AS NghiViecTamThoi, is_enabled AS UserEnable
       FROM employees
       WHERE machine_user_id = ? AND employee_code <> ?
       LIMIT 1`,
      [dto.newMachineUserId, dto.employeeCode],
    );

    if (conflict.length > 0) {
      const holder = conflict[0];
      const isHolderInactive =
        Number(holder.NghiViecTamThoi) === 1 ||
        String(holder.UserEnable || '').toLowerCase() === 'false';

      if (!isHolderInactive) {
        throw new ConflictException(
          `Mã máy #${dto.newMachineUserId} đang được gắn cho nhân viên đang làm việc ${holder.TenNhanVien} (${holder.MaNhanVien}). Vui lòng chọn mã khác!`,
        );
      }

      // Nhân viên giữ mã cũ đã nghỉ việc -> giải phóng mã bằng cách chuyển người nghỉ việc sang mã âm duy nhất
      const [[minRow]] = await this.pool.execute<RowDataPacket[]>(
        `SELECT COALESCE(MIN(machine_user_id), 0) AS minMcc FROM employees`,
      );
      const releasedMcc = Math.min(0, Number(minRow?.minMcc ?? 0)) - 1;

      await this.pool.execute(
        `UPDATE employees SET machine_user_id = ? WHERE employee_code = ?`,
        [releasedMcc, holder.MaNhanVien],
      );
      await this.pool.execute(
        `UPDATE attendance_logs SET machine_user_id = ? WHERE machine_user_id = ?`,
        [releasedMcc, dto.newMachineUserId],
      );
      await this.pool.execute(
        `UPDATE ApprovedRequests SET machineUserId = ? WHERE machineUserId = ?`,
        [releasedMcc, dto.newMachineUserId],
      );
      this.logger.log(
        `Released MaChamCong #${dto.newMachineUserId} from resigned employee ${holder.MaNhanVien} -> #${releasedMcc}`,
      );
    }

    // 2. Cập nhật mã máy cho nhân viên
    const [oldEmp] = await this.pool.execute<EmployeeRow[]>(
      `SELECT machine_user_id AS MaChamCong, full_name AS TenNhanVien FROM employees WHERE employee_code = ? LIMIT 1`,
      [dto.employeeCode],
    );

    if (oldEmp.length === 0) {
      throw new NotFoundException(`Không tìm thấy nhân viên có mã ${dto.employeeCode}`);
    }

    const oldMachineUserId = oldEmp[0].MaChamCong;

    await this.pool.execute(
      `UPDATE employees 
       SET machine_user_id = ?, 
           machine_name = COALESCE(?, machine_name)
       WHERE employee_code = ?`,
      [dto.newMachineUserId, dto.newMachineName || null, dto.employeeCode],
    );

    // Cập nhật cả các bản ghi quẹt thẻ cũ (nếu có) từ mã cũ sang mã mới
    if (oldMachineUserId && oldMachineUserId !== dto.newMachineUserId) {
      await this.pool.execute(
        `UPDATE attendance_logs SET machine_user_id = ? WHERE machine_user_id = ?`,
        [dto.newMachineUserId, oldMachineUserId],
      );
      await this.pool.execute(
        `UPDATE ApprovedRequests SET machineUserId = ? WHERE machineUserId = ?`,
        [dto.newMachineUserId, oldMachineUserId],
      );
    }

    this.logger.log(
      `Updated machineUserId for ${dto.employeeCode}: ${oldMachineUserId} -> ${dto.newMachineUserId}`,
    );

    return {
      success: true,
      employeeCode: dto.employeeCode,
      oldMachineUserId,
      newMachineUserId: dto.newMachineUserId,
    };
  }

  private async resolveDepartment(
    deptCode?: string,
    deptName?: string,
  ): Promise<string | null> {
    const code = (deptCode || '').trim();
    const name = (deptName || deptCode || '').trim();

    if (!code && !name) {
      return null;
    }

    // Check if department exists by code or case-insensitive trimmed name
    const [existing] = await this.pool.execute<DepartmentRow[]>(
      `
        SELECT department_code AS MaPhongBan, name AS TenPhongBan
        FROM departments
        WHERE (? != '' AND department_code = ?)
           OR LOWER(TRIM(name)) = LOWER(TRIM(?))
        LIMIT 1
      `,
      [code, code, name],
    );

    if (existing.length > 0) {
      return existing[0].MaPhongBan;
    }

    // Create new department code if not given (ensure max 7 chars for char(7))
    const newCode = (code || `PB${Math.floor(Math.random() * 90000 + 10000)}`).slice(0, 7);

    await this.pool.execute(
      `
        INSERT INTO departments (department_code, company_code, area_code, name, piecework_amount)
        VALUES (?, 'CT00001', 'KV00001', ?, 0)
      `,
      [newCode, name || newCode],
    );

    this.logger.log(`Created new department: ${newCode} - ${name}`);
    return newCode;
  }

  async listCompanies() {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT company_code AS companyCode, name AS companyName FROM companies ORDER BY name, company_code`,
    );
    return rows;
  }

  async listDepartments() {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT department_code AS departmentCode, name AS departmentName, company_code AS companyCode
       FROM departments
       ORDER BY name ASC`,
    );
    return rows;
  }

  async saveCompany(rawCode: string | undefined, rawName: string | undefined, create: boolean) {
    const companyCode = this.organizationCode(rawCode, 'Mã công ty');
    const companyName = this.organizationName(rawName, 'Tên công ty');
    if (create) {
      await this.insertOrganizationRow('INSERT INTO companies (company_code, name) VALUES (?, ?)', [companyCode, companyName]);
    } else {
      const [updated] = await this.pool.execute<ResultSetHeader>(
        'UPDATE companies SET name = ? WHERE company_code = ?', [companyName, companyCode],
      );
      if (!updated.affectedRows) throw new NotFoundException('Công ty không tồn tại.');
    }
    return { companyCode, companyName };
  }

  async createOrganizationDepartment(rawCode?: string, rawName?: string, rawCompanyCode?: string) {
    const departmentCode = this.organizationCode(rawCode, 'Mã phòng ban');
    const departmentName = this.organizationName(rawName, 'Tên phòng ban');
    const companyCode = this.organizationCode(rawCompanyCode, 'Mã công ty');
    await this.resolveEmployeeOrganization(companyCode);
    const [matches] = await this.pool.execute<RowDataPacket[]>(
      'SELECT department_code AS MaPhongBan FROM departments WHERE name = ? LIMIT 1', [departmentName],
    );
    if (matches.length) throw new ConflictException('Tên phòng ban đã tồn tại trong danh mục dùng chung.');
    await this.insertOrganizationRow(
      'INSERT INTO departments (department_code, name, company_code) VALUES (?, ?, ?)',
      [departmentCode, departmentName, companyCode],
    );
    return { departmentCode, departmentName, companyCode };
  }

  async assignDepartmentCompany(rawCode?: string, rawCompanyCode?: string) {
    const departmentCode = this.organizationCode(rawCode, 'Mã phòng ban');
    const companyCode = this.organizationCode(rawCompanyCode, 'Mã công ty');
    await this.resolveEmployeeOrganization(companyCode);
    const [updated] = await this.pool.execute<ResultSetHeader>(
      'UPDATE departments SET company_code = ? WHERE department_code = ? AND (company_code IS NULL OR company_code = ?)',
      [companyCode, departmentCode, companyCode],
    );
    if (!updated.affectedRows) {
      throw new ConflictException('Phòng ban không tồn tại hoặc đã thuộc một công ty khác.');
    }
    return { departmentCode, companyCode };
  }

  private organizationCode(value: string | undefined, field: string) {
    const code = typeof value === 'string' ? value.trim() : '';
    if (!/^[A-Za-z0-9_-]{1,7}$/.test(code)) {
      throw new BadRequestException(`${field} phải có từ 1 đến 7 ký tự gồm chữ, số, dấu gạch ngang hoặc gạch dưới.`);
    }
    return code;
  }

  private organizationName(value: string | undefined, field: string) {
    const name = typeof value === 'string' ? value.trim() : '';
    if (!name || name.length > 50) throw new BadRequestException(`${field} phải có từ 1 đến 50 ký tự.`);
    return name;
  }

  private async insertOrganizationRow(sql: string, values: string[]) {
    try {
      await this.pool.execute(sql, values);
    } catch (error) {
      if (error?.code === 'ER_DUP_ENTRY') throw new ConflictException('Mã hoặc tên tổ chức đã tồn tại.');
      throw error;
    }
  }

  private async hasUnifiedDepartmentColumn() {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT 1 FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'nhanvien' AND COLUMN_NAME = 'department' LIMIT 1`,
    );
    return rows.length > 0;
  }

  private async resolveEmployeeOrganization(company?: string, department?: string) {
    if ((company != null && typeof company !== 'string') || (department != null && typeof department !== 'string')) {
      throw new BadRequestException('Mã công ty và mã phòng ban phải là chuỗi.');
    }
    const companyCode = company?.trim() || null;
    const departmentCode = department?.trim() || null;
    if (!companyCode) {
      if (departmentCode) throw new BadRequestException('Vui lòng chọn công ty trước khi chọn phòng ban.');
      return { companyCode, departmentCode, departmentName: null };
    }

    const [matches] = await this.pool.execute<RowDataPacket[]>(
      `SELECT ct.company_code AS companyCode, pb.department_code AS departmentCode, pb.name AS departmentName
       FROM companies ct
       LEFT JOIN departments pb ON pb.company_code = ct.company_code AND pb.department_code = ?
       WHERE ct.company_code = ? LIMIT 1`,
      [departmentCode, companyCode],
    );
    if (!matches.length) throw new BadRequestException('Công ty không tồn tại.');
    if (departmentCode && !matches[0].departmentCode) {
      throw new BadRequestException('Phòng ban không thuộc công ty đã chọn.');
    }
    return { companyCode: String(matches[0].companyCode), departmentCode: matches[0].departmentCode as string | null, departmentName: matches[0].departmentName as string | null };
  }

  getHrmConfig() {
    return {
      baseUrl: this.configService.get<string>('HRM_API_BASE_URL', ''),
      employeesPath: this.configService.get<string>(
        'HRM_API_EMPLOYEES_PATH',
        '/employees',
      ),
      hasToken: Boolean(this.configService.get<string>('HRM_API_TOKEN', '')),
    };
  }

  async pullEmployeesFromHrm(options?: {
    customUrl?: string;
    customToken?: string;
  }) {
    const rawBaseUrl =
      options?.customUrl ||
      this.configService.get<string>('HRM_API_BASE_URL', '');
    const baseUrl = (rawBaseUrl || '').trim();

    if (!baseUrl) {
      return {
        success: false,
        message:
          'Chưa cấu hình HRM_API_BASE_URL trong .env hoặc chưa nhập URL. Vui lòng cung cấp URL API của hệ thống HRM.',
        totalFetched: 0,
        insertedCount: 0,
        updatedCount: 0,
      };
    }

    const path = this.configService.get<string>(
      'HRM_API_EMPLOYEES_PATH',
      '/employees',
    );
    const token =
      options?.customToken || this.configService.get<string>('HRM_API_TOKEN', '');

    const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const url = `${cleanBase}${cleanPath}`;

    this.logger.log(`Pulling employees from HRM: ${url}`);

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    let rawData: any;
    try {
      const res = await fetch(url, { headers, signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) {
        throw new Error(`HTTP Error ${res.status}: ${res.statusText}`);
      }
      rawData = await res.json();
    } catch (err: any) {
      clearTimeout(timeout);
      this.logger.error(`Failed to pull employees from ${url}: ${err.message}`);
      return {
        success: false,
        message: `Lỗi kết nối tới hệ thống HRM (${url}): ${err.message}`,
        totalFetched: 0,
        insertedCount: 0,
        updatedCount: 0,
        sourceUrl: url,
      };
    }

    let items: any[] = [];
    if (Array.isArray(rawData)) {
      items = rawData;
    } else if (Array.isArray(rawData?.data)) {
      items = rawData.data;
    } else if (Array.isArray(rawData?.employees)) {
      items = rawData.employees;
    } else if (Array.isArray(rawData?.items)) {
      items = rawData.items;
    }

    const employeesDto: SyncHrmEmployeeDto[] = items.map((item) => {
      const extra = this.extractFullUserFields(item);
      return {
        employeeCode: String(
          item.employeeCode || item.code || item.username || item.MaNhanVien || '',
        ).trim(),
        employeeName: String(
          item.employeeName || item.fullName || item.name || item.TenNhanVien || 'Không rõ',
        ).trim(),
        machineUserId: extra.machineUserId || 0,
        machineName: item.machineName || item.TenChamCong,
        departmentCode: extra.departmentCode || undefined,
        departmentName: extra.departmentName || undefined,
        title: extra.title || undefined,
        email: extra.email || undefined,
        phone: extra.phone || undefined,
        gender: extra.gender || undefined,
        birthDate: extra.birthDate || undefined,
        idCard: extra.idCard || undefined,
        mst: extra.mst || undefined,
        hireDate: extra.hireDate || undefined,
        nganHang: extra.nganHang || undefined,
        stk: extra.stk || undefined,
        status: item.status || (item.isActive === false ? 'inactive' : 'active'),
        action: item.action || 'upsert',
      };
    });

    const validDtos = employeesDto.filter(
      (e) => e.machineUserId > 0 && e.employeeCode.trim() !== '',
    );
    const syncResult = await this.syncBatch(validDtos);

    return {
      success: true,
      message: `Đã gọi API sang HRM kéo thành công ${items.length} nhân sự (Hợp lệ: ${validDtos.length}, Đã đồng bộ vào cơ sở dữ liệu chấm công).`,
      totalFetched: items.length,
      ...syncResult,
      sourceUrl: url,
    };
  }

  // =========================================================================
  // ĐỒNG BỘ NHÂN SỰ TỪ DKPHARMA APP API (https://server.dkpharma.io.vn)
  // Quy tắc khớp 1-1: user.username === NHANVIEN.MaNhanVien
  // =========================================================================
  private async fetchDkpharmaUsers(options?: {
    baseUrl?: string;
    username?: string;
    password?: string;
    token?: string;
    appId?: string | number;
  }) {
    const rawBase =
      options?.baseUrl?.trim() ||
      this.configService.get<string>('HRM_API_BASE_URL', '') ||
      'https://server.dkpharma.io.vn';
    const baseUrl = rawBase.replace(/\/+$/, '');

    let bearerToken =
      options?.token?.trim() ||
      this.configService.get<string>('HRM_API_TOKEN', '')?.trim() ||
      '';

    if (options?.username?.trim() && options?.password) {
      const loginRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          username: options.username.trim(),
          password: options.password,
        }),
      });
      if (!loginRes.ok) {
        const errText = await loginRes.text().catch(() => '');
        throw new Error(`Đăng nhập DKPharma App thất bại (${loginRes.status}): ${errText || loginRes.statusText}`);
      }
      const loginJson: any = await loginRes.json();
      bearerToken =
        loginJson?.access_token ||
        loginJson?.accessToken ||
        loginJson?.token ||
        loginJson?.data?.access_token ||
        loginJson?.data?.accessToken ||
        loginJson?.data?.token ||
        '';
      if (!bearerToken) {
        throw new Error('Đăng nhập thành công nhưng không nhận được Access Token từ API DKPharma.');
      }
    }

    if (!bearerToken) {
      throw new Error(
        'Vui lòng nhập tài khoản DKPharma (Username & Password) hoặc Bearer Token để kết nối API.',
      );
    }

    const endpoints = options?.appId
      ? [`${baseUrl}/applications/${options.appId}/users`]
      : [`${baseUrl}/users/with-deleted`, `${baseUrl}/users`];

    let usersList: any[] | null = null;
    let usedUrl = endpoints[0];
    let lastError = '';

    for (const url of endpoints) {
      usedUrl = url;
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${bearerToken}`,
        },
      });
      if (res.ok) {
        const raw: any = await res.json();
        if (Array.isArray(raw)) usersList = raw;
        else if (Array.isArray(raw?.data)) usersList = raw.data;
        else if (Array.isArray(raw?.items)) usersList = raw.items;
        else if (Array.isArray(raw?.users)) usersList = raw.users;
        break;
      } else {
        lastError = `HTTP ${res.status}: ${res.statusText}`;
      }
    }

    if (!usersList) {
      throw new Error(`Không thể kéo danh sách nhân sự từ ${usedUrl} (${lastError})`);
    }

    return { users: usersList, sourceUrl: usedUrl };
  }

  private normalizeDateYmd(val: any): string | null {
    if (!val) return null;
    const raw = String(val).trim();
    if (!raw) return null;
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
    const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmy) {
      return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return null;
  }

  private normalizeGender(val: any): 'Nam' | 'Nữ' | null {
    if (val === 0 || val === '0') return 'Nữ';
    if (val === 1 || val === '1') return 'Nam';
    if (!val) return null;
    const s = String(val).trim().toLowerCase();
    if (['nữ', 'nu', 'female', 'f'].includes(s)) return 'Nữ';
    if (['nam', 'male', 'm'].includes(s)) return 'Nam';
    return null;
  }

  private extractDepartmentInfo(u: any): { departmentCode: string | null; departmentName: string | null } {
    const deptObj =
      (u?.department && typeof u.department === 'object' ? u.department : null) ||
      (u?.phongBan && typeof u.phongBan === 'object' ? u.phongBan : null) ||
      (u?.boPhan && typeof u.boPhan === 'object' ? u.boPhan : null);

    const departmentCode =
      u?.departmentCode ||
      u?.department_code ||
      u?.MaPhongBan ||
      deptObj?.code ||
      deptObj?.departmentCode ||
      deptObj?.MaPhongBan ||
      null;

    const rawName =
      u?.departmentName ||
      u?.department_name ||
      u?.TenPhongBan ||
      u?.deptName ||
      (typeof u?.department === 'string' ? u.department : null) ||
      (typeof u?.phongBan === 'string' ? u.phongBan : null) ||
      (typeof u?.boPhan === 'string' ? u.boPhan : null) ||
      deptObj?.name ||
      deptObj?.title ||
      deptObj?.departmentName ||
      deptObj?.TenPhongBan ||
      u?.office ||
      null;

    return {
      departmentCode: departmentCode ? String(departmentCode).trim() : null,
      departmentName: rawName ? String(rawName).trim() : null,
    };
  }

  private extractFullUserFields(u: any) {
    const { departmentCode, departmentName } = this.extractDepartmentInfo(u);
    const titleRaw =
      u?.position ||
      u?.positionName ||
      u?.title ||
      u?.jobTitle ||
      u?.chucVu ||
      u?.ChucVu ||
      (typeof u?.role === 'string' ? u.role : u?.role?.name) ||
      null;
    const bankObj = u?.bank && typeof u.bank === 'object' ? u.bank : null;

    return {
      departmentCode,
      departmentName,
      title: titleRaw ? String(titleRaw).trim() : null,
      email: (u?.email || u?.workEmail || u?.Email || null)
        ? String(u.email || u.workEmail || u.Email).trim()
        : null,
      phone: (u?.phone || u?.phoneNumber || u?.mobile || u?.sdt || u?.DienThoaiLienHe || null)
        ? String(u.phone || u.phoneNumber || u.mobile || u.sdt || u.DienThoaiLienHe).trim()
        : null,
      gender: this.normalizeGender(u?.gender ?? u?.gioiTinh ?? u?.GioiTinh ?? u?.sex),
      birthDate: this.normalizeDateYmd(u?.birthDate || u?.dob || u?.dateOfBirth || u?.ngaySinh || u?.NgaySinh || u?.birthday),
      idCard: (u?.idCard || u?.cccd || u?.cmnd || u?.CMND || u?.identityNumber || u?.citizenId || null)
        ? String(u.idCard || u.cccd || u.cmnd || u.CMND || u.identityNumber || u.citizenId).trim()
        : null,
      mst: (u?.mst || u?.taxCode || u?.maSoThue || null)
        ? String(u.mst || u.taxCode || u.maSoThue).trim()
        : null,
      hireDate: this.normalizeDateYmd(u?.hireDate || u?.startDate || u?.joinDate || u?.ngayVaoLam || u?.NgayVaoLamViec),
      nganHang: (u?.nganHang || u?.bankName || bankObj?.name || null)
        ? String(u.nganHang || u.bankName || bankObj?.name).trim()
        : null,
      stk: (u?.stk || u?.bankAccount || u?.accountNumber || bankObj?.accountNumber || null)
        ? String(u.stk || u.bankAccount || u.accountNumber || bankObj?.accountNumber).trim()
        : null,
      machineUserId: Number(u?.machineUserId || u?.machineCode || u?.attendanceCode || u?.MaChamCong || 0) || null,
    };
  }

  private async upsertSalaryMetaFromSync(
    employeeCode: string,
    fields: { idCard?: string | null; mst?: string | null; nganHang?: string | null; stk?: string | null },
  ) {
    if (!fields.idCard && !fields.mst && !fields.nganHang && !fields.stk) return;
    try {
      await this.pool.execute(
        `INSERT INTO att_payroll_salaries (employeeCode, cccd, mst, nganHang, stk)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           cccd = COALESCE(NULLIF(?, ''), cccd),
           mst = COALESCE(NULLIF(?, ''), mst),
           nganHang = COALESCE(NULLIF(?, ''), nganHang),
           stk = COALESCE(NULLIF(?, ''), stk)`,
        [
          employeeCode,
          fields.idCard || '',
          fields.mst || '',
          fields.nganHang || '',
          fields.stk || '',
          fields.idCard || '',
          fields.mst || '',
          fields.nganHang || '',
          fields.stk || '',
        ],
      );
    } catch {
      // Bỏ qua nếu bảng att_payroll_salaries chưa được khởi tạo
    }
  }

  async previewDkpharmaSync(options?: {
    baseUrl?: string;
    username?: string;
    password?: string;
    token?: string;
    appId?: string | number;
  }) {
    const { users, sourceUrl } = await this.fetchDkpharmaUsers(options);

    const [existingRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT nv.employee_code AS MaNhanVien, nv.full_name AS TenNhanVien, nv.machine_user_id AS MaChamCong, nv.job_title AS ChucVu, nv.Email,
              pb.name AS departmentName,
              CASE WHEN nv.is_inactive = 1 OR nv.is_enabled = 'False' THEN 'inactive' ELSE 'active' END AS status
       FROM employees nv
       LEFT JOIN departments pb ON pb.department_code = nv.department_code`,
    );
    const existingMap = new Map<string, RowDataPacket>();
    const existingNoZeroMap = new Map<string, RowDataPacket>();
    const existingByMcc = new Map<number, RowDataPacket>();
    const nameBuckets = new Map<string, RowDataPacket[]>();
    for (const r of existingRows) {
      if (r.MaNhanVien) {
        const key = String(r.MaNhanVien).trim().toLowerCase();
        existingMap.set(key, r);
        const noZero = key.replace(/^0+/, '') || '0';
        if (!existingNoZeroMap.has(noZero)) existingNoZeroMap.set(noZero, r);
      }
      const mcc = Number(r.MaChamCong || 0);
      if (mcc > 0) existingByMcc.set(mcc, r);
      const normName = removeVietnameseTones(String(r.TenNhanVien || '')).trim().toLowerCase();
      if (normName && !normName.startsWith('nv #')) {
        const list = nameBuckets.get(normName) || [];
        list.push(r);
        nameBuckets.set(normName, list);
      }
    }
    const existingByUniqueName = new Map<string, RowDataPacket>();
    for (const [k, list] of nameBuckets.entries()) {
      if (list.length === 1) existingByUniqueName.set(k, list[0]);
    }

    const items = users
      .filter((u) => {
        const rawCode = u?.username || u?.employeeCode || u?.code;
        return rawCode && String(rawCode).trim() !== '';
      })
      .map((u) => {
        const code = String(u.username || u.employeeCode || u.code || '').trim();
        const codeNoZero = code.toLowerCase().replace(/^0+/, '') || '0';
        const name = String(u.name || u.fullName || u.employeeName || code).trim();
        const extra = this.extractFullUserFields(u);
        const isDkActive =
          String(u.status || 'active').toLowerCase() === 'active' && !u.deleted_at && !u.deletedAt;
        const normName = removeVietnameseTones(name).trim().toLowerCase();
        const existing =
          existingMap.get(code.toLowerCase()) ||
          existingNoZeroMap.get(codeNoZero) ||
          (extra.machineUserId ? existingByMcc.get(extra.machineUserId) : undefined) ||
          existingByUniqueName.get(normName);

        let action: 'UPDATE' | 'INSERT' | 'DEACTIVATE' | 'SKIP' = 'INSERT';
        if (existing) {
          action = isDkActive ? 'UPDATE' : 'DEACTIVATE';
        } else {
          action = isDkActive ? 'INSERT' : 'SKIP';
        }

        return {
          dkpharmaId: u.id,
          employeeCode: code,
          employeeName: name,
          email: extra.email,
          phone: extra.phone,
          departmentCode: extra.departmentCode,
          departmentName: extra.departmentName,
          title: extra.title,
          gender: extra.gender,
          birthDate: extra.birthDate,
          idCard: extra.idCard,
          mst: extra.mst,
          hireDate: extra.hireDate,
          nganHang: extra.nganHang,
          stk: extra.stk,
          machineUserId: extra.machineUserId,
          dkpharmaStatus: isDkActive ? 'active' : 'inactive',
          existingEmployeeCode: existing ? String(existing.MaNhanVien).trim() : null,
          existingMachineUserId: existing ? Number(existing.MaChamCong || 0) : null,
          existingDepartment: existing?.departmentName || null,
          existingStatus: existing?.status || null,
          action,
        };
      });

    return {
      sourceUrl,
      totalFetched: users.length,
      counts: {
        update: items.filter((i) => i.action === 'UPDATE').length,
        insert: items.filter((i) => i.action === 'INSERT').length,
        deactivate: items.filter((i) => i.action === 'DEACTIVATE').length,
        skip: items.filter((i) => i.action === 'SKIP').length,
      },
      items,
    };
  }

  async applyDkpharmaSync(
    items: Array<{
      employeeCode: string;
      employeeName: string;
      email?: string | null;
      phone?: string | null;
      departmentCode?: string | null;
      departmentName?: string | null;
      title?: string | null;
      gender?: string | null;
      birthDate?: string | null;
      idCard?: string | null;
      mst?: string | null;
      hireDate?: string | null;
      nganHang?: string | null;
      stk?: string | null;
      machineUserId?: number | null;
      existingEmployeeCode?: string | null;
      existingMachineUserId?: number | null;
      action: 'UPDATE' | 'INSERT' | 'DEACTIVATE' | 'SKIP';
    }>,
  ) {
    let updatedCount = 0;
    let insertedCount = 0;
    let deactivatedCount = 0;

    const [[minMccRow]] = await this.pool.execute<RowDataPacket[]>(
      `SELECT COALESCE(MIN(machine_user_id), 0) AS minMcc FROM employees`,
    );
    let nextTempMcc = Math.min(0, Number(minMccRow?.minMcc ?? 0)) - 1;

    for (const item of items) {
      const code = String(item.employeeCode || '').trim();
      const lookupCode = String(item.existingEmployeeCode || code).trim();
      if (!code) continue;

      let departmentCode: string | null = null;
      if (item.departmentCode?.trim() || item.departmentName?.trim()) {
        departmentCode = await this.resolveDepartment(
          item.departmentCode?.trim() || undefined,
          item.departmentName?.trim() || undefined,
        );
      }

      if (item.action === 'SKIP') continue;

      if (item.action === 'DEACTIVATE') {
        await this.pool.execute(
          `UPDATE employees
           SET is_inactive = 1,
               is_enabled = 'False',
               department_code = COALESCE(?, department_code)
           WHERE employee_code = ?`,
          [departmentCode, lookupCode],
        );
        deactivatedCount++;
        continue;
      }

      const machineName = removeVietnameseTones(item.employeeName || code);
      const genderNum =
        item.gender === 'Nữ' ? 0 : item.gender === 'Nam' ? 1 : null;
      const machineIdVal =
        item.machineUserId && Number(item.machineUserId) > 0 ? Number(item.machineUserId) : null;

      if (item.action === 'UPDATE') {
        // Lấy mã NV theo mã HRM (nếu chưa bị trùng), còn Mã chấm công giữ nguyên
        let targetCode = code;
        if (lookupCode !== code) {
          const [conflict] = await this.pool.execute<RowDataPacket[]>(
            `SELECT employee_code AS MaNhanVien FROM employees WHERE employee_code = ? LIMIT 1`,
            [code],
          );
          if (conflict.length > 0) targetCode = lookupCode;
        }

        await this.pool.execute(
          `UPDATE employees
           SET employee_code = ?,
               full_name = ?,
               machine_name = COALESCE(NULLIF(machine_name, ''), ?),
               machine_user_id = CASE WHEN COALESCE(machine_user_id, 0) <= 0 AND ? IS NOT NULL THEN ? ELSE machine_user_id END,
               Email = COALESCE(?, Email),
               phone = COALESCE(?, phone),
               job_title = COALESCE(?, job_title),
               department_code = COALESCE(?, department_code),
               gender_code = COALESCE(?, gender_code),
               birth_date = COALESCE(?, birth_date),
               national_id = COALESCE(?, national_id),
               hire_date = COALESCE(?, hire_date),
               is_inactive = 0,
               is_enabled = 'True'
           WHERE employee_code = ?`,
          [
            targetCode,
            item.employeeName,
            machineName,
            machineIdVal,
            machineIdVal,
            item.email || null,
            item.phone || null,
            item.title || null,
            departmentCode,
            genderNum,
            item.birthDate || null,
            item.idCard || null,
            item.hireDate || null,
            lookupCode,
          ],
        );
        await this.upsertSalaryMetaFromSync(targetCode, item);
        updatedCount++;
      } else if (item.action === 'INSERT') {
        const insertMcc = machineIdVal ?? nextTempMcc--;
        await this.pool.execute(
          `INSERT INTO employees
             (employee_code, machine_user_id, full_name, machine_name, Email, phone, job_title, department_code, gender_code, birth_date, national_id, hire_date, is_inactive, is_enabled, company_code)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'True', 'CT00001')
           ON DUPLICATE KEY UPDATE
             full_name = VALUES(full_name),
             Email = COALESCE(VALUES(Email), Email),
             phone = COALESCE(VALUES(phone), phone),
             job_title = COALESCE(VALUES(job_title), job_title),
             department_code = COALESCE(VALUES(department_code), department_code),
             gender_code = COALESCE(VALUES(gender_code), gender_code),
             birth_date = COALESCE(VALUES(birth_date), birth_date),
             national_id = COALESCE(VALUES(national_id), national_id),
             hire_date = COALESCE(VALUES(hire_date), hire_date),
             is_inactive = 0,
             is_enabled = 'True'`,
          [
            code,
            insertMcc,
            item.employeeName,
            machineName,
            item.email || null,
            item.phone || null,
            item.title || null,
            departmentCode,
            genderNum,
            item.birthDate || null,
            item.idCard || null,
            item.hireDate || null,
          ],
        );
        await this.upsertSalaryMetaFromSync(code, item);
        insertedCount++;
      }
    }

    // A batch contains employees, while PHONGBAN is shared master data for Attendance and DK Request.
    return {
      success: true,
      updatedCount,
      insertedCount,
      deactivatedCount,
      prunedDepartmentsCount: 0,
      message: `Đồng bộ DKPharma hoàn tất: Cập nhật ${updatedCount}, Thêm mới ${insertedCount}, Nghỉ việc ${deactivatedCount}.`,
    };
  }

  // =========================================================================
  // KÉO NHÂN VIÊN MỚI TỪ MÁY CHẤM CÔNG & LOG QUẸT THẺ (CheckInOut)
  // =========================================================================
  async syncUsersFromDeviceAndLogs(
    deviceUsers: Array<{ machineUserId: number; name: string }>,
    deviceOnline: boolean,
  ) {
    // 1. Lấy tất cả MaChamCong & MaNhanVien hiện có trong NHANVIEN
    const [existingRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT employee_code AS MaNhanVien, machine_user_id AS MaChamCong, full_name AS TenNhanVien, machine_name AS TenChamCong FROM employees`,
    );
    const byMachineId = new Map<number, RowDataPacket>();
    const byEmpCode = new Set<string>();
    for (const r of existingRows) {
      if (r.MaChamCong != null && Number(r.MaChamCong) > 0) {
        byMachineId.set(Number(r.MaChamCong), r);
      }
      if (r.MaNhanVien) {
        byEmpCode.add(String(r.MaNhanVien).trim());
      }
    }

    // 2. Quét thêm các MaChamCong đã có quẹt thẻ trong CheckInOut mà chưa có trong NHANVIEN
    const [logUsers] = await this.pool.execute<RowDataPacket[]>(
      `SELECT DISTINCT machine_user_id AS MaChamCong FROM attendance_logs WHERE machine_user_id IS NOT NULL AND machine_user_id > 0`,
    );

    const candidateMap = new Map<number, string>();
    for (const u of deviceUsers) {
      if (u.machineUserId > 0) {
        candidateMap.set(u.machineUserId, u.name || `NV #${u.machineUserId}`);
      }
    }
    for (const lu of logUsers) {
      const id = Number(lu.MaChamCong);
      if (id > 0 && !candidateMap.has(id)) {
        candidateMap.set(id, `NV máy #${id}`);
      }
    }

    let insertedCount = 0;
    let updatedNameCount = 0;
    const insertedList: Array<{ employeeCode: string; machineUserId: number; employeeName: string }> = [];

    for (const [machineUserId, name] of candidateMap.entries()) {
      const existing = byMachineId.get(machineUserId);
      if (existing) {
        const isRealDeviceName = Boolean(name && !name.startsWith('NV '));
        const curName = String(existing.TenNhanVien || '').trim();
        const curMachineName = String(existing.TenChamCong || '').trim();
        const isPlaceholderName = !curName || curName.startsWith('NV #') || curName.startsWith('NV máy #');
        const isPlaceholderMachineName = !curMachineName || curMachineName.startsWith('NV #') || curMachineName.startsWith('NV máy #');

        if (isRealDeviceName && (isPlaceholderName || isPlaceholderMachineName)) {
          await this.pool.execute(
            `UPDATE employees
             SET full_name = CASE WHEN ? = 1 THEN ? ELSE full_name END,
                 machine_name = CASE WHEN ? = 1 THEN ? ELSE machine_name END
             WHERE machine_user_id = ?`,
            [
              isPlaceholderName ? 1 : 0,
              name,
              isPlaceholderMachineName ? 1 : 0,
              name,
              machineUserId,
            ],
          );
          updatedNameCount++;
        }
        continue;
      }

      // Chưa có trong DB -> Tự động tạo hồ sơ mới
      let empCode = String(machineUserId).padStart(4, '0');
      if (byEmpCode.has(empCode)) {
        empCode = `MCC_${machineUserId}`;
      }
      byEmpCode.add(empCode);

      await this.pool.execute(
        `INSERT INTO employees
           (employee_code, machine_user_id, full_name, machine_name, department_code, is_inactive, is_enabled, company_code)
         VALUES (?, ?, ?, ?, NULL, 0, 'True', 'CT00001')`,
        [empCode, machineUserId, name, name],
      );
      insertedCount++;
      insertedList.push({ employeeCode: empCode, machineUserId, employeeName: name });
    }

    return {
      success: true,
      deviceOnline,
      totalFromDevice: deviceUsers.length,
      totalFromLogs: logUsers.length,
      insertedCount,
      updatedNameCount,
      insertedEmployees: insertedList,
      message: deviceOnline
        ? `Đã quét ${deviceUsers.length} user từ máy chấm công: Thêm mới ${insertedCount} nhân sự, cập nhật tên máy ${updatedNameCount}.`
        : `Máy chấm công đang offline — đã quét từ lịch sử quẹt thẻ: Thêm mới ${insertedCount} nhân sự chưa có hồ sơ.`,
    };
  }
}
