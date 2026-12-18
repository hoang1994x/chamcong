import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { Pool, RowDataPacket } from 'mysql2/promise';
import { MYSQL_POOL } from '../../database/mysql/mysql-pool.module';
import {
  ApprovedRequestRow,
  PendingRequestBadge,
  RequestIntegrationService,
} from '../../request/services/request-integration.service';
import { AttendanceSettingsService } from '../../settings/services/attendance-settings.service';
import {
  ATTENDANCE_ERROR_RULES,
  ATTENDANCE_SYMBOLS,
  detectWorkConfirmCode,
  isPaidLeaveType,
  resolveLeaveSymbol,
  resolveWorkConfirmSymbol,
} from '../constants/attendance-symbols.constants';

type EmployeeRow = RowDataPacket & {
  MaNhanVien: string | null;
  TenNhanVien: string | null;
  MaChamCong: number;
  TenChamCong: string | null;
  MaPhongBan: string | null;
  TenPhongBan: string | null;
};

type CheckInOutRow = RowDataPacket & {
  MaChamCong: number | null;
  GioCham: string;
};

export type DailyRecordItem = {
  stt: number;
  employeeCode: string;
  machineUserId: number;
  employeeName: string;
  machineName: string;
  departmentName: string;
  isWorker?: boolean;
  isSupport?: boolean;
  originalDepartment?: string;
  supportDepartment?: string | null;
  plannedShiftLabel?: string;
  checkIn: string;
  checkOut: string;
  punchCount: number;
  punchTimes: string[];
  status: 'present' | 'absent' | 'leave' | 'confirmed' | 'work_confirm';
  statusCode: string;
  workHours?: number;
  regularHours?: number;
  otHours?: number;
  sundayHours?: number;
  holidayHours?: number;
  adminHours?: number;
  pieceworkHours?: number;
  approvedOtHours?: number;
  requestNote?: string;
  pendingRequests?: PendingRequestBadge[];
};

export type DayMeta = {
  day: number;
  date: string;
  dayOfWeek: string;
  isWeekend: boolean;
  isHoliday?: boolean;
  holidayName?: string;
};

export type EmployeeDaySummary = {
  status:
    | 'present'
    | 'absent'
    | 'weekend'
    | 'future'
    | 'leave'
    | 'leave_half'
    | 'work_confirm';
  date?: string;
  code: string;
  checkIn: string;
  checkOut: string;
  punchCount: number;
  punchTimes: string[];
  workHours: number;
  workUnit?: number;
  regularHours?: number;
  otHours?: number;
  sundayHours?: number;
  holidayHours?: number;
  adminHours?: number;
  pieceworkHours?: number;
  supportDepartment?: string | null;
  plannedShiftLabel?: string;
  workHoursFormatted: string;
  leaveType?: string | null;
  approvedOtHours?: number;
  isAttendanceConfirmed?: boolean;
  isWorkConfirmed?: boolean;
  isOtEdited?: boolean;
  otNote?: string;
  requestNote?: string;
  attendanceError?: string;
  pendingRequests?: PendingRequestBadge[];
};

export type MonthlyRecordItem = {
  stt: number;
  employeeCode: string;
  machineUserId: number;
  employeeName: string;
  departmentName: string;
  isWorker?: boolean;
  isSupportRow?: boolean;
  originalDepartment?: string;
  supportDates?: number[];
  days: Record<number, EmployeeDaySummary>;
  totalDaysWorked: number;
  totalLeaveDays: number;
  totalPaidLeaveDays?: number;
  totalUnpaidLeaveDays?: number;
  totalApprovedOtHours: number;
  totalSundayHours?: number;
  totalHolidayHours?: number;
  totalAdminHours?: number;
  totalPieceworkHours?: number;
  totalRegularHours?: number;
  totalPunches: number;
  totalWorkHours: number;
  averageHoursPerDay: number;
};

@Injectable()
export class AttendanceSummaryService {
  private otTablesReady = false;

  constructor(
    @Inject(MYSQL_POOL) private readonly pool: Pool,
    private readonly requestIntegrationService: RequestIntegrationService,
    private readonly settingsService: AttendanceSettingsService,
  ) {}

  private async ensureOtTables() {
    if (this.otTablesReady) return;
    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS att_ot_overrides (
        id INT AUTO_INCREMENT PRIMARY KEY,
        monthPeriod VARCHAR(7) NOT NULL,
        employeeCode VARCHAR(50) NOT NULL,
        workDate VARCHAR(10) NOT NULL,
        otHours DECIMAL(6,2) NOT NULL DEFAULT 0,
        sundayHours DECIMAL(6,2) NOT NULL DEFAULT 0,
        holidayHours DECIMAL(6,2) NOT NULL DEFAULT 0,
        note VARCHAR(255) NULL,
        updatedBy VARCHAR(100) NULL,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_ot_emp_date (employeeCode, workDate),
        INDEX idx_ot_month (monthPeriod)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS att_ot_month_locks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        monthPeriod VARCHAR(7) NOT NULL,
        departmentName VARCHAR(150) NOT NULL,
        isLocked TINYINT(1) NOT NULL DEFAULT 0,
        lockedBy VARCHAR(100) NULL,
        lockedAt TIMESTAMP NULL,
        UNIQUE KEY uq_ot_lock_month_dept (monthPeriod, departmentName)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    this.otTablesReady = true;
  }

  getCurrentVnDate(): string {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  }

  getCurrentVnMonth(): string {
    return this.getCurrentVnDate().slice(0, 7);
  }

  /**
   * Nhận diện ca thông minh theo giờ quẹt vào (checkIn):
   * Tự động bắt đúng Ca 1 (06-14h), Ca HC (08-17h), Ca 2 (14-22h) theo khoảng cách giờ vào.
   */
  detectSmartShift(
    checkIn: string,
    shifts: any[],
    assignedShift?: any,
  ): any {
    if (assignedShift && assignedShift.code && assignedShift.code !== 'HC') {
      return assignedShift;
    }
    if (!checkIn || !shifts || shifts.length === 0) {
      return (
        assignedShift || {
          code: 'HC',
          name: 'Hành chính',
          startTime: '08:00',
          endTime: '17:00',
          breakStart: '12:00',
          breakEnd: '13:00',
          workHours: 8,
        }
      );
    }
    const parseTimeToMin = (t: string) => {
      const parts = t.split(':').map((v) => Number.parseInt(v, 10));
      return parts[0] * 60 + (parts[1] || 0);
    };

    const inMin = parseTimeToMin(checkIn);

    let bestShift = shifts[0];
    let minScore = 999999;

    for (const s of shifts) {
      if (s.isActive === false) continue;
      const startMin = parseTimeToMin(s.startTime);
      let score = 999999;
      if (inMin <= startMin) {
        const earlyMin = startMin - inMin;
        if (earlyMin <= 120) {
          score = earlyMin; // Đến sớm trong vòng 2 tiếng trước ca
        }
      } else {
        const lateMin = inMin - startMin;
        if (lateMin <= 180) {
          score = lateMin * 1.3; // Đến muộn có hệ số phạt
        }
      }

      if (score < minScore) {
        minScore = score;
        bestShift = s;
      }
    }

    return bestShift || assignedShift;
  }

  /**
   * Tính giờ làm việc theo ca và làm tròn theo block 15 phút (0.25h).
   * - Chặn giờ vào: Đến sớm trước ca tính từ mốc startTime của ca (không tính làm thêm).
   * - Tăng ca: CHỈ TÍNH SAU GIỜ VỀ của ca (sau shift.endTime).
   * - Phân định đối tượng:
   *   + isWorker (Công nhân phân xưởng): Quản đốc kiểm soát, tự động ghi nhận số giờ dôi dư sau ca.
   *   + !isWorker (Kỹ thuật CĐ, văn phòng): OT kiểm soát theo Request, giờ dôi dư sau ca không tự động tính OT.
   */
  calculateShiftWorkAndOtHours(
    checkIn: string,
    checkOut: string,
    shift: {
      code?: string;
      name?: string;
      startTime: string;
      endTime: string;
      breakStart: string | null;
      breakEnd: string | null;
      workHours?: number;
      customBreakMinutes?: number;
    },
    dayTypeOrFlag: boolean | 'NORMAL' | 'SUNDAY' | 'HOLIDAY' = 'NORMAL',
    isWorker: boolean = false,
  ): {
    shiftCode: string;
    shiftName: string;
    totalHours: number;
    regularHours: number;
    otHours: number;
    sundayHours: number;
    holidayHours: number;
    workHoursFormatted: string;
    details: string;
  } {
    const dayType: 'NORMAL' | 'SUNDAY' | 'HOLIDAY' =
      typeof dayTypeOrFlag === 'boolean'
        ? dayTypeOrFlag
          ? 'SUNDAY'
          : 'NORMAL'
        : dayTypeOrFlag;

    const shiftCode = shift.code || 'HC';
    const shiftName = shift.name || shiftCode;

    if (!checkIn || !checkOut || checkIn === checkOut) {
      return {
        shiftCode,
        shiftName,
        totalHours: 4.0,
        regularHours: dayType === 'NORMAL' ? 4.0 : 0,
        otHours: 0,
        sundayHours: dayType === 'SUNDAY' ? 4.0 : 0,
        holidayHours: dayType === 'HOLIDAY' ? 4.0 : 0,
        workHoursFormatted: '4h',
        details: 'Quẹt 1 lần (tính nửa buổi 4h)',
      };
    }

    const parseTimeToSec = (t: string) => {
      const parts = t.split(':').map((v) => Number.parseInt(v, 10));
      return parts[0] * 3600 + parts[1] * 60 + (parts[2] || 0);
    };

    const inSec = parseTimeToSec(checkIn);
    const outSec = parseTimeToSec(checkOut);

    if (outSec <= inSec) {
      return {
        shiftCode,
        shiftName,
        totalHours: 0,
        regularHours: 0,
        otHours: 0,
        sundayHours: 0,
        holidayHours: 0,
        workHoursFormatted: '0h',
        details: 'Giờ ra nhỏ hơn giờ vào',
      };
    }

    const shiftStartSec = parseTimeToSec(shift.startTime || '08:00');
    const shiftEndSec = parseTimeToSec(shift.endTime || '17:00');

    // 1. Chặn giờ vào: Đến sớm trước ca tính từ mốc bắt đầu ca (không tính làm thêm trước ca)
    const effectiveInSec = Math.max(inSec, shiftStartSec);

    // 2. Tính thời gian làm việc chuẩn trong ca (từ effectiveInSec đến min(outSec, shiftEndSec))
    const regularOutSec = Math.min(outSec, shiftEndSec);
    let regularGrossSec = Math.max(0, regularOutSec - effectiveInSec);

    // Trừ giờ nghỉ giữa ca
    const shiftSpanSec = Math.max(0, shiftEndSec - shiftStartSec);
    const targetWorkSec = (shift.workHours ?? Math.max(0, shiftSpanSec / 3600)) * 3600;
    const hasUnpaidBreak = shiftSpanSec > targetWorkSec;

    let deductedBreakSec = 0;
    if (shift.customBreakMinutes && shift.customBreakMinutes > 0) {
      // Ca linh hoạt có khai báo số phút nghỉ giữa ca
      if (regularGrossSec > shift.customBreakMinutes * 60) {
        deductedBreakSec = shift.customBreakMinutes * 60;
        regularGrossSec = Math.max(0, regularGrossSec - deductedBreakSec);
      }
    } else if (hasUnpaidBreak && shift.breakStart && shift.breakEnd) {
      const breakStartSec = parseTimeToSec(shift.breakStart);
      const breakEndSec = parseTimeToSec(shift.breakEnd);

      if (effectiveInSec < breakEndSec && regularOutSec > breakStartSec) {
        const overlapStart = Math.max(effectiveInSec, breakStartSec);
        const overlapEnd = Math.min(regularOutSec, breakEndSec);
        deductedBreakSec = Math.max(0, overlapEnd - overlapStart);
        regularGrossSec = Math.max(0, regularGrossSec - deductedBreakSec);
      }
    }

    const regularMinutes = Math.floor(regularGrossSec / 60);
    const maxShiftHours = shift.workHours ?? Math.max(0, shiftSpanSec / 3600);
    // Giờ chuẩn làm tròn theo block 15p (Floor 15p)
    let regularHours = Math.min(maxShiftHours, Math.floor(regularMinutes / 15) * 0.25);

    // 3. Tăng ca: CHỈ TÍNH THỜI GIAN SAU GIỜ VỀ CỦA CA (sau shiftEndSec)
    const afterShiftSec = Math.max(0, outSec - shiftEndSec);
    const afterShiftMinutes = Math.floor(afterShiftSec / 60);
    const calculatedOtHours = Math.floor(afterShiftMinutes / 15) * 0.25;

    let otHours = 0;
    let sundayHours = 0;
    let holidayHours = 0;

    if (dayType === 'HOLIDAY' || dayType === 'SUNDAY') {
      // Ngày Chủ Nhật hoặc Ngày Lễ: toàn bộ giờ làm thực tế (trừ nghỉ giữa ca nếu có)
      const totalNetSec = Math.max(0, outSec - effectiveInSec - deductedBreakSec);
      const totalNetHours = Math.floor(Math.floor(totalNetSec / 60) / 15) * 0.25;
      regularHours = 0;
      otHours = 0;
      if (dayType === 'HOLIDAY') {
        holidayHours = totalNetHours;
      } else {
        sundayHours = totalNetHours;
      }
    } else {
      // Ngày thường (T2 - T7):
      // Chỉ CÔNG NHÂN PHÂN XƯỞNG (isWorker = true) mới tự động tính OT sau giờ về
      // Khối kỹ thuật CĐ, văn phòng: otHours = 0 (kiểm soát theo Request)
      otHours = isWorker ? calculatedOtHours : 0;
    }

    const totalHours = Math.round((regularHours + otHours + sundayHours + holidayHours) * 100) / 100;
    let workHoursFormatted = `${regularHours}h`;
    if (holidayHours > 0) {
      workHoursFormatted = `${holidayHours}h(Lễ)`;
    } else if (sundayHours > 0) {
      workHoursFormatted = `${sundayHours}h(CN)`;
    } else if (otHours > 0) {
      workHoursFormatted = `${regularHours}h+${otHours}h(OT)`;
    }

    const details = `Ca ${shiftName} (${shift.startTime}-${shift.endTime}): Vào ${checkIn} (tính từ ${shift.startTime}) - Ra ${checkOut}. Chuẩn: ${regularHours}h${otHours > 0 ? `, OT: ${otHours}h` : ''}${sundayHours > 0 ? `, CN: ${sundayHours}h` : ''}${holidayHours > 0 ? `, Lễ: ${holidayHours}h` : ''}`;

    return {
      shiftCode,
      shiftName,
      totalHours,
      regularHours,
      otHours,
      sundayHours,
      holidayHours,
      workHoursFormatted,
      details,
    };
  }

  private resolveShiftFromPlan(
    plan: any | undefined,
    checkIn: string,
    shifts: any[],
    baseShift: any,
  ): { shift: any; isPlannedOff: boolean; plannedShiftLabel?: string } {
    if (plan) {
      if (plan.shiftType === 'OFF') {
        return { shift: baseShift, isPlannedOff: true, plannedShiftLabel: 'Nghỉ phân ca' };
      }
      if (plan.shiftType === 'FLEXIBLE' && plan.customStartTime && plan.customEndTime) {
        const toMin = (t: string) => {
          const [h, m] = t.split(':').map((v) => Number.parseInt(v, 10) || 0);
          return h * 60 + m;
        };
        const breakMin = Number(plan.customBreakMinutes || 0);
        const spanMin = Math.max(0, toMin(plan.customEndTime) - toMin(plan.customStartTime) - breakMin);
        const workHours = Math.round((spanMin / 60) * 100) / 100;
        const flexShift = {
          code: 'LINH_HOAT',
          name: `LH ${plan.customStartTime}-${plan.customEndTime}`,
          startTime: plan.customStartTime,
          endTime: plan.customEndTime,
          breakStart: null,
          breakEnd: null,
          workHours,
          customBreakMinutes: breakMin,
        };
        return {
          shift: flexShift,
          isPlannedOff: false,
          plannedShiftLabel: `Ca linh hoạt (${plan.customStartTime}-${plan.customEndTime})`,
        };
      }
      if (plan.shiftType === 'FIXED' && plan.shiftId) {
        const found = shifts.find((s) => Number(s.id) === Number(plan.shiftId));
        if (found) {
          return {
            shift: found,
            isPlannedOff: false,
            plannedShiftLabel: found.name,
          };
        }
      }
    }
    return {
      shift: this.detectSmartShift(checkIn, shifts, baseShift),
      isPlannedOff: false,
    };
  }

  async getDailySummary(targetDate?: string) {
    const date = targetDate || this.getCurrentVnDate();
    const [employees] = await this.pool.execute<EmployeeRow[]>(
      `
        SELECT
          nv.employee_code AS MaNhanVien,
          nv.machine_user_id AS MaChamCong,
          nv.full_name AS TenNhanVien,
          nv.machine_name AS TenChamCong,
          nv.department_code AS MaPhongBan,
          pb.name AS TenPhongBan
        FROM employees nv
        LEFT JOIN departments pb ON pb.department_code = nv.department_code
        WHERE COALESCE(nv.is_inactive, 0) = 0 AND COALESCE(nv.is_enabled, 'True') <> 'False'
        ORDER BY pb.name, nv.employee_code, nv.machine_user_id
      `,
    );

    const [logs] = await this.pool.execute<CheckInOutRow[]>(
      `
        SELECT machine_user_id AS MaChamCong, punch_time AS GioCham
        FROM attendance_logs
        WHERE punch_time >= ? AND punch_time < ?
        ORDER BY machine_user_id, punch_time
      `,
      [`${date} 00:00:00.000`, `${this.addDays(date, 1)} 00:00:00.000`],
    );

    // Fetch approved & pending requests for this date
    const [requestsMap, pendingRequestsMap] = await Promise.all([
      this.requestIntegrationService.getRequestsMapForRange(
        date,
        this.addDays(date, 1),
      ),
      this.requestIntegrationService.getPendingRequestsMapForRange(date, date),
    ]);

    let shifts: any[] = [];
    let assignments: any[] = [];
    let holidays: any[] = [];
    let dailyPlanMap = new Map<string, any>();
    let defaultShift = {
      startTime: '08:00',
      endTime: '17:00',
      breakStart: '12:00',
      breakEnd: '13:00',
      workHours: 8,
    };
    try {
      shifts = await this.settingsService.listShifts();
      assignments = await this.settingsService.listAssignments();
      holidays = await this.settingsService.listHolidays(Number.parseInt(date.slice(0, 4), 10));
      const dailyPlans = await this.settingsService.listDailyPlans(date, date);
      for (const p of dailyPlans) {
        dailyPlanMap.set(String(p.employeeCode).trim(), p);
      }
      const hc = shifts.find((s) => s.code === 'HC');
      if (hc) defaultShift = hc;
      else if (shifts.length > 0) defaultShift = shifts[0];
    } catch {}

    const isHolidayDay = holidays.some((h) => h.date === date);
    const dayOfWeek = new Date(`${date}T00:00:00+07:00`).getDay();
    const dayType: 'NORMAL' | 'SUNDAY' | 'HOLIDAY' = isHolidayDay
      ? 'HOLIDAY'
      : dayOfWeek === 0
        ? 'SUNDAY'
        : 'NORMAL';

    const workerSet = new Set<string>();
    try {
      const [salRows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT employeeCode, isWorker FROM att_payroll_salaries WHERE isWorker = 1`,
      );
      for (const row of salRows) {
        if (row.employeeCode) workerSet.add(String(row.employeeCode).trim());
      }
    } catch {}

    const logsByEmployee = new Map<number, string[]>();
    for (const log of logs) {
      if (log.MaChamCong === null || log.MaChamCong === undefined) continue;
      const current = logsByEmployee.get(log.MaChamCong) ?? [];
      current.push(this.formatTime(log.GioCham));
      logsByEmployee.set(log.MaChamCong, current);
    }

    const departmentsSet = new Set<string>();
    let attendedCount = 0;
    let leaveCount = 0;
    let totalPunches = 0;

    const records: DailyRecordItem[] = employees.map((employee, idx) => {
      const punchTimes = logsByEmployee.get(employee.MaChamCong) ?? [];
      let punchCount = punchTimes.length;
      totalPunches += punchCount;

      const dept =
        employee.TenPhongBan?.trim() ||
        employee.MaPhongBan?.trim() ||
        'Chưa phân bổ';
      departmentsSet.add(dept);

      let checkIn = punchTimes[0] ?? '';
      let checkOut =
        punchTimes.length > 1 ? punchTimes[punchTimes.length - 1] : '';

      // Check requests
      const empReqs = requestsMap.get(employee.MaChamCong)?.get(date) ?? [];
      const workReq = empReqs.find(
        (r) =>
          r.requestType === 'WORK_CONFIRM' ||
          r.requestType === 'BUSINESS_TRIP',
      );
      const leaveReq = empReqs.find((r) => r.requestType === 'LEAVE');
      const otReq = empReqs.find((r) => r.requestType === 'OT');
      const confirmReq = empReqs.find((r) => r.requestType === 'ATTENDANCE_CONFIRM');

      let status: 'present' | 'absent' | 'leave' | 'confirmed' | 'work_confirm' =
        punchCount > 0 ? 'present' : 'absent';
      let statusCode = punchCount > 0 ? '1' : 'V';
      let requestNote = '';

      if (workReq) {
        status = 'work_confirm';
        const wcCode = workReq.leaveType || detectWorkConfirmCode(workReq.note);
        const isHalf = (workReq.timeRange || 'FULL_DAY').toUpperCase() !== 'FULL_DAY';
        statusCode = resolveWorkConfirmSymbol(wcCode, isHalf);
        attendedCount += 1;
        requestNote = `Công tác / CV: ${workReq.note || 'Làm việc bên ngoài'}`;
      } else if (confirmReq) {
        if (!checkIn && confirmReq.confirmedCheckIn) {
          checkIn = confirmReq.confirmedCheckIn;
        }
        if (!checkOut && confirmReq.confirmedCheckOut) {
          checkOut = confirmReq.confirmedCheckOut;
        }
        status = 'confirmed';
        statusCode = '1';
        attendedCount += 1;
        requestNote = `Xác nhận công: ${confirmReq.note || 'Đã duyệt'}`;
      } else if (leaveReq && punchCount === 0) {
        status = 'leave';
        leaveCount += 1;
        const isHalf = (leaveReq.timeRange || 'FULL_DAY').toUpperCase() !== 'FULL_DAY';
        statusCode = resolveLeaveSymbol(leaveReq.leaveType, isHalf);
        requestNote = `Nghỉ phép: ${leaveReq.note || leaveReq.leaveType}`;
      } else if (status === 'present') {
        attendedCount += 1;
      }

      const empCode = employee.MaNhanVien?.trim() || String(employee.MaChamCong);
      const isWorker = workerSet.has(empCode) || workerSet.has(String(employee.MaChamCong));

      const empShiftAss = assignments.find(
        (a) =>
          a.targetType === 'EMPLOYEE' &&
          (a.targetCode === empCode ||
            a.targetCode === String(employee.MaChamCong)),
      );
      const deptShiftAss = !empShiftAss
        ? assignments.find(
            (a) =>
              a.targetType === 'DEPARTMENT' &&
              (a.targetCode === employee.MaPhongBan?.trim() ||
                a.targetCode === employee.TenPhongBan?.trim()),
          )
        : null;
      const assignedShiftId = empShiftAss?.shiftId || deptShiftAss?.shiftId;
      const baseShift =
        (assignedShiftId
          ? shifts.find((s) => s.id === assignedShiftId)
          : null) || defaultShift;

      const dailyPlan = dailyPlanMap.get(empCode);
      const resolved = this.resolveShiftFromPlan(dailyPlan, checkIn, shifts, baseShift);
      const employeeShift = resolved.shift;

      let workHours = 0;
      let regularHours = 0;
      let dayOt = 0;
      let sundayHours = 0;
      let holidayHours = 0;

      if (checkIn && checkOut && checkIn !== checkOut) {
        const calc = this.calculateShiftWorkAndOtHours(
          checkIn,
          checkOut,
          employeeShift,
          dayType,
          isWorker,
        );
        workHours = calc.totalHours;
        regularHours = calc.regularHours;
        dayOt = calc.otHours;
        sundayHours = calc.sundayHours;
        holidayHours = calc.holidayHours;
      } else if (punchCount > 0 || (status === 'confirmed' && checkIn)) {
        workHours = 4.0;
        if (dayType === 'HOLIDAY') holidayHours = 4.0;
        else if (dayType === 'SUNDAY') sundayHours = 4.0;
        else regularHours = 4.0;
        dayOt = 0;
      }

      const reqOt = otReq ? Number(otReq.approvedOtHours) : 0;
      // Công nhân phân xưởng: Quản đốc tự kiểm soát sau ca
      // Bộ phận khác (như CĐ - Bùi Xuân Trường, văn phòng): Bắt buộc kiểm soát theo đơn duyệt Request
      const finalOt = dayType === 'NORMAL' ? (isWorker ? dayOt : reqOt) : 0;
      if (finalOt > 0) {
        statusCode += `+OT(${finalOt}h)`;
        const otOrigin = isWorker
          ? 'Tăng ca ngoài ca (Quản đốc kiểm soát)'
          : `Đơn duyệt: ${reqOt}h`;
        requestNote = `${requestNote ? `${requestNote} | ` : ''}${otOrigin}: ${finalOt}h`;
      }
      if (sundayHours > 0) statusCode += `+CN(${sundayHours}h)`;
      if (holidayHours > 0) statusCode += `+Lễ(${holidayHours}h)`;

      const setAdminHours = Number(dailyPlan?.adminHours || 0);
      const effectiveAdminHours = isWorker ? Math.min(setAdminHours, workHours) : 0;
      const pieceworkHours = isWorker
        ? Math.max(0, Math.round((workHours - effectiveAdminHours) * 100) / 100)
        : 0;
      const supportDepartment = dailyPlan?.supportDepartment || null;
      if (supportDepartment) {
        departmentsSet.add(supportDepartment);
        requestNote = `${requestNote ? `${requestNote} | ` : ''}Hỗ trợ: ${supportDepartment}`;
      }

      return {
        stt: idx + 1,
        employeeCode: empCode,
        machineUserId: employee.MaChamCong,
        employeeName: employee.TenNhanVien?.trim() || 'Không rõ',
        machineName: employee.TenChamCong?.trim() || '',
        departmentName: dept,
        isWorker,
        supportDepartment,
        plannedShiftLabel: resolved.plannedShiftLabel,
        checkIn,
        checkOut,
        punchCount,
        punchTimes,
        status,
        statusCode,
        workHours,
        regularHours,
        otHours: finalOt > 0 ? finalOt : undefined,
        sundayHours: sundayHours > 0 ? sundayHours : undefined,
        holidayHours: holidayHours > 0 ? holidayHours : undefined,
        adminHours: effectiveAdminHours > 0 ? effectiveAdminHours : undefined,
        pieceworkHours: isWorker ? pieceworkHours : undefined,
        approvedOtHours: finalOt > 0 ? finalOt : undefined,
        requestNote,
        pendingRequests:
          pendingRequestsMap.get(`${employee.MaChamCong}_${date}`) || undefined,
      };
    });

    // Bổ sung dòng hiển thị ở bộ phận hỗ trợ nếu nhân sự đi hỗ trợ bộ phận khác
    const supportExtraRecords: DailyRecordItem[] = [];
    for (const r of records) {
      if (r.supportDepartment && r.supportDepartment !== r.departmentName) {
        supportExtraRecords.push({
          ...r,
          departmentName: r.supportDepartment,
          isSupport: true,
          originalDepartment: r.departmentName,
        });
      }
    }
    const allDailyRecords = [...records, ...supportExtraRecords];

    return {
      date,
      summary: {
        totalEmployees: employees.length,
        attendedCount,
        leaveCount,
        absentCount: Math.max(0, employees.length - attendedCount - leaveCount),
        totalPunches,
        attendanceRate:
          employees.length > 0
            ? Math.round((attendedCount / employees.length) * 100)
            : 0,
      },
      departments: Array.from(departmentsSet).sort(),
      records: allDailyRecords,
    };
  }

  async getMonthlySummary(targetMonth?: string) {
    const month = targetMonth || this.getCurrentVnMonth();
    const [yearStr, monthStr] = month.split('-');
    const year = Number.parseInt(yearStr, 10);
    const monthNum = Number.parseInt(monthStr, 10);

    const daysInMonth = new Date(year, monthNum, 0).getDate();
    const today = this.getCurrentVnDate();

    const daysMeta: DayMeta[] = [];
    const dowNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

    // Ngày làm việc trong tuần & ngày lễ lấy từ menu "Thiết lập chấm công" (HR cấu hình)
    const monthPrefix = `${year}-${String(monthNum).padStart(2, '0')}`;
    let workingDays = [1, 2, 3, 4, 5];
    let halfDayMinHours = 3.5;
    let fullDayMinHours = 6.5;
    let singlePunchCredit = 0.5;
    let holidayMap = new Map<string, { name: string }>();
    let shifts: any[] = [];
    let assignments: any[] = [];
    let defaultShift = {
      startTime: '08:00',
      endTime: '17:00',
      breakStart: '12:00',
      breakEnd: '13:00',
      workHours: 8,
    };

    try {
      const general = await this.settingsService.getGeneralSettings();
      workingDays = general.workingDays;
      halfDayMinHours = Number(general.halfDayMinHours ?? 3.5);
      fullDayMinHours = Number(general.fullDayMinHours ?? 6.5);
      singlePunchCredit = Number(general.singlePunchCredit ?? 0.5);
      holidayMap = await this.settingsService.getHolidayMap(
        `${monthPrefix}-01`,
        `${monthPrefix}-${String(daysInMonth).padStart(2, '0')}`,
      );
      shifts = await this.settingsService.listShifts();
      assignments = await this.settingsService.listAssignments();
      if (general.defaultShiftId) {
        const found = shifts.find((s) => s.id === general.defaultShiftId);
        if (found) defaultShift = found;
      } else if (shifts.length > 0) {
        const hc = shifts.find((s) => s.code === 'HC');
        if (hc) defaultShift = hc;
        else defaultShift = shifts[0];
      }
    } catch {
      // Nếu chưa có bảng cấu hình thì giữ mặc định T2 - T6
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dayDate = `${monthPrefix}-${String(day).padStart(2, '0')}`;
      const d = new Date(year, monthNum - 1, day);
      const dowIndex = d.getDay();
      const holiday = holidayMap.get(dayDate);
      daysMeta.push({
        day,
        date: dayDate,
        dayOfWeek: dowNames[dowIndex],
        isWeekend: !workingDays.includes(dowIndex) || Boolean(holiday),
        isHoliday: Boolean(holiday),
        holidayName: holiday?.name,
      });
    }

    const [employees] = await this.pool.execute<EmployeeRow[]>(
      `
        SELECT
          nv.employee_code AS MaNhanVien,
          nv.machine_user_id AS MaChamCong,
          nv.full_name AS TenNhanVien,
          nv.machine_name AS TenChamCong,
          nv.department_code AS MaPhongBan,
          pb.name AS TenPhongBan
        FROM employees nv
        LEFT JOIN departments pb ON pb.department_code = nv.department_code
        WHERE COALESCE(nv.is_inactive, 0) = 0 AND COALESCE(nv.is_enabled, 'True') <> 'False'
        ORDER BY pb.name, nv.employee_code, nv.machine_user_id
      `,
    );

    const startDate = `${month}-01 00:00:00.000`;
    const nextMonthYear = monthNum === 12 ? year + 1 : year;
    const nextMonthNum = monthNum === 12 ? 1 : monthNum + 1;
    const endDate = `${nextMonthYear}-${String(nextMonthNum).padStart(2, '0')}-01 00:00:00.000`;

    const [logs] = await this.pool.execute<CheckInOutRow[]>(
      `
        SELECT machine_user_id AS MaChamCong, punch_time AS GioCham
        FROM attendance_logs
        WHERE punch_time >= ? AND punch_time < ?
        ORDER BY machine_user_id, punch_time
      `,
      [startDate, endDate],
    );

    const lastDayStr = `${month}-${String(daysInMonth).padStart(2, '0')}`;
    // Fetch approved & pending requests for whole month
    const [requestsMap, pendingRequestsMap] = await Promise.all([
      this.requestIntegrationService.getRequestsMapForRange(
        `${month}-01`,
        `${nextMonthYear}-${String(nextMonthNum).padStart(2, '0')}-01`,
      ),
      this.requestIntegrationService.getPendingRequestsMapForRange(
        `${month}-01`,
        lastDayStr,
      ),
    ]);

    await this.ensureOtTables();
    const dailyPlanMap = new Map<string, any>();
    try {
      const monthlyPlans = await this.settingsService.listDailyPlans(`${month}-01`, lastDayStr);
      for (const p of monthlyPlans) {
        dailyPlanMap.set(`${String(p.employeeCode).trim()}_${p.workDate}`, p);
      }
    } catch {}

    const otOverrideMap = new Map<string, RowDataPacket>();
    try {
      const [overrideRows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT employeeCode, workDate, otHours, sundayHours, holidayHours, note, updatedBy
         FROM att_ot_overrides
         WHERE monthPeriod = ?`,
        [month],
      );
      for (const o of overrideRows) {
        otOverrideMap.set(`${String(o.employeeCode).trim()}_${o.workDate}`, o);
      }
    } catch {}

    const otLocks: Record<string, { isLocked: boolean; lockedBy: string | null; lockedAt: string | null }> = {};
    try {
      const [lockRows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT departmentName, isLocked, lockedBy, lockedAt
         FROM att_ot_month_locks
         WHERE monthPeriod = ?`,
        [month],
      );
      for (const l of lockRows) {
        otLocks[String(l.departmentName)] = {
          isLocked: Number(l.isLocked) === 1,
          lockedBy: l.lockedBy || null,
          lockedAt: l.lockedAt || null,
        };
      }
    } catch {}

    // Map: machineUserId -> Map<dateStr, punchTimes[]>
    const logsMap = new Map<number, Map<string, string[]>>();

    for (const log of logs) {
      if (log.MaChamCong === null || log.MaChamCong === undefined) continue;
      let empMap = logsMap.get(log.MaChamCong);
      if (!empMap) {
        empMap = new Map<string, string[]>();
        logsMap.set(log.MaChamCong, empMap);
      }
      const datePart = log.GioCham.slice(0, 10);
      const punches = empMap.get(datePart) ?? [];
      punches.push(this.formatTime(log.GioCham));
      empMap.set(datePart, punches);
    }

    const workerSet = new Set<string>();
    try {
      const [salRows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT employeeCode, isWorker FROM att_payroll_salaries WHERE isWorker = 1`,
      );
      for (const row of salRows) {
        if (row.employeeCode) workerSet.add(String(row.employeeCode).trim());
      }
    } catch {}

    const departmentsSet = new Set<string>();
    let totalCompanyPunches = 0;
    let totalCompanyWorkDays = 0;
    let totalCompanyWorkHours = 0;
    let totalCompanyRegularHours = 0;
    let totalCompanyLeaveDays = 0;
    let totalCompanyOtHours = 0;

    const records: MonthlyRecordItem[] = employees.map((employee, idx) => {
      const empCode = employee.MaNhanVien?.trim() || String(employee.MaChamCong);
      const isWorker = workerSet.has(empCode) || workerSet.has(String(employee.MaChamCong));

      const dept =
        employee.TenPhongBan?.trim() ||
        employee.MaPhongBan?.trim() ||
        'Chưa phân bổ';
      departmentsSet.add(dept);

      // Tìm ca làm việc áp dụng cho nhân viên
      const empShiftAss = assignments.find(
        (a) =>
          a.targetType === 'EMPLOYEE' &&
          (a.targetCode === empCode ||
            a.targetCode === String(employee.MaChamCong)),
      );
      const deptShiftAss = !empShiftAss
        ? assignments.find(
            (a) =>
              a.targetType === 'DEPARTMENT' &&
              (a.targetCode === employee.MaPhongBan?.trim() ||
                a.targetCode === employee.TenPhongBan?.trim()),
          )
        : null;
      const assignedShiftId = empShiftAss?.shiftId || deptShiftAss?.shiftId;
      const baseEmployeeShift =
        (assignedShiftId
          ? shifts.find((s) => s.id === assignedShiftId)
          : null) || defaultShift;

      const empLogs = logsMap.get(employee.MaChamCong);
      const empRequests = requestsMap.get(employee.MaChamCong);

      const daysSummary: Record<number, EmployeeDaySummary> = {};
      let totalDaysWorked = 0;
      let totalLeaveDays = 0;
      let totalPaidLeaveDays = 0;
      let totalUnpaidLeaveDays = 0;
      let totalApprovedOtHours = 0;
      let totalSundayHours = 0;
      let totalHolidayHours = 0;
      let totalAdminHours = 0;
      let totalPieceworkHours = 0;
      let totalRegularHours = 0;
      let totalPunches = 0;
      let totalWorkHours = 0;

      for (const dayMeta of daysMeta) {
        const punchTimes = empLogs?.get(dayMeta.date) ?? [];
        const count = punchTimes.length;
        totalPunches += count;

        const dayPlan = dailyPlanMap.get(`${empCode}_${dayMeta.date}`);
        const dayType: 'NORMAL' | 'SUNDAY' | 'HOLIDAY' = dayMeta.isHoliday
          ? 'HOLIDAY'
          : dayMeta.dayOfWeek === 'CN'
            ? 'SUNDAY'
            : 'NORMAL';

        const dayReqs = empRequests?.get(dayMeta.date) ?? [];
        const workReq = dayReqs.find(
          (r) =>
            r.requestType === 'WORK_CONFIRM' ||
            r.requestType === 'BUSINESS_TRIP',
        );
        const leaveReq = dayReqs.find((r) => r.requestType === 'LEAVE');
        const otReq = dayReqs.find((r) => r.requestType === 'OT');
        const confirmReq = dayReqs.find((r) => r.requestType === 'ATTENDANCE_CONFIRM');

        let status:
          | 'present'
          | 'absent'
          | 'weekend'
          | 'future'
          | 'leave'
          | 'leave_half'
          | 'work_confirm' = 'absent';
        let code = '';
        let workHours = 0;
        let regularHours = 0;
        let dayOtHours = 0;
        let sundayHours = 0;
        let holidayHours = 0;
        let workHoursFormatted = '0h';
        let checkIn = punchTimes[0] ?? '';
        let checkOut = count > 1 ? punchTimes[count - 1] : '';
        let isAttendanceConfirmed = false;
        let isWorkConfirmed = false;
        let approvedOt = 0;
        let requestNote = '';
        let plannedShiftLabel: string | undefined;

        // 1. Check Attendance Confirmation (Đơn bù chấm công)
        if (confirmReq) {
          isAttendanceConfirmed = true;
          if (!checkIn && confirmReq.confirmedCheckIn) checkIn = confirmReq.confirmedCheckIn;
          if (!checkOut && confirmReq.confirmedCheckOut) checkOut = confirmReq.confirmedCheckOut;
          requestNote = `Bù công: ${confirmReq.note || 'Đã duyệt'}`;
        }

        const resolvedShift = this.resolveShiftFromPlan(
          dayPlan,
          checkIn,
          shifts,
          baseEmployeeShift,
        );
        plannedShiftLabel = resolvedShift.plannedShiftLabel;

        // 2. Base status from punches or confirmation
        if (count > 0 || (isAttendanceConfirmed && checkIn && checkOut)) {
          status = 'present';
          code = '1';

          if (checkIn && checkOut && checkIn !== checkOut) {
            const calc = this.calculateShiftWorkAndOtHours(
              checkIn,
              checkOut,
              resolvedShift.shift,
              dayType,
              isWorker,
            );
            workHours = calc.totalHours;
            regularHours = calc.regularHours;
            dayOtHours = calc.otHours;
            sundayHours = calc.sundayHours;
            holidayHours = calc.holidayHours;
            workHoursFormatted = calc.workHoursFormatted;
          } else {
            workHours = 4.0; // Mặc định nửa buổi nếu chỉ có 1 lần hoặc xác nhận 1 đầu
            if (dayType === 'HOLIDAY') holidayHours = 4.0;
            else if (dayType === 'SUNDAY') sundayHours = 4.0;
            else regularHours = 4.0;
            dayOtHours = 0;
            workHoursFormatted = count === 1 ? '1 lần (4h)' : '4h';
          }
        } else if (dayMeta.date > today) {
          status = 'future';
          code = '-';
          workHoursFormatted = '-';
        } else if (dayMeta.isWeekend || resolvedShift.isPlannedOff) {
          status = 'weekend';
          code = dayMeta.isHoliday ? 'NL' : dayMeta.dayOfWeek === 'CN' ? 'CN' : '-';
          workHoursFormatted = code;
          if (dayMeta.isHoliday) requestNote = `Nghỉ lễ: ${dayMeta.holidayName ?? ''}`;
          else if (resolvedShift.isPlannedOff) requestNote = 'Nghỉ theo phân ca';
        } else {
          status = 'absent';
          code = 'V';
          workHoursFormatted = '0h';
        }

        // 3. Reconcile with Work Confirmation / Business Trip (Đơn xác nhận công tác / công việc ngoài)
        if (workReq) {
          isWorkConfirmed = true;
          const wcCode = workReq.leaveType || detectWorkConfirmCode(workReq.note);
          const tr = (workReq.timeRange || 'FULL_DAY').toUpperCase();
          if (tr === 'FULL_DAY') {
            status = 'work_confirm';
            code = resolveWorkConfirmSymbol(wcCode, false);
            workHours = 8.0;
            regularHours = 8.0;
            dayOtHours = 0;
            workHoursFormatted = `8h (${code})`;
            requestNote = `${code}: ${workReq.note || 'Làm việc bên ngoài'}`;
          } else {
            // Nửa ngày công tác / từ xa / học tập (4h)
            const halfSym = resolveWorkConfirmSymbol(wcCode, true);
            status = 'work_confirm';
            if (count > 0 || isAttendanceConfirmed) {
              code = halfSym === `0.5/${wcCode}` ? `0.5/${wcCode}` : halfSym;
              regularHours = Math.min(8.0, regularHours + 4.0);
              workHours = Math.round((regularHours + dayOtHours) * 100) / 100;
              workHoursFormatted = `${workHours}h (${code})`;
            } else {
              code = halfSym;
              workHours = 4.0;
              regularHours = 4.0;
              dayOtHours = 0;
              workHoursFormatted = `4h (${code})`;
            }
            requestNote = `${code} nửa ngày: ${workReq.note || 'Làm việc bên ngoài'}`;
          }
        }

        // 4. Reconcile with Leave Request (Đơn xin nghỉ phép - chỉ áp dụng nếu không có đơn công tác)
        if (leaveReq && !workReq) {
          const lt = (leaveReq.leaveType || 'ANNUAL').toUpperCase();
          const tr = (leaveReq.timeRange || 'FULL_DAY').toUpperCase();
          const isHalf = tr !== 'FULL_DAY';
          const leaveCode = resolveLeaveSymbol(lt, isHalf);
          const paidLeave = isPaidLeaveType(lt);
          const isSundayNonMaternity = dayType === 'SUNDAY' && lt !== 'MATERNITY';
          const workedFullShiftDespiteLeave =
            !isHalf &&
            count >= 2 &&
            checkIn &&
            checkOut &&
            checkIn !== checkOut &&
            regularHours + sundayHours + holidayHours >= fullDayMinHours;

          if (isSundayNonMaternity) {
            // Không ghi đè Chủ nhật (CN) bằng phép thường
          } else if (workedFullShiftDespiteLeave) {
            // Thực tế nhân viên đã đi làm đủ ca dù có đơn nghỉ cả ngày -> ưu tiên công thực tế, ghi chú cảnh báo
            requestNote = `${requestNote ? `${requestNote} | ` : ''}⚠️ Có đơn nghỉ (${leaveCode}: ${leaveReq.note || lt}) nhưng thực tế đã chấm công đủ ca (${checkIn}–${checkOut})`;
          } else if (!isHalf) {
            status = 'leave';
            code = leaveCode;
            workHours = 0;
            regularHours = 0;
            dayOtHours = 0;
            workHoursFormatted = leaveCode;
            totalLeaveDays += 1;
            if (paidLeave) totalPaidLeaveDays += 1;
            else totalUnpaidLeaveDays += 1;
            requestNote = `Nghỉ cả ngày (${leaveCode}): ${leaveReq.note || lt}`;
          } else {
            // Nửa ngày phép
            totalLeaveDays += 0.5;
            if (paidLeave) totalPaidLeaveDays += 0.5;
            else totalUnpaidLeaveDays += 0.5;
            if (count > 0) {
              status = 'leave_half';
              code = leaveCode.startsWith('1/2') ? leaveCode : `0.5/${leaveCode}`;
              workHoursFormatted = `${workHoursFormatted}+${leaveCode}`;
            } else {
              status = 'leave_half';
              code = leaveCode;
              workHours = 0;
              regularHours = 0;
              dayOtHours = 0;
              workHoursFormatted = leaveCode;
            }
            requestNote = `Nghỉ nửa ngày (${tr} - ${leaveCode}): ${leaveReq.note || lt}`;
          }
        }

        // Tính công ngày (0, 0.5 hoặc 1.0) theo ngưỡng giờ cấu hình & đơn từ
        let dayWorkUnit = 0;
        if (status === 'leave') {
          dayWorkUnit = 0;
        } else if (workReq && (workReq.timeRange || 'FULL_DAY').toUpperCase() === 'FULL_DAY') {
          dayWorkUnit = 1;
        } else {
          const hasTwoEnds = Boolean(checkIn && checkOut && checkIn !== checkOut);
          const hasPunchOrConfirm = count > 0 || (isAttendanceConfirmed && Boolean(checkIn || checkOut));
          if (hasPunchOrConfirm) {
            if (!hasTwoEnds) {
              dayWorkUnit = singlePunchCredit;
            } else {
              const effectiveDayHours = regularHours + sundayHours + holidayHours;
              if (effectiveDayHours >= fullDayMinHours) {
                dayWorkUnit = 1;
              } else if (effectiveDayHours >= halfDayMinHours) {
                dayWorkUnit = 0.5;
              } else {
                dayWorkUnit = 0;
              }
            }
          }
          if (workReq && (workReq.timeRange || 'FULL_DAY').toUpperCase() !== 'FULL_DAY') {
            dayWorkUnit = Math.min(1, dayWorkUnit + 0.5);
          }
          if (leaveReq && (leaveReq.timeRange || 'FULL_DAY').toUpperCase() !== 'FULL_DAY') {
            dayWorkUnit = Math.min(0.5, dayWorkUnit);
          }
        }
        if (status === 'present') {
          if (dayWorkUnit === 0.5) {
            code = '0.5';
          } else if (dayWorkUnit === 0) {
            code = '0';
          } else {
            code = '1';
          }
        }
        totalDaysWorked += dayWorkUnit;

        // 5. Reconcile with OT / Chủ Nhật / Ngày Lễ & Giờ HC / Hỗ trợ
        const reqOt = Number(otReq?.approvedOtHours || 0);
        const otOverride = otOverrideMap.get(`${empCode}_${dayMeta.date}`);
        const isOtEdited = Boolean(otOverride);
        const otNote = otOverride?.note ? String(otOverride.note) : '';
        const finalOt = otOverride
          ? Number(otOverride.otHours || 0)
          : dayType === 'NORMAL'
            ? isWorker
              ? dayOtHours
              : reqOt
            : 0;
        const finalSundayHours = otOverride
          ? Number(otOverride.sundayHours || 0)
          : dayType === 'SUNDAY'
            ? isWorker
              ? sundayHours
              : reqOt
            : 0;
        const finalHolidayHours = otOverride
          ? Number(otOverride.holidayHours || 0)
          : dayType === 'HOLIDAY'
            ? isWorker
              ? holidayHours
              : reqOt
            : 0;

        if (finalOt > 0) {
          approvedOt = finalOt;
          totalApprovedOtHours += finalOt;
          if (code === '1' || code === '0.5') {
            code = `${code}+OT`;
          }
          const otOrigin = isWorker
            ? 'Tăng ca ngoài ca (Quản đốc kiểm soát)'
            : `Đơn duyệt: ${reqOt}h`;
          requestNote = `${requestNote ? `${requestNote} | ` : ''}${otOrigin}: ${finalOt}h`;
        }
        if (finalSundayHours > 0) {
          totalSundayHours += finalSundayHours;
          if (code === '1' || code === '0.5') code = `${code}+CN`;
          requestNote = `${requestNote ? `${requestNote} | ` : ''}Làm thêm CN: ${finalSundayHours}h`;
        }
        if (finalHolidayHours > 0) {
          totalHolidayHours += finalHolidayHours;
          if (code === '1' || code === '0.5') code = `${code}+NL`;
          requestNote = `${requestNote ? `${requestNote} | ` : ''}Làm thêm Lễ: ${finalHolidayHours}h`;
        }

        // Kiểm tra 3 quy tắc Lỗi chấm công theo quy định Công ty (Sheet 2)
        let attendanceError: string | undefined;
        const toMin = (hm?: string) => {
          if (!hm || !hm.includes(':')) return null;
          const [h, m] = hm.split(':').map((v) => Number.parseInt(v, 10));
          return Number.isNaN(h) || Number.isNaN(m) ? null : h * 60 + m;
        };
        const dayPendingRequests =
          pendingRequestsMap.get(`${employee.MaChamCong}_${dayMeta.date}`) ||
          undefined;
        const hasPendingAbsenceCover = Boolean(
          dayPendingRequests?.some(
            (pr) => pr.type === 'LEAVE' || pr.type === 'WORK_CONFIRM',
          ),
        );
        if (status === 'absent' && !hasPendingAbsenceCover) {
          attendanceError =
            'Lỗi chấm công: Nghỉ nhưng không làm đề nghị trên DK Request';
        } else if (
          count === 1 &&
          !isAttendanceConfirmed &&
          !workReq &&
          !leaveReq
        ) {
          attendanceError =
            'Lỗi chấm công: Không chấm công đủ (thiếu giờ đến hoặc giờ về)';
        } else if (
          status === 'present' &&
          dayType === 'NORMAL' &&
          checkIn &&
          checkOut &&
          checkIn !== checkOut &&
          !leaveReq &&
          !workReq &&
          !isAttendanceConfirmed
        ) {
          const inMin = toMin(checkIn);
          const outMin = toMin(checkOut);
          const shiftStartMin = toMin(resolvedShift.shift?.startTime || '08:00');
          const shiftEndMin = toMin(resolvedShift.shift?.endTime || '17:00');
          if (
            (inMin !== null && shiftStartMin !== null && inMin > shiftStartMin + 15) ||
            (outMin !== null && shiftEndMin !== null && outMin < shiftEndMin - 15)
          ) {
            attendanceError =
              'Lỗi chấm công: Đi làm muộn hoặc về sớm chưa có đề nghị duyệt trên DK Request';
          }
        }

        const setAdminHours = Number(dayPlan?.adminHours || 0);
        const effectiveAdminHours = isWorker ? Math.min(setAdminHours, workHours) : 0;
        const pieceworkHours = isWorker
          ? Math.max(0, Math.round((workHours - effectiveAdminHours) * 100) / 100)
          : 0;
        const supportDepartment = dayPlan?.supportDepartment || null;
        if (supportDepartment) {
          departmentsSet.add(supportDepartment);
          requestNote = `${requestNote ? `${requestNote} | ` : ''}Hỗ trợ: ${supportDepartment}`;
        }

        totalAdminHours += effectiveAdminHours;
        totalPieceworkHours += pieceworkHours;
        totalRegularHours += regularHours;
        totalWorkHours += workHours;

        daysSummary[dayMeta.day] = {
          date: dayMeta.date,
          status,
          code,
          checkIn,
          checkOut,
          punchCount: count,
          punchTimes,
          workHours,
          workUnit: dayWorkUnit,
          regularHours,
          otHours: finalOt,
          sundayHours: finalSundayHours,
          holidayHours: finalHolidayHours,
          adminHours: effectiveAdminHours,
          pieceworkHours,
          supportDepartment,
          plannedShiftLabel,
          workHoursFormatted,
          leaveType: leaveReq?.leaveType || null,
          approvedOtHours: finalOt > 0 ? finalOt : undefined,
          isAttendanceConfirmed,
          isWorkConfirmed,
          isOtEdited,
          otNote: otNote || undefined,
          requestNote: requestNote || undefined,
          attendanceError,
          pendingRequests: dayPendingRequests,
        };
      }

      totalCompanyPunches += totalPunches;
      totalCompanyWorkDays += totalDaysWorked;
      totalCompanyWorkHours += totalWorkHours;
      totalCompanyRegularHours += totalRegularHours;
      totalCompanyLeaveDays += totalLeaveDays;
      totalCompanyOtHours += totalApprovedOtHours;

      const roundedWorkHours = Math.round(totalWorkHours * 100) / 100;
      const averageHoursPerDay =
        totalDaysWorked > 0
          ? Math.round((totalWorkHours / totalDaysWorked) * 10) / 10
          : 0;

      return {
        stt: idx + 1,
        employeeCode: empCode,
        machineUserId: employee.MaChamCong,
        employeeName: employee.TenNhanVien?.trim() || 'Không rõ',
        departmentName: dept,
        isWorker,
        days: daysSummary,
        totalDaysWorked,
        totalLeaveDays: Math.round(totalLeaveDays * 10) / 10,
        totalPaidLeaveDays: Math.round(totalPaidLeaveDays * 10) / 10,
        totalUnpaidLeaveDays: Math.round(totalUnpaidLeaveDays * 10) / 10,
        totalApprovedOtHours: Math.round(totalApprovedOtHours * 100) / 100,
        totalSundayHours: Math.round(totalSundayHours * 100) / 100,
        totalHolidayHours: Math.round(totalHolidayHours * 100) / 100,
        totalAdminHours: Math.round(totalAdminHours * 100) / 100,
        totalPieceworkHours: Math.round(totalPieceworkHours * 100) / 100,
        totalRegularHours: Math.round(totalRegularHours * 100) / 100,
        totalPunches,
        totalWorkHours: roundedWorkHours,
        averageHoursPerDay,
      };
    });

    // Tạo dòng hiển thị ảo ở các bộ phận được hỗ trợ để khi lọc bộ phận hỗ trợ thấy đầy đủ nhân sự
    const supportExtraRows: MonthlyRecordItem[] = [];
    for (const rec of records) {
      const supportGroups = new Map<string, number[]>();
      for (const [dayKey, dSummary] of Object.entries(rec.days)) {
        if (dSummary.supportDepartment && dSummary.supportDepartment !== rec.departmentName) {
          const arr = supportGroups.get(dSummary.supportDepartment) || [];
          arr.push(Number(dayKey));
          supportGroups.set(dSummary.supportDepartment, arr);
        }
      }
      for (const [supportDept, dayNums] of supportGroups.entries()) {
        const daySet = new Set(dayNums);
        const filteredDays: Record<number, EmployeeDaySummary> = {};
        let sWorkDays = 0;
        let sOt = 0;
        let sSun = 0;
        let sHol = 0;
        let sAdmin = 0;
        let sPiece = 0;
        let sReg = 0;
        let sWorkHrs = 0;
        let sPunches = 0;

        for (const dayMeta of daysMeta) {
          const orig = rec.days[dayMeta.day];
          if (daySet.has(dayMeta.day) && orig) {
            filteredDays[dayMeta.day] = orig;
            if (orig.status === 'present' || orig.status === 'work_confirm') sWorkDays += 1;
            sOt += orig.otHours || 0;
            sSun += orig.sundayHours || 0;
            sHol += orig.holidayHours || 0;
            sAdmin += orig.adminHours || 0;
            sPiece += orig.pieceworkHours || 0;
            sReg += orig.regularHours || 0;
            sWorkHrs += orig.workHours || 0;
            sPunches += orig.punchCount || 0;
          } else {
            filteredDays[dayMeta.day] = {
              status: 'future',
              code: '-',
              checkIn: '',
              checkOut: '',
              punchCount: 0,
              punchTimes: [],
              workHours: 0,
              workHoursFormatted: '-',
            };
          }
        }

        supportExtraRows.push({
          stt: records.length + supportExtraRows.length + 1,
          employeeCode: rec.employeeCode,
          machineUserId: rec.machineUserId,
          employeeName: rec.employeeName,
          departmentName: supportDept,
          originalDepartment: rec.departmentName,
          isSupportRow: true,
          supportDates: dayNums,
          isWorker: rec.isWorker,
          days: filteredDays,
          totalDaysWorked: sWorkDays,
          totalLeaveDays: 0,
          totalPaidLeaveDays: 0,
          totalUnpaidLeaveDays: 0,
          totalApprovedOtHours: Math.round(sOt * 100) / 100,
          totalSundayHours: Math.round(sSun * 100) / 100,
          totalHolidayHours: Math.round(sHol * 100) / 100,
          totalAdminHours: Math.round(sAdmin * 100) / 100,
          totalPieceworkHours: Math.round(sPiece * 100) / 100,
          totalRegularHours: Math.round(sReg * 100) / 100,
          totalPunches: sPunches,
          totalWorkHours: Math.round(sWorkHrs * 100) / 100,
          averageHoursPerDay: sWorkDays > 0 ? Math.round((sWorkHrs / sWorkDays) * 10) / 10 : 0,
        });
      }
    }

    const allMonthlyRecords = [...records, ...supportExtraRows];
    const roundedCompanyWorkHours = Math.round(totalCompanyWorkHours * 100) / 100;

    return {
      month,
      daysInMonth,
      daysMeta,
      summary: {
        totalEmployees: employees.length,
        totalCompanyWorkDays,
        totalCompanyLeaveDays: Math.round(totalCompanyLeaveDays * 10) / 10,
        totalCompanyOtHours: Math.round(totalCompanyOtHours * 100) / 100,
        totalCompanyPunches,
        totalCompanyWorkHours: roundedCompanyWorkHours,
        totalCompanyRegularHours: Math.round(totalCompanyRegularHours * 100) / 100,
        averageWorkDays:
          employees.length > 0
            ? (totalCompanyWorkDays / employees.length).toFixed(1)
            : 0,
        averageHoursPerEmployee:
          employees.length > 0
            ? (roundedCompanyWorkHours / employees.length).toFixed(1)
            : 0,
      },
      departments: Array.from(departmentsSet).sort(),
      otLocks,
      records: allMonthlyRecords,
    };
  }

  private filterMonthlyExportData(
    rawData: Awaited<ReturnType<AttendanceSummaryService['getMonthlySummary']>>,
    filters?: { department?: string; search?: string },
  ) {
    const deptFilter = filters?.department?.trim().toLowerCase();
    const searchFilter = filters?.search?.trim().toLowerCase();
    if (!deptFilter && !searchFilter) return rawData;

    const records = rawData.records.filter((r) => {
      if (deptFilter && (r.departmentName || '').trim().toLowerCase() !== deptFilter) {
        return false;
      }
      if (searchFilter) {
        const nameMatch = (r.employeeName || '').toLowerCase().includes(searchFilter);
        const codeMatch = (r.employeeCode || '').toLowerCase().includes(searchFilter);
        const idMatch = String(r.machineUserId || '').includes(searchFilter);
        if (!nameMatch && !codeMatch && !idMatch) return false;
      }
      return true;
    });

    const totalEmployees = records.length;
    const totalCompanyWorkDays = Number(
      records.reduce((s, r) => s + (r.totalDaysWorked || 0), 0).toFixed(2),
    );
    const totalCompanyLeaveDays = Number(
      records.reduce((s, r) => s + (r.totalLeaveDays || 0), 0).toFixed(2),
    );
    const totalCompanyOtHours = Number(
      records.reduce((s, r) => s + (r.totalApprovedOtHours || 0), 0).toFixed(2),
    );
    const totalCompanyWorkHours = Number(
      records.reduce((s, r) => s + (r.totalWorkHours || 0), 0).toFixed(2),
    );

    return {
      ...rawData,
      records,
      summary: {
        ...rawData.summary,
        totalEmployees,
        totalCompanyWorkDays,
        totalCompanyLeaveDays,
        totalCompanyOtHours,
        totalCompanyWorkHours,
        averageWorkDays:
          totalEmployees > 0 ? Number((totalCompanyWorkDays / totalEmployees).toFixed(2)) : 0,
        averageHoursPerEmployee:
          totalEmployees > 0 ? Number((totalCompanyWorkHours / totalEmployees).toFixed(2)) : 0,
      },
    };
  }

  async exportMonthly(
    targetMonth?: string,
    filters?: { department?: string; search?: string },
  ) {
    const rawData = await this.getMonthlySummary(targetMonth);
    const data = this.filterMonthlyExportData(rawData, filters);
    const deptSuffix = filters?.department?.trim() ? ` - ${filters.department.trim()}` : '';
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Attendance Direct Sync Service';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet(`Cong thang ${data.month}`, {
      pageSetup: {
        orientation: 'landscape',
        fitToPage: true,
      },
    });

    // STT, Mã NV, Tên, PB + 1..N + Tổng công, Nghỉ phép, Giờ OT, Tổng quẹt
    const totalCols = 4 + data.daysInMonth + 4;

    // Title Row
    worksheet.mergeCells(1, 1, 1, totalCols);
    const titleCell = worksheet.getCell('A1');
    titleCell.value = `BẢNG TỔNG HỢP KÝ HIỆU CÔNG THÁNG ${data.month}${deptSuffix} (TÍCH HỢP ĐƠN TỪ)`;
    titleCell.font = { bold: true, size: 16, color: { argb: 'FF1F4E78' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(1).height = 32;

    // Subtitle Row
    worksheet.mergeCells(2, 1, 2, totalCols);
    const subtitleCell = worksheet.getCell('A2');
    subtitleCell.value = `Tổng NV: ${data.summary.totalEmployees} | Tổng công: ${data.summary.totalCompanyWorkDays} ngày | Tổng phép: ${data.summary.totalCompanyLeaveDays} ngày | Tổng OT: ${data.summary.totalCompanyOtHours} giờ | Công TB: ${data.summary.averageWorkDays} ngày/người`;
    subtitleCell.font = { italic: true, size: 11, color: { argb: 'FF555555' } };
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(2).height = 20;

    worksheet.addRow([]); // Row 3

    // Row 4: Main header
    const headerRow1 = [
      'STT',
      'Mã NV',
      'Họ và Tên',
      'Phòng Ban',
      ...data.daysMeta.map((d) => String(d.day)),
      'Tổng Công',
      'Nghỉ Phép',
      'Tăng Ca OT',
      'Tổng Quẹt',
    ];

    const headerRow2 = [
      '',
      '',
      '',
      '',
      ...data.daysMeta.map((d) => d.dayOfWeek),
      '(Ngày)',
      '(Ngày)',
      '(Giờ)',
      '(Lượt)',
    ];

    worksheet.addRow(headerRow1);
    worksheet.addRow(headerRow2);

    worksheet.mergeCells('A4:A5');
    worksheet.mergeCells('B4:B5');
    worksheet.mergeCells('C4:C5');
    worksheet.mergeCells('D4:D5');

    const row4 = worksheet.getRow(4);
    const row5 = worksheet.getRow(5);
    row4.height = 24;
    row5.height = 20;

    for (let colIdx = 1; colIdx <= totalCols; colIdx += 1) {
      const c1 = row4.getCell(colIdx);
      const c2 = row5.getCell(colIdx);
      [c1, c2].forEach((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF1F4E78' },
        };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });
    }

    // Highlight Weekend Header
    data.daysMeta.forEach((d, idx) => {
      const colIdx = 5 + idx;
      if (d.isWeekend) {
        const c1 = row4.getCell(colIdx);
        const c2 = row5.getCell(colIdx);
        [c1, c2].forEach((c) => {
          c.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFC00000' },
          };
        });
      }
    });

    // Data rows
    data.records.forEach((record) => {
      const rowValues = [
        record.stt,
        record.employeeCode,
        record.employeeName,
        record.departmentName,
        ...data.daysMeta.map((d) => record.days[d.day]?.code || ''),
        record.totalDaysWorked,
        record.totalLeaveDays,
        record.totalApprovedOtHours,
        record.totalPunches,
      ];
      const addedRow = worksheet.addRow(rowValues);
      addedRow.height = 20;

      data.daysMeta.forEach((d, idx) => {
        const colIdx = 5 + idx;
        const cell = addedRow.getCell(colIdx);
        const code = String(cell.value || '');

        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        if (d.isWeekend || code === 'CN') {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF9ECEC' },
          };
        } else if (code === '1' || code.startsWith('1+') || code === '0.5' || code.startsWith('0.5') || code === 'X' || code === '1/2X') {
          cell.font = { bold: true, color: { argb: 'FF006100' } }; // Green
        } else if (['CT', 'HN', 'BN', 'HB', 'TX', '1/2TX', 'H', '1/2H'].some((k) => code.includes(k))) {
          cell.font = { bold: true, color: { argb: 'FF1F4E78' } }; // Blue
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFDDEBF7' },
          };
        } else if (['P', '1/2P', 'NL', 'CĐ', 'Cn', 'NB', 'NBLT', 'Ô', 'TS', '1/2TS', 'DS'].some((k) => code.includes(k))) {
          cell.font = { bold: true, color: { argb: 'FF9C6500' } }; // Amber
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFFFEB9C' },
          };
        } else if (code === 'Ro' || code === 'N' || code === 'V') {
          cell.font = { bold: true, color: { argb: 'FF9C0006' } }; // Red
        }
      });

      // Align static cols
      addedRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
      addedRow.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
      addedRow.getCell(3).alignment = { horizontal: 'left', vertical: 'middle' };
      addedRow.getCell(4).alignment = { horizontal: 'left', vertical: 'middle' };

      // Total cols
      for (let i = totalCols - 3; i <= totalCols; i += 1) {
        addedRow.getCell(i).alignment = { horizontal: 'center', vertical: 'middle' };
      }
      addedRow.getCell(totalCols - 3).font = { bold: true, color: { argb: 'FF1F4E78' } };
    });

    // Column widths
    worksheet.getColumn(1).width = 6;
    worksheet.getColumn(2).width = 12;
    worksheet.getColumn(3).width = 24;
    worksheet.getColumn(4).width = 18;
    for (let i = 5; i < 5 + data.daysInMonth; i += 1) {
      worksheet.getColumn(i).width = 4.5;
    }
    worksheet.getColumn(totalCols - 3).width = 12; // Tổng công
    worksheet.getColumn(totalCols - 2).width = 12; // Nghỉ phép
    worksheet.getColumn(totalCols - 1).width = 12; // Giờ OT
    worksheet.getColumn(totalCols).width = 12;     // Tổng quẹt

    // Borders
    for (let rowIndex = 4; rowIndex <= worksheet.rowCount; rowIndex += 1) {
      const row = worksheet.getRow(rowIndex);
      for (let colIdx = 1; colIdx <= totalCols; colIdx += 1) {
        const cell = row.getCell(colIdx);
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFD9D9D9' } },
          left: { style: 'thin', color: { argb: 'FFD9D9D9' } },
          bottom: { style: 'thin', color: { argb: 'FFD9D9D9' } },
          right: { style: 'thin', color: { argb: 'FFD9D9D9' } },
        };
      }
    }

    worksheet.views = [{ state: 'frozen', xSplit: 4, ySplit: 5 }];

    // Sheet 2: Quy định Ký hiệu & Lỗi chấm công chính thức
    const refSheet = workbook.addWorksheet('Ki hieu & Loi cham cong');
    refSheet.addRow(['QUY ĐỊNH KÝ HIỆU CHẤM CÔNG CHÍNH THỨC']).font = { bold: true, size: 13, color: { argb: 'FF1F4E78' } };
    refSheet.addRow(['Ký hiệu chính', 'Nửa ngày', 'Diễn giải', 'Hưởng lương']);
    refSheet.getRow(2).font = { bold: true };
    ATTENDANCE_SYMBOLS.forEach((sym) => {
      refSheet.addRow([sym.code, sym.halfCode || '', sym.label, sym.paid ? 'Có' : 'Không / BHXH']);
    });
    refSheet.addRow([]);
    refSheet.addRow(['CÁC LỖI CHẤM CÔNG (SHEET 2)']).font = { bold: true, size: 12, color: { argb: 'FF9C0006' } };
    ATTENDANCE_ERROR_RULES.forEach((rule) => {
      refSheet.addRow([rule.title, rule.description]);
    });
    refSheet.getColumn(1).width = 24;
    refSheet.getColumn(2).width = 16;
    refSheet.getColumn(3).width = 48;
    refSheet.getColumn(4).width = 16;

    const output = await workbook.xlsx.writeBuffer();
    const buffer = Buffer.isBuffer(output) ? output : Buffer.from(output);

    return {
      filename: `bang-cham-cong-thang-${data.month}.xlsx`,
      buffer,
    };
  }

  async exportMonthlyHours(
    targetMonth?: string,
    filters?: { department?: string; search?: string },
  ) {
    const rawData = await this.getMonthlySummary(targetMonth);
    const data = this.filterMonthlyExportData(rawData, filters);
    const deptSuffix = filters?.department?.trim() ? ` - ${filters.department.trim()}` : '';
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Attendance Direct Sync Service';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet(`So gio lam viec ${data.month}`, {
      pageSetup: {
        orientation: 'landscape',
        fitToPage: true,
      },
    });

    // STT, Mã NV, Tên, PB + 1..N + Tổng giờ, Tăng ca OT, Tổng ngày, Giờ TB/ngày
    const totalCols = 4 + data.daysInMonth + 4;

    // Title Row
    worksheet.mergeCells(1, 1, 1, totalCols);
    const titleCell = worksheet.getCell('A1');
    titleCell.value = `BẢNG TỔNG HỢP SỐ GIỜ LÀM VIỆC THÁNG ${data.month}${deptSuffix} (TÍCH HỢP TĂNG CA OT)`;
    titleCell.font = { bold: true, size: 16, color: { argb: 'FF1F4E78' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(1).height = 32;

    // Subtitle Row
    worksheet.mergeCells(2, 1, 2, totalCols);
    const subtitleCell = worksheet.getCell('A2');
    subtitleCell.value = `Tổng số nhân sự: ${data.summary.totalEmployees} | Tổng giờ làm: ${data.summary.totalCompanyWorkHours} giờ | Tổng OT: ${data.summary.totalCompanyOtHours} giờ | Giờ TB: ${data.summary.averageHoursPerEmployee} giờ/người`;
    subtitleCell.font = { italic: true, size: 11, color: { argb: 'FF555555' } };
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(2).height = 20;

    worksheet.addRow([]); // Blank row 3

    // Row 4 & 5
    const headerRow1 = [
      'STT',
      'Mã NV',
      'Họ và Tên',
      'Phòng Ban',
      ...data.daysMeta.map((d) => String(d.day)),
      'Tổng Giờ',
      'Tăng Ca OT',
      'Tổng Ngày',
      'Giờ TB/Ngày',
    ];

    const headerRow2 = [
      '',
      '',
      '',
      '',
      ...data.daysMeta.map((d) => d.dayOfWeek),
      '(Giờ)',
      '(Giờ)',
      '(Ngày)',
      '(Giờ/Ngày)',
    ];

    worksheet.addRow(headerRow1);
    worksheet.addRow(headerRow2);

    worksheet.mergeCells('A4:A5');
    worksheet.mergeCells('B4:B5');
    worksheet.mergeCells('C4:C5');
    worksheet.mergeCells('D4:D5');

    const row4 = worksheet.getRow(4);
    const row5 = worksheet.getRow(5);
    row4.height = 24;
    row5.height = 20;

    for (let colIdx = 1; colIdx <= totalCols; colIdx += 1) {
      const c1 = row4.getCell(colIdx);
      const c2 = row5.getCell(colIdx);
      [c1, c2].forEach((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF1F4E78' },
        };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });
    }

    // Highlight Weekend Header
    data.daysMeta.forEach((d, idx) => {
      const colIdx = 5 + idx;
      if (d.isWeekend) {
        const c1 = row4.getCell(colIdx);
        const c2 = row5.getCell(colIdx);
        [c1, c2].forEach((c) => {
          c.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFC00000' },
          };
        });
      }
    });

    const dayTotals: Record<number, number> = {};
    data.daysMeta.forEach((d) => {
      dayTotals[d.day] = 0;
    });

    // Data rows
    data.records.forEach((record) => {
      const rowValues = [
        record.stt,
        record.employeeCode,
        record.employeeName,
        record.departmentName,
        ...data.daysMeta.map((d) => {
          const ds = record.days[d.day];
          if (!ds) return '';
          if (ds.status === 'weekend') return ds.code || 'CN';
          if (ds.status === 'future') return '-';
          if (ds.status === 'leave') return ds.code;
          if (ds.status === 'absent') return '0';
          dayTotals[d.day] += ds.workHours;
          let val = ds.workHours > 0 ? String(ds.workHours) : ds.workHoursFormatted;
          if (ds.approvedOtHours) {
            val += ` (+${ds.approvedOtHours})`;
          }
          return val;
        }),
        record.totalWorkHours,
        record.totalApprovedOtHours,
        record.totalDaysWorked,
        record.averageHoursPerDay,
      ];
      const addedRow = worksheet.addRow(rowValues);
      addedRow.height = 20;

      data.daysMeta.forEach((d, idx) => {
        const colIdx = 5 + idx;
        const cell = addedRow.getCell(colIdx);
        const ds = record.days[d.day];

        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        if (d.isWeekend) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF9ECEC' },
          };
        } else if (ds?.approvedOtHours) {
          cell.font = { bold: true, color: { argb: 'FF7030A0' } }; // Purple for OT
        } else if (ds?.workHours && ds.workHours >= 8) {
          cell.font = { bold: true, color: { argb: 'FF006100' } };
        } else if (ds?.workHours && ds.workHours > 0) {
          cell.font = { color: { argb: 'FFB25900' } };
        } else if (ds?.status === 'work_confirm') {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFDDEBF7' },
          };
          cell.font = { bold: true, color: { argb: 'FF1F4E78' } };
        } else if (ds?.status === 'leave') {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFFFEB9C' },
          };
          cell.font = { bold: true, color: { argb: 'FF9C6500' } };
        } else if (ds?.status === 'absent') {
          cell.font = { color: { argb: 'FF9C0006' } };
        }
      });

      // Align static cols
      addedRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
      addedRow.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
      addedRow.getCell(3).alignment = { horizontal: 'left', vertical: 'middle' };
      addedRow.getCell(4).alignment = { horizontal: 'left', vertical: 'middle' };

      // Total cols
      for (let i = totalCols - 3; i <= totalCols; i += 1) {
        addedRow.getCell(i).alignment = { horizontal: 'center', vertical: 'middle' };
      }
      addedRow.getCell(totalCols - 3).font = { bold: true, color: { argb: 'FF1F4E78' } };
      addedRow.getCell(totalCols - 2).font = { bold: true, color: { argb: 'FF7030A0' } };
    });

    // Summary Total Row at the bottom
    const summaryRowValues = [
      '',
      '',
      'TỔNG GIỜ CÔNG TY',
      '',
      ...data.daysMeta.map((d) => Math.round(dayTotals[d.day] * 10) / 10),
      data.summary.totalCompanyWorkHours,
      data.summary.totalCompanyOtHours,
      data.summary.totalCompanyWorkDays,
      data.summary.averageHoursPerEmployee,
    ];
    const summaryRow = worksheet.addRow(summaryRowValues);
    summaryRow.height = 24;
    for (let c = 1; c <= totalCols; c += 1) {
      const cell = summaryRow.getCell(c);
      cell.font = { bold: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF2F2F2' },
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    }

    // Column widths
    worksheet.getColumn(1).width = 6;
    worksheet.getColumn(2).width = 12;
    worksheet.getColumn(3).width = 24;
    worksheet.getColumn(4).width = 18;
    for (let i = 5; i < 5 + data.daysInMonth; i += 1) {
      worksheet.getColumn(i).width = 6;
    }
    worksheet.getColumn(totalCols - 3).width = 12; // Tổng giờ
    worksheet.getColumn(totalCols - 2).width = 12; // Tăng ca OT
    worksheet.getColumn(totalCols - 1).width = 12; // Tổng ngày
    worksheet.getColumn(totalCols).width = 14;     // Giờ TB/ngày

    // Borders
    for (let rowIndex = 4; rowIndex <= worksheet.rowCount; rowIndex += 1) {
      const row = worksheet.getRow(rowIndex);
      for (let colIdx = 1; colIdx <= totalCols; colIdx += 1) {
        const cell = row.getCell(colIdx);
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFD9D9D9' } },
          left: { style: 'thin', color: { argb: 'FFD9D9D9' } },
          bottom: { style: 'thin', color: { argb: 'FFD9D9D9' } },
          right: { style: 'thin', color: { argb: 'FFD9D9D9' } },
        };
      }
    }

    worksheet.views = [{ state: 'frozen', xSplit: 4, ySplit: 5 }];

    // Sheet 2: Quy định Ký hiệu & Lỗi chấm công chính thức
    const refSheet = workbook.addWorksheet('Ki hieu & Loi cham cong');
    refSheet.addRow(['QUY ĐỊNH KÝ HIỆU CHẤM CÔNG CHÍNH THỨC']).font = { bold: true, size: 13, color: { argb: 'FF1F4E78' } };
    refSheet.addRow(['Ký hiệu chính', 'Nửa ngày', 'Diễn giải', 'Hưởng lương']);
    refSheet.getRow(2).font = { bold: true };
    ATTENDANCE_SYMBOLS.forEach((sym) => {
      refSheet.addRow([sym.code, sym.halfCode || '', sym.label, sym.paid ? 'Có' : 'Không / BHXH']);
    });
    refSheet.addRow([]);
    refSheet.addRow(['CÁC LỖI CHẤM CÔNG (SHEET 2)']).font = { bold: true, size: 12, color: { argb: 'FF9C0006' } };
    ATTENDANCE_ERROR_RULES.forEach((rule) => {
      refSheet.addRow([rule.title, rule.description]);
    });
    refSheet.getColumn(1).width = 24;
    refSheet.getColumn(2).width = 16;
    refSheet.getColumn(3).width = 48;
    refSheet.getColumn(4).width = 16;

    const output = await workbook.xlsx.writeBuffer();
    const buffer = Buffer.isBuffer(output) ? output : Buffer.from(output);

    return {
      filename: `bang-so-gio-lam-viec-thang-${data.month}.xlsx`,
      buffer,
    };
  }

  async exportMonthlyOt(
    targetMonth?: string,
    filters?: { department?: string; search?: string },
  ) {
    const rawData = await this.getMonthlySummary(targetMonth);
    const data = this.filterMonthlyExportData(rawData, filters);
    const deptSuffix = filters?.department?.trim() ? ` - ${filters.department.trim()}` : '';
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Attendance Direct Sync Service';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet(`Tang ca thang ${data.month}`, {
      pageSetup: {
        orientation: 'landscape',
        fitToPage: true,
      },
    });

    const totalCols = 4 + data.daysInMonth + 5;

    worksheet.mergeCells(1, 1, 1, totalCols);
    const titleCell = worksheet.getCell('A1');
    titleCell.value = `BÁO CÁO TĂNG CA THEO GIỜ THÁNG ${data.month}${deptSuffix}`;
    titleCell.font = { bold: true, size: 16, color: { argb: 'FF5B21B6' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(1).height = 32;

    const totalOt = Number(
      data.records.reduce((s, r) => s + Number(r.totalApprovedOtHours || 0), 0).toFixed(2),
    );
    const totalSun = Number(
      data.records.reduce((s, r) => s + Number(r.totalSundayHours || 0), 0).toFixed(2),
    );
    const totalHol = Number(
      data.records.reduce((s, r) => s + Number(r.totalHolidayHours || 0), 0).toFixed(2),
    );

    worksheet.mergeCells(2, 1, 2, totalCols);
    const subtitleCell = worksheet.getCell('A2');
    subtitleCell.value = `Tổng nhân sự: ${data.summary.totalEmployees} | OT Thường: ${totalOt}h | Làm thêm CN: ${totalSun}h | Làm thêm Lễ: ${totalHol}h | Tổng cộng: ${(totalOt + totalSun + totalHol).toFixed(2)}h`;
    subtitleCell.font = { italic: true, size: 11, color: { argb: 'FF555555' } };
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(2).height = 20;

    worksheet.addRow([]);

    const headerRow1 = [
      'STT',
      'Mã NV',
      'Họ và Tên',
      'Phòng Ban',
      ...data.daysMeta.map((d) => String(d.day)),
      'OT Thường',
      'OT CN',
      'OT Lễ',
      'Tổng Tăng Ca',
      'Số Ngày OT',
    ];
    const headerRow2 = [
      '',
      '',
      '',
      '',
      ...data.daysMeta.map((d) => d.dayOfWeek),
      '(Giờ)',
      '(Giờ)',
      '(Giờ)',
      '(Giờ)',
      '(Ngày)',
    ];

    worksheet.addRow(headerRow1);
    worksheet.addRow(headerRow2);
    worksheet.mergeCells('A4:A5');
    worksheet.mergeCells('B4:B5');
    worksheet.mergeCells('C4:C5');
    worksheet.mergeCells('D4:D5');

    const row4 = worksheet.getRow(4);
    const row5 = worksheet.getRow(5);
    row4.height = 24;
    row5.height = 20;

    for (let colIdx = 1; colIdx <= totalCols; colIdx += 1) {
      [row4.getCell(colIdx), row5.getCell(colIdx)].forEach((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4C1D95' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' },
        };
      });
    }

    data.records.forEach((emp, idx) => {
      let otDaysCount = 0;
      const dayCells: Array<number | string> = data.daysMeta.map((d) => {
        const ds = emp.days[d.day];
        if (!ds) return '';
        const dayTotalOt = Number(
          (Number(ds.otHours || 0) + Number(ds.sundayHours || 0) + Number(ds.holidayHours || 0)).toFixed(2),
        );
        if (dayTotalOt > 0) {
          otDaysCount++;
          return dayTotalOt;
        }
        return '';
      });

      const empOt = Number(emp.totalApprovedOtHours || 0);
      const empSun = Number(emp.totalSundayHours || 0);
      const empHol = Number(emp.totalHolidayHours || 0);
      const empGrandOt = Number((empOt + empSun + empHol).toFixed(2));

      const r = worksheet.addRow([
        idx + 1,
        emp.employeeCode,
        emp.employeeName,
        emp.departmentName || '',
        ...dayCells,
        empOt,
        empSun,
        empHol,
        empGrandOt,
        otDaysCount,
      ]);

      r.height = 20;
      r.eachCell({ includeEmpty: true }, (cell, colIdx) => {
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
        if (colIdx >= 5 && colIdx <= 4 + data.daysInMonth) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          if (typeof cell.value === 'number' && cell.value > 0) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDE9FE' } };
            cell.font = { bold: true, color: { argb: 'FF6D28D9' }, size: 10 };
          }
        } else if (colIdx > 4 + data.daysInMonth) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          cell.font = { bold: true, size: 10 };
        }
      });
    });

    worksheet.getColumn(1).width = 6;
    worksheet.getColumn(2).width = 12;
    worksheet.getColumn(3).width = 24;
    worksheet.getColumn(4).width = 16;
    for (let i = 5; i <= 4 + data.daysInMonth; i++) {
      worksheet.getColumn(i).width = 6.5;
    }
    for (let i = 5 + data.daysInMonth; i <= totalCols; i++) {
      worksheet.getColumn(i).width = 13;
    }

    const output = await workbook.xlsx.writeBuffer();
    const buffer = Buffer.isBuffer(output) ? output : Buffer.from(output);

    return {
      filename: `bao-cao-tang-ca-thang-${data.month}.xlsx`,
      buffer,
    };
  }

  async saveOtOverride(
    dto: {
      employeeCode: string;
      workDate: string;
      otHours: number;
      sundayHours?: number;
      holidayHours?: number;
      note?: string;
    },
    actor: { role?: string; department?: string; employeeCode?: string },
  ) {
    await this.ensureOtTables();
    const role = String(actor.role || '').toLowerCase();
    if (!['admin', 'director', 'manager'].includes(role)) {
      throw new BadRequestException(
        role === 'hr'
          ? 'HR chỉ có quyền xem và xuất báo cáo, không có quyền chỉnh sửa giờ tăng ca.'
          : 'Bạn không có quyền chỉnh sửa giờ tăng ca.',
      );
    }

    const code = String(dto.employeeCode || '').trim();
    const workDate = String(dto.workDate || '').trim();
    const monthPeriod = workDate.slice(0, 7);
    if (!code || !/^\d{4}-\d{2}-\d{2}$/.test(workDate)) {
      throw new BadRequestException('Thiếu mã nhân viên hoặc ngày không hợp lệ (YYYY-MM-DD).');
    }

    const [empRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT nv.employee_code AS MaNhanVien, nv.job_title AS ChucVu, pb.name AS departmentName, s.isWorker
       FROM employees nv
       LEFT JOIN departments pb ON pb.department_code = nv.department_code
       LEFT JOIN att_payroll_salaries s ON s.employeeCode = nv.employee_code
       WHERE nv.employee_code = ?
       LIMIT 1`,
      [code],
    );
    if (empRows.length === 0) {
      throw new BadRequestException(`Không tìm thấy nhân viên ${code}`);
    }

    const emp = empRows[0];
    const deptName = String(emp.departmentName || '').trim();
    const chucVu = String(emp.ChucVu || '').trim().toUpperCase();
    const deptUpper = deptName.toUpperCase();
    const isPiecework =
      emp.isWorker !== null && emp.isWorker !== undefined
        ? Number(emp.isWorker) === 1
        : chucVu === 'CN' || deptUpper.startsWith('PX') || deptUpper.includes('XƯỞNG');

    if (!isPiecework && role === 'manager') {
      throw new BadRequestException(
        'Chỉ nhân viên xưởng / công nhân / nhóm hưởng lương khoán mới được chỉnh sửa OT trực tiếp.',
      );
    }

    if (role === 'manager' && actor.department) {
      const actorDept = decodeURIComponent(actor.department).trim();
      if (actorDept && deptName && actorDept !== deptName) {
        throw new BadRequestException(
          `Quản đốc chỉ được chỉnh sửa tăng ca cho nhân sự thuộc bộ phận ${actorDept}.`,
        );
      }
    }

    const [lockRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT departmentName, isLocked FROM att_ot_month_locks
       WHERE monthPeriod = ? AND departmentName IN (?, 'ALL') AND isLocked = 1`,
      [monthPeriod, deptName],
    );
    if (lockRows.length > 0) {
      throw new BadRequestException(
        `Bảng tăng ca tháng ${monthPeriod} đã được khóa chốt, không thể chỉnh sửa!`,
      );
    }

    const otHours = Math.max(0, Number(dto.otHours || 0));
    const sundayHours = Math.max(0, Number(dto.sundayHours || 0));
    const holidayHours = Math.max(0, Number(dto.holidayHours || 0));

    await this.pool.execute(
      `INSERT INTO att_ot_overrides (monthPeriod, employeeCode, workDate, otHours, sundayHours, holidayHours, note, updatedBy)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         otHours = VALUES(otHours),
         sundayHours = VALUES(sundayHours),
         holidayHours = VALUES(holidayHours),
         note = VALUES(note),
         updatedBy = VALUES(updatedBy)`,
      [
        monthPeriod,
        code,
        workDate,
        otHours,
        sundayHours,
        holidayHours,
        dto.note?.trim() || null,
        actor.employeeCode || role || 'system',
      ],
    );

    return {
      success: true,
      employeeCode: code,
      workDate,
      otHours,
      sundayHours,
      holidayHours,
    };
  }

  async setOtMonthLock(
    dto: { month: string; departmentName?: string; lock: boolean },
    actor: { role?: string; department?: string; employeeCode?: string },
  ) {
    await this.ensureOtTables();
    const role = String(actor.role || '').toLowerCase();
    if (!['admin', 'director', 'manager'].includes(role)) {
      throw new BadRequestException(
        role === 'hr'
          ? 'HR chỉ có quyền xem và xuất báo cáo, không có quyền khóa/mở khóa bảng tăng ca.'
          : 'Bạn không có quyền khóa chốt bảng tăng ca.',
      );
    }
    if (!dto.lock && role === 'manager') {
      throw new BadRequestException('Quản lý chỉ có quyền khóa chốt; vui lòng liên hệ HR/Admin nếu cần mở khóa.');
    }
    const month = String(dto.month || '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      throw new BadRequestException('Tháng không hợp lệ (YYYY-MM).');
    }

    const targetDept =
      role === 'manager' && actor.department
        ? decodeURIComponent(actor.department).trim()
        : dto.departmentName?.trim() || 'ALL';

    await this.pool.execute(
      `INSERT INTO att_ot_month_locks (monthPeriod, departmentName, isLocked, lockedBy, lockedAt)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         isLocked = VALUES(isLocked),
         lockedBy = VALUES(lockedBy),
         lockedAt = VALUES(lockedAt)`,
      [
        month,
        targetDept,
        dto.lock ? 1 : 0,
        dto.lock ? actor.employeeCode || role : null,
        dto.lock ? new Date() : null,
      ],
    );

    return {
      success: true,
      month,
      departmentName: targetDept,
      isLocked: Boolean(dto.lock),
    };
  }

  private addDays(date: string, days: number): string {
    const [year, month, day] = date.split('-').map((part) =>
      Number.parseInt(part, 10),
    );
    const parsedDate = new Date(year, month - 1, day + days);
    return [
      parsedDate.getFullYear(),
      String(parsedDate.getMonth() + 1).padStart(2, '0'),
      String(parsedDate.getDate()).padStart(2, '0'),
    ].join('-');
  }

  private formatTime(value: string): string {
    return value.slice(11, 19);
  }
}
