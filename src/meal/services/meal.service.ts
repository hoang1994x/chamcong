import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPool, Pool, PoolOptions, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import * as ExcelJS from 'exceljs';
import { AttendanceSummaryService } from '../../attendance/services/attendance-summary.service';
import { AttendanceSyncService } from '../../attendance/services/attendance-sync.service';

export type MealCutRegime = {
  id: number;
  employeeCode: string;
  employeeName?: string;
  departmentName?: string;
  reason: string;
  startDate: string;
  endDate: string;
  note: string;
};

export type MealMonthlySettings = {
  year: number;
  month: number;
  unitPrice: number;
  vatPercent: number;
};

const VN_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

function readThreeDigits(num: number, full: boolean): string {
  const tram = Math.floor(num / 100);
  const chuc = Math.floor((num % 100) / 10);
  const donvi = num % 10;
  let res = '';
  if (tram > 0 || full) {
    res += `${VN_DIGITS[tram]} trăm `;
  }
  if (chuc > 1) {
    res += `${VN_DIGITS[chuc]} mươi `;
    if (donvi === 1) res += 'mốt ';
    else if (donvi === 5) res += 'lăm ';
    else if (donvi > 0) res += `${VN_DIGITS[donvi]} `;
  } else if (chuc === 1) {
    res += 'mười ';
    if (donvi === 5) res += 'lăm ';
    else if (donvi > 0) res += `${VN_DIGITS[donvi]} `;
  } else if (donvi > 0) {
    if (tram > 0 || full) res += 'lẻ ';
    res += `${VN_DIGITS[donvi]} `;
  }
  return res.trim();
}

export function numberToVietnameseWords(amount: number): string {
  const n = Math.round(Number(amount) || 0);
  if (n <= 0) return 'Không đồng.';
  const units = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ'];
  const groups: number[] = [];
  let temp = n;
  while (temp > 0) {
    groups.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] > 0) {
      const full = i < groups.length - 1;
      parts.push(`${readThreeDigits(groups[i], full)}${units[i]}`);
    }
  }
  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)} đồng.`;
}

function getWeekdayLabel(year: number, month: number, day: number): string {
  const d = new Date(year, month - 1, day).getDay();
  if (d === 0) return 'CN';
  return `Thứ ${d + 1}`;
}

@Injectable()
export class MealService implements OnModuleInit {
  private readonly logger = new Logger(MealService.name);
  private readonly pool: Pool;
  private readonly mealCutoffTime: string;
  private readonly mealCutoffSeconds: number;
  private initPromise?: Promise<void>;

  constructor(
    configService: ConfigService,
    private readonly attendanceSummaryService: AttendanceSummaryService,
    private readonly attendanceSyncService: AttendanceSyncService,
  ) {
    const rawCutoff = String(configService.get<string>('MEAL_SYNC_CUTOFF_TIME', '09:00') || '09:00').trim();
    const parsedCutoff = this.parseTimeToSeconds(rawCutoff);
    this.mealCutoffTime = parsedCutoff !== null ? rawCutoff : '09:00';
    this.mealCutoffSeconds = parsedCutoff !== null ? parsedCutoff : 9 * 3600;

    const mysqlPort = Number.parseInt(configService.get<string>('MYSQL_PORT', '3306'), 10);
    const options: PoolOptions = {
      host: configService.get<string>('MYSQL_HOST', '127.0.0.1'),
      port: Number.isNaN(mysqlPort) ? 3306 : mysqlPort,
      user: configService.get<string>('MYSQL_USER', 'root'),
      password: configService.get<string>('MYSQL_PASSWORD', ''),
      database: configService.get<string>('MYSQL_DATABASE', 'mitacosql'),
      charset: 'utf8mb4',
      connectionLimit: 10,
      dateStrings: true,
      waitForConnections: true,
    };
    this.pool = createPool(options);
  }

  onModuleInit() {
    this.attendanceSyncService.registerPostSyncHook(async (syncResult) => {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const res = await this.syncFromAttendance(year, month, false);
      this.logger.log(
        `Auto-synced meal attendance after ${syncResult.trigger} attendance sync (${month}/${year}, cutoff < ${this.mealCutoffTime}): ${res.syncedCells} cells`,
      );
    });
  }

  private parseTimeToSeconds(raw: string | undefined | null): number | null {
    if (!raw) return null;
    const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(raw).trim());
    if (!match) return null;
    const h = Number.parseInt(match[1], 10);
    const m = Number.parseInt(match[2], 10);
    const s = match[3] ? Number.parseInt(match[3], 10) : 0;
    if (h < 0 || h > 23 || m < 0 || m > 59 || s < 0 || s > 59) return null;
    return h * 3600 + m * 60 + s;
  }

  private isCheckInBeforeCutoff(checkIn?: string, punchTimes?: string[]): boolean {
    const candidates: string[] = [];
    if (checkIn) candidates.push(checkIn);
    if (Array.isArray(punchTimes)) {
      for (const t of punchTimes) {
        if (t) candidates.push(t);
      }
    }
    let earliestSeconds: number | null = null;
    for (const c of candidates) {
      const sec = this.parseTimeToSeconds(c);
      if (sec !== null && (earliestSeconds === null || sec < earliestSeconds)) {
        earliestSeconds = sec;
      }
    }
    return earliestSeconds !== null && earliestSeconds < this.mealCutoffSeconds;
  }

  private ensureInitialized() {
    if (!this.initPromise) {
      this.initPromise = this.initialize().catch((err) => {
        this.initPromise = undefined;
        throw err;
      });
    }
    return this.initPromise;
  }

  private async initialize() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_meal_daily_records (
        id INT AUTO_INCREMENT PRIMARY KEY,
        year INT NOT NULL,
        month INT NOT NULL,
        employeeCode VARCHAR(64) NOT NULL,
        day INT NOT NULL,
        symbol VARCHAR(16) NOT NULL DEFAULT '',
        note VARCHAR(255) NULL,
        updatedBy VARCHAR(64) NULL,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_meal_emp_day (year, month, employeeCode, day),
        INDEX idx_meal_ym (year, month)
      ) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_meal_extra_rows (
        id INT AUTO_INCREMENT PRIMARY KEY,
        year INT NOT NULL,
        month INT NOT NULL,
        rowType ENUM('GUEST', 'ALLOWANCE') NOT NULL DEFAULT 'GUEST',
        label VARCHAR(128) NOT NULL,
        day INT NOT NULL,
        value VARCHAR(32) NOT NULL DEFAULT '',
        paymentStatus VARCHAR(64) NULL,
        unitPrice INT NULL,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_meal_extra_day (year, month, rowType, label, day)
      ) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_meal_cut_regimes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employeeCode VARCHAR(64) NOT NULL,
        reason VARCHAR(255) NOT NULL,
        startDate DATE NOT NULL,
        endDate DATE NOT NULL,
        note VARCHAR(255) NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_meal_regime_emp (employeeCode)
      ) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_meal_monthly_settings (
        year INT NOT NULL,
        month INT NOT NULL,
        unitPrice INT NOT NULL DEFAULT 30000,
        vatPercent DECIMAL(5,2) NOT NULL DEFAULT 8.00,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (year, month)
      ) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  async getMonthlySettings(year: number, month: number): Promise<MealMonthlySettings> {
    await this.ensureInitialized();
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT year, month, unitPrice, vatPercent FROM att_meal_monthly_settings WHERE year = ? AND month = ?`,
      [year, month],
    );
    if (rows.length > 0) {
      return {
        year: Number(rows[0].year),
        month: Number(rows[0].month),
        unitPrice: Number(rows[0].unitPrice),
        vatPercent: Number(rows[0].vatPercent),
      };
    }
    return { year, month, unitPrice: 30000, vatPercent: 8 };
  }

  async updateMonthlySettings(
    year: number,
    month: number,
    dto: { unitPrice?: number; vatPercent?: number },
  ): Promise<MealMonthlySettings> {
    await this.ensureInitialized();
    const current = await this.getMonthlySettings(year, month);
    const unitPrice = Math.max(0, Math.round(Number(dto.unitPrice ?? current.unitPrice)));
    const vatPercent = Math.max(0, Math.min(100, Number(dto.vatPercent ?? current.vatPercent)));
    await this.pool.execute(
      `INSERT INTO att_meal_monthly_settings (year, month, unitPrice, vatPercent)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE unitPrice = VALUES(unitPrice), vatPercent = VALUES(vatPercent)`,
      [year, month, unitPrice, vatPercent],
    );
    return { year, month, unitPrice, vatPercent };
  }

  async listCutRegimes(): Promise<MealCutRegime[]> {
    await this.ensureInitialized();
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT r.id, r.employeeCode, nv.TenNhanVien AS employeeName, pb.TenPhongBan AS departmentName,
              r.reason, DATE_FORMAT(r.startDate, '%Y-%m-%d') AS startDate,
              DATE_FORMAT(r.endDate, '%Y-%m-%d') AS endDate, r.note
       FROM att_meal_cut_regimes r
       LEFT JOIN NHANVIEN nv ON TRIM(nv.MaNhanVien) COLLATE utf8mb4_unicode_ci = TRIM(r.employeeCode) COLLATE utf8mb4_unicode_ci
       LEFT JOIN PHONGBAN pb ON pb.MaPhongBan = nv.MaPhongBan
       ORDER BY r.endDate DESC, r.id DESC`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      employeeCode: String(r.employeeCode || '').trim(),
      employeeName: r.employeeName || '',
      departmentName: r.departmentName || '',
      reason: String(r.reason || ''),
      startDate: String(r.startDate || ''),
      endDate: String(r.endDate || ''),
      note: r.note || '',
    }));
  }

  async upsertCutRegime(dto: {
    id?: number;
    employeeCode: string;
    reason: string;
    startDate: string;
    endDate: string;
    note?: string;
  }): Promise<MealCutRegime> {
    await this.ensureInitialized();
    const code = String(dto.employeeCode || '').trim();
    if (dto.id) {
      await this.pool.execute(
        `UPDATE att_meal_cut_regimes
         SET employeeCode = ?, reason = ?, startDate = ?, endDate = ?, note = ?
         WHERE id = ?`,
        [code, dto.reason.trim(), dto.startDate, dto.endDate, dto.note?.trim() || null, dto.id],
      );
      const list = await this.listCutRegimes();
      return list.find((item) => item.id === dto.id) || list[0];
    }
    const [res] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO att_meal_cut_regimes (employeeCode, reason, startDate, endDate, note)
       VALUES (?, ?, ?, ?, ?)`,
      [code, dto.reason.trim(), dto.startDate, dto.endDate, dto.note?.trim() || null],
    );
    const list = await this.listCutRegimes();
    return list.find((item) => item.id === res.insertId) || list[0];
  }

  async deleteCutRegime(id: number) {
    await this.ensureInitialized();
    await this.pool.execute(`DELETE FROM att_meal_cut_regimes WHERE id = ?`, [id]);
    return { success: true };
  }

  async upsertDailyCell(dto: {
    year: number;
    month: number;
    employeeCode: string;
    day: number;
    symbol: string;
    note?: string;
    updatedBy?: string;
  }) {
    await this.ensureInitialized();
    const code = String(dto.employeeCode || '').trim();
    const sym = String(dto.symbol || '').trim().toUpperCase();
    await this.pool.execute(
      `INSERT INTO att_meal_daily_records (year, month, employeeCode, day, symbol, note, updatedBy)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         symbol = VALUES(symbol),
         note = COALESCE(VALUES(note), note),
         updatedBy = VALUES(updatedBy)`,
      [dto.year, dto.month, code, dto.day, sym, dto.note?.trim() || null, dto.updatedBy || null],
    );
    return { success: true };
  }

  async updateEmployeeNote(dto: { year: number; month: number; employeeCode: string; note: string }) {
    await this.ensureInitialized();
    const code = String(dto.employeeCode || '').trim();
    await this.pool.execute(
      `INSERT INTO att_meal_daily_records (year, month, employeeCode, day, symbol, note)
       VALUES (?, ?, ?, 0, '', ?)
       ON DUPLICATE KEY UPDATE note = VALUES(note)`,
      [dto.year, dto.month, code, dto.note.trim()],
    );
    return { success: true };
  }

  async upsertExtraRowCell(dto: {
    year: number;
    month: number;
    rowType: 'GUEST' | 'ALLOWANCE';
    label: string;
    day: number;
    value: string;
    paymentStatus?: string;
    unitPrice?: number;
  }) {
    await this.ensureInitialized();
    const label = String(dto.label || '').trim();
    const val = String(dto.value ?? '').trim();
    await this.pool.execute(
      `INSERT INTO att_meal_extra_rows (year, month, rowType, label, day, value, paymentStatus, unitPrice)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         value = VALUES(value),
         paymentStatus = COALESCE(VALUES(paymentStatus), paymentStatus),
         unitPrice = COALESCE(VALUES(unitPrice), unitPrice)`,
      [
        dto.year,
        dto.month,
        dto.rowType,
        label,
        dto.day,
        val,
        dto.paymentStatus ?? null,
        dto.unitPrice ?? null,
      ],
    );
    return { success: true };
  }

  async deleteExtraRow(year: number, month: number, rowType: string, label: string) {
    await this.ensureInitialized();
    await this.pool.execute(
      `DELETE FROM att_meal_extra_rows WHERE year = ? AND month = ? AND rowType = ? AND label = ?`,
      [year, month, rowType, label],
    );
    return { success: true };
  }

  async getMonthlyReport(year: number, month: number, department?: string) {
    await this.ensureInitialized();
    const daysInMonth = new Date(year, month, 0).getDate();
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;
    const daysMeta = Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      const dateStr = `${monthStr}-${String(day).padStart(2, '0')}`;
      return {
        day,
        date: dateStr,
        weekday: getWeekdayLabel(year, month, day),
        isSunday: new Date(year, month - 1, day).getDay() === 0,
      };
    });

    const settings = await this.getMonthlySettings(year, month);
    const regimes = await this.listCutRegimes();

    // Load employees
    const [empRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT TRIM(nv.MaNhanVien) AS employeeCode,
              nv.TenNhanVien AS employeeName,
              nv.MaPhongBan AS departmentCode,
              COALESCE(pb.TenPhongBan, 'Chưa phân bổ') AS departmentName
       FROM NHANVIEN nv
       LEFT JOIN PHONGBAN pb ON pb.MaPhongBan = nv.MaPhongBan
       WHERE COALESCE(nv.NghiViecTamThoi, 0) = 0
         AND COALESCE(nv.UserEnable, 'True') != 'False'
       ORDER BY pb.TenPhongBan ASC, nv.MaNhanVien ASC`,
    );

    // Load daily meal records
    const [dailyRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT employeeCode, day, symbol, note
       FROM att_meal_daily_records
       WHERE year = ? AND month = ?`,
      [year, month],
    );

    // Load approved MEAL_CUT requests in this month
    let mealCutRequests: RowDataPacket[] = [];
    try {
      const [reqRows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT TRIM(employeeCode) AS employeeCode, DATE_FORMAT(requestDate, '%Y-%m-%d') AS requestDate
         FROM ApprovedRequests
         WHERE requestType = 'MEAL_CUT'
           AND requestDate LIKE ?`,
        [`${monthStr}%`],
      );
      mealCutRequests = reqRows;
    } catch {
      // Ignore if ApprovedRequests hasn't been initialized yet
    }

    const reqCutMap = new Set<string>();
    for (const r of mealCutRequests) {
      reqCutMap.add(`${String(r.employeeCode || '').trim()}__${r.requestDate}`);
    }

    const dailyMap = new Map<string, Record<number, string>>();
    const noteMap = new Map<string, string>();
    for (const r of dailyRows) {
      const code = String(r.employeeCode || '').trim();
      const day = Number(r.day);
      if (day === 0 && r.note) {
        noteMap.set(code, String(r.note));
        continue;
      }
      if (!dailyMap.has(code)) dailyMap.set(code, {});
      dailyMap.get(code)![day] = String(r.symbol || '');
      if (r.note && !noteMap.has(code)) {
        noteMap.set(code, String(r.note));
      }
    }

    const filteredEmps = department
      ? empRows.filter((e) => String(e.departmentName || '') === department)
      : empRows;

    const dailyTotals: Record<number, number> = {};
    for (let d = 1; d <= daysInMonth; d++) dailyTotals[d] = 0;

    let dkpMealsTotal = 0;

    const records = filteredEmps.map((emp, idx) => {
      const code = String(emp.employeeCode || '').trim();
      const empDays = dailyMap.get(code) || {};
      const cells: Record<number, string> = {};

      let mealCount = 0;
      let tsDsCount = 0;
      let sickCount = 0;
      let stopWorkCount = 0;
      let otherLeaveCount = 0;
      let cutMealCount = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${monthStr}-${String(d).padStart(2, '0')}`;
        let sym = empDays[d] ?? '';

        // Auto-apply active CĐ regime or approved MEAL_CUT request if cell is empty
        if (!sym) {
          const inRegime = regimes.some(
            (rg) =>
              rg.employeeCode === code &&
              rg.startDate <= dateStr &&
              rg.endDate >= dateStr,
          );
          if (inRegime) {
            sym = 'CĐ';
          } else if (reqCutMap.has(`${code}__${dateStr}`)) {
            sym = 'CC';
          }
        }

        cells[d] = sym;
        const up = sym.toUpperCase();
        if (up === '1') {
          mealCount += 1;
          dailyTotals[d] += 1;
          dkpMealsTotal += 1;
        } else if (up === 'TS' || up === 'DS') {
          tsDsCount += 1;
        } else if (up === 'Ô' || up === 'O') {
          sickCount += 1;
        } else if (up === 'NG') {
          stopWorkCount += 1;
        } else if (up === 'N') {
          otherLeaveCount += 1;
        } else if (up === 'CC') {
          cutMealCount += 1;
        }
      }

      const totalLeaveCount = tsDsCount + sickCount + stopWorkCount + otherLeaveCount;

      return {
        stt: idx + 1,
        employeeCode: code,
        employeeName: String(emp.employeeName || ''),
        departmentCode: String(emp.departmentCode || ''),
        departmentName: String(emp.departmentName || ''),
        days: cells,
        mealCount,
        totalLeaveCount,
        tsDsCount,
        sickCount,
        stopWorkCount,
        otherLeaveCount,
        cutMealCount,
        note: noteMap.get(code) || '',
      };
    });

    // Extra rows (GUEST & ALLOWANCE)
    const [extraRowsRaw] = await this.pool.execute<RowDataPacket[]>(
      `SELECT rowType, label, day, value, paymentStatus, unitPrice
       FROM att_meal_extra_rows
       WHERE year = ? AND month = ?
       ORDER BY rowType ASC, label ASC, day ASC`,
      [year, month],
    );

    const extraMap = new Map<
      string,
      { rowType: 'GUEST' | 'ALLOWANCE'; label: string; days: Record<number, string>; paymentStatus: string; unitPrice: number }
    >();
    for (const r of extraRowsRaw) {
      const key = `${r.rowType}__${r.label}`;
      if (!extraMap.has(key)) {
        extraMap.set(key, {
          rowType: r.rowType as 'GUEST' | 'ALLOWANCE',
          label: String(r.label),
          days: {},
          paymentStatus: r.paymentStatus || '',
          unitPrice: Number(r.unitPrice || settings.unitPrice),
        });
      }
      const entry = extraMap.get(key)!;
      if (Number(r.day) > 0) entry.days[Number(r.day)] = String(r.value || '');
      if (r.paymentStatus) entry.paymentStatus = String(r.paymentStatus);
      if (r.unitPrice) entry.unitPrice = Number(r.unitPrice);
    }

    // Always ensure default GUEST rows exist even when only one of them has saved cells
    for (const lbl of ['THỜI VỤ', 'SINH VIÊN', 'KHÁCH']) {
      if (!extraMap.has(`GUEST__${lbl}`)) {
        extraMap.set(`GUEST__${lbl}`, {
          rowType: 'GUEST',
          label: lbl,
          days: {},
          paymentStatus: '',
          unitPrice: settings.unitPrice,
        });
      }
    }

    let guestMealsTotal = 0;
    const guestRows: Array<{
      label: string;
      days: Record<number, string>;
      total: number;
    }> = [];
    const allowanceRows: Array<{
      label: string;
      days: Record<number, string>;
      totalDays: number;
      unitPrice: number;
      totalAmount: number;
      paymentStatus: string;
    }> = [];

    for (const entry of extraMap.values()) {
      if (entry.rowType === 'GUEST') {
        let sum = 0;
        for (let d = 1; d <= daysInMonth; d++) {
          const v = Number(entry.days[d] || 0);
          if (!Number.isNaN(v) && v > 0) {
            sum += v;
            dailyTotals[d] += v;
            guestMealsTotal += v;
          }
        }
        guestRows.push({ label: entry.label, days: entry.days, total: sum });
      } else {
        let cnt = 0;
        for (let d = 1; d <= daysInMonth; d++) {
          const val = String(entry.days[d] || '').trim().toUpperCase();
          if (val && val !== 'CC' && val !== 'N') {
            const num = Number(val);
            cnt += !Number.isNaN(num) && num > 0 ? num : 1;
          }
        }
        allowanceRows.push({
          label: entry.label,
          days: entry.days,
          totalDays: cnt,
          unitPrice: entry.unitPrice,
          totalAmount: cnt * entry.unitPrice,
          paymentStatus: entry.paymentStatus,
        });
      }
    }

    const grandTotalMeals = dkpMealsTotal + guestMealsTotal;
    const dkpSubtotal = dkpMealsTotal * settings.unitPrice;
    const guestSubtotal = guestMealsTotal * settings.unitPrice;
    const totalSubtotal = dkpSubtotal + guestSubtotal;
    const vatAmount = Math.round((totalSubtotal * settings.vatPercent) / 100);
    const totalPayment = totalSubtotal + vatAmount;

    const departments = Array.from(
      new Set(empRows.map((e) => String(e.departmentName || '')).filter(Boolean)),
    ).sort();

    return {
      year,
      month,
      daysInMonth,
      daysMeta,
      departments,
      settings,
      records,
      guestRows,
      allowanceRows,
      dailyTotals,
      grandTotalMeals,
      costSummary: {
        dkpMeals: dkpMealsTotal,
        guestMeals: guestMealsTotal,
        totalMeals: grandTotalMeals,
        unitPrice: settings.unitPrice,
        vatPercent: settings.vatPercent,
        dkpSubtotal,
        guestSubtotal,
        totalSubtotal,
        vatAmount,
        totalPayment,
        amountInWords: numberToVietnameseWords(totalPayment),
      },
    };
  }

  async syncFromAttendance(year: number, month: number, overwriteManual = false) {
    await this.ensureInitialized();
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;
    const summary = await this.attendanceSummaryService.getMonthlySummary(monthStr);
    const regimes = await this.listCutRegimes();

    // Load approved MEAL_CUT requests
    let reqCutMap = new Set<string>();
    try {
      const [reqRows] = await this.pool.execute<RowDataPacket[]>(
        `SELECT TRIM(employeeCode) AS employeeCode, DATE_FORMAT(requestDate, '%Y-%m-%d') AS requestDate
         FROM ApprovedRequests
         WHERE requestType = 'MEAL_CUT' AND requestDate LIKE ?`,
        [`${monthStr}%`],
      );
      reqCutMap = new Set(reqRows.map((r) => `${String(r.employeeCode || '').trim()}__${r.requestDate}`));
    } catch {
      // Ignore
    }

    const manualEditedMap = new Set<string>();
    if (!overwriteManual) {
      const [existing] = await this.pool.execute<RowDataPacket[]>(
        `SELECT employeeCode, day, symbol, updatedBy FROM att_meal_daily_records WHERE year = ? AND month = ? AND day > 0`,
        [year, month],
      );
      for (const r of existing) {
        if (String(r.symbol || '').trim() !== '' && r.updatedBy && r.updatedBy !== 'SYSTEM_SYNC') {
          manualEditedMap.add(`${String(r.employeeCode || '').trim()}__${r.day}`);
        }
      }
    }

    let syncedCells = 0;
    const daysInMonth = new Date(year, month, 0).getDate();

    for (const emp of summary.records || []) {
      const code = String(emp.employeeCode || '').trim();
      if (!code) continue;

      for (let d = 1; d <= daysInMonth; d++) {
        if (!overwriteManual && manualEditedMap.has(`${code}__${d}`)) {
          continue;
        }
        const dateStr = `${monthStr}-${String(d).padStart(2, '0')}`;
        const dayInfo = emp.days?.[d];
        let symbol = '';

        // 1. Check active CĐ regime
        const inRegime = regimes.some(
          (rg) => rg.employeeCode === code && rg.startDate <= dateStr && rg.endDate >= dateStr,
        );
        if (inRegime) {
          symbol = 'CĐ';
        } else if (reqCutMap.has(`${code}__${dateStr}`)) {
          // 2. Approved MEAL_CUT request
          symbol = 'CC';
        } else if (dayInfo) {
          if (dayInfo.status === 'present') {
            // Nguyên tắc: chỉ chấm ăn cho nhân viên chấm công vào trước giờ chốt (mặc định 09:00)
            if (this.isCheckInBeforeCutoff(dayInfo.checkIn, dayInfo.punchTimes)) {
              symbol = '1';
            }
          } else if (dayInfo.status === 'work_confirm') {
            symbol = 'C';
          } else if (dayInfo.status === 'leave' || dayInfo.status === 'leave_half') {
            const codeUp = String((dayInfo as any).code || '').trim().toUpperCase();
            const noteStr = String((dayInfo as any).leaveType || (dayInfo as any).note || '').toUpperCase();
            if (codeUp.includes('TS') || noteStr.includes('TS') || noteStr.includes('THAI SẢN') || noteStr.includes('MATERNITY')) symbol = 'TS';
            else if (codeUp === 'DS' || noteStr.includes('DS') || noteStr.includes('DƯỠNG SỨC') || noteStr.includes('RECOVERY')) symbol = 'DS';
            else if (codeUp === 'Ô' || codeUp === 'O' || noteStr.includes('ỐM') || noteStr.includes('SICK')) symbol = 'Ô';
            else if (codeUp === 'N' || noteStr.includes('NGỪNG') || noteStr.includes('STOP_WORK')) symbol = 'NG';
            else symbol = 'N';
          } else if (dayInfo.status === 'absent') {
            symbol = 'N';
          }
        }

        if (symbol) {
          await this.pool.execute(
            `INSERT INTO att_meal_daily_records (year, month, employeeCode, day, symbol, updatedBy)
             VALUES (?, ?, ?, ?, ?, 'SYSTEM_SYNC')
             ON DUPLICATE KEY UPDATE symbol = VALUES(symbol), updatedBy = VALUES(updatedBy)`,
            [year, month, code, d, symbol],
          );
          syncedCells++;
        } else if (dayInfo?.status === 'present') {
          // Nếu chấm công sau giờ chốt (09:00), xóa dấu '1' cũ nếu trước đó do SYSTEM_SYNC tạo (không đụng ô sửa tay)
          await this.pool.execute(
            `DELETE FROM att_meal_daily_records
             WHERE year = ? AND month = ? AND employeeCode = ? AND day = ? AND updatedBy = 'SYSTEM_SYNC'`,
            [year, month, code, d],
          );
        }
      }
    }

    return {
      success: true,
      syncedCells,
      message: `Đã đồng bộ ${syncedCells} ô dữ liệu công ăn tháng ${month}/${year} từ Bảng chấm công & Đơn từ.`,
    };
  }

  async exportMonthlyExcel(year: number, month: number, department?: string): Promise<Buffer> {
    const report = await this.getMonthlyReport(year, month, department);
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'DK Pharma Attendance System';

    // Sheet 1: Báo công ăn tháng
    const sheet = workbook.addWorksheet(`Công ăn T${month}.${year}`);
    sheet.getCell('A1').value = 'Công ty cổ phần Dược Khoa';
    sheet.getCell('A1').font = { bold: true, size: 12 };

    sheet.getCell('M3').value = `THÁNG ${month} / NĂM ${year}`;
    sheet.getCell('M3').font = { bold: true, size: 14 };
    sheet.getCell('S3').value = 'Kí hiệu: N: Nghỉ khác | TS: Nghỉ TS | DS: Dưỡng sức | Ô: Nghỉ ốm | NG: Ngừng việc | CC: Cắt cơm | CĐ: Chế độ';
    sheet.getCell('S3').font = { italic: true, size: 9 };

    const headers = [
      'STT',
      'ID',
      'Họ và tên',
      'Phòng ban',
      ...report.daysMeta.map((d) => `${d.day}\n${d.weekday}`),
      'Công ăn',
      'Số ngày nghỉ',
      'Nghỉ TS/DS',
      'Nghỉ ốm',
      'Ngừng việc',
      'Nghỉ khác',
      'Cắt cơm',
      'Ghi chú',
    ];

    const headerRow = sheet.addRow(headers);
    headerRow.height = 30;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, size: 10 };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      };
    });

    for (const r of report.records) {
      const rowValues = [
        r.stt,
        r.employeeCode,
        r.employeeName,
        r.departmentName,
        ...report.daysMeta.map((d) => r.days[d.day] || ''),
        r.mealCount,
        r.totalLeaveCount,
        r.tsDsCount,
        r.sickCount,
        r.stopWorkCount,
        r.otherLeaveCount,
        r.cutMealCount,
        r.note,
      ];
      const row = sheet.addRow(rowValues);
      row.eachCell((cell, colNumber) => {
        cell.font = { size: 10 };
        cell.alignment = {
          horizontal: colNumber === 3 || colNumber === 4 || colNumber === headers.length ? 'left' : 'center',
          vertical: 'middle',
        };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' },
        };
      });
    }

    // Extra guest rows
    for (const g of report.guestRows) {
      const row = sheet.addRow([
        '',
        '',
        g.label,
        '',
        ...report.daysMeta.map((d) => g.days[d.day] || ''),
        g.total,
      ]);
      row.font = { italic: true, size: 10 };
    }

    // Grand total row
    const totalRow = sheet.addRow([
      '',
      '',
      'TỔNG SUẤT ĂN',
      '',
      ...report.daysMeta.map((d) => report.dailyTotals[d.day] || 0),
      report.grandTotalMeals,
    ]);
    totalRow.eachCell((cell) => {
      cell.font = { bold: true, size: 10 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
    });

    sheet.addRow([]);
    const sigTitle = sheet.addRow(['', '', '', '', '', '', 'Trưởng phòng TC', '', '', '', '', '', '', '', '', 'Tổng Giám đốc']);
    sigTitle.font = { bold: true };
    sheet.addRow(['', '', '', '', '', '', '(Ký, họ tên)', '', '', '', '', '', '', '', '', '(Ký, đóng dấu)']);

    sheet.getColumn(1).width = 6;
    sheet.getColumn(2).width = 10;
    sheet.getColumn(3).width = 24;
    sheet.getColumn(4).width = 14;
    for (let i = 5; i <= 4 + report.daysInMonth; i++) {
      sheet.getColumn(i).width = 5.5;
    }

    // Sheet 2: Bảng kê chi tiết tiền ăn
    const costSheet = workbook.addWorksheet('Bảng kê tiền ăn');
    costSheet.addRow([`BẢNG KÊ CHI TIẾT TIỀN ĂN THÁNG ${String(month).padStart(2, '0')} NĂM ${year}`]).font = {
      bold: true,
      size: 13,
    };
    costSheet.addRow([]);
    const costHeader = costSheet.addRow([
      'Đơn vị / Nhóm',
      'Đơn vị tính',
      'Số suất ăn trưa',
      'Đơn giá (đ)',
      'Thành tiền (đ)',
    ]);
    costHeader.font = { bold: true };
    costSheet.addRow([
      'DKP (Nhân viên chính thức)',
      'Suất',
      report.costSummary.dkpMeals,
      report.costSummary.unitPrice,
      report.costSummary.dkpSubtotal,
    ]);
    costSheet.addRow([
      'Khách / Sinh viên / Thời vụ',
      'Suất',
      report.costSummary.guestMeals,
      report.costSummary.unitPrice,
      report.costSummary.guestSubtotal,
    ]);
    costSheet.addRow([
      'Tổng cộng tiền hàng',
      '',
      report.costSummary.totalMeals,
      '',
      report.costSummary.totalSubtotal,
    ]).font = { bold: true };
    costSheet.addRow([`Thuế GTGT (VAT ${report.costSummary.vatPercent}%)`, '', '', '', report.costSummary.vatAmount]);
    costSheet.addRow(['Tổng thanh toán', '', '', '', report.costSummary.totalPayment]).font = { bold: true };
    costSheet.addRow(['Bằng chữ:', report.costSummary.amountInWords]);

    costSheet.getColumn(1).width = 30;
    costSheet.getColumn(2).width = 14;
    costSheet.getColumn(3).width = 18;
    costSheet.getColumn(4).width = 16;
    costSheet.getColumn(5).width = 20;

    // Sheet 3: Chế độ cắt cơm
    const regimeSheet = workbook.addWorksheet('Chế độ cắt cơm');
    const regimes = await this.listCutRegimes();
    regimeSheet.addRow(['DANH SÁCH CHẾ ĐỘ CẮT CƠM']).font = { bold: true, size: 13 };
    regimeSheet.addRow(['STT', 'Mã NV', 'Họ và tên', 'Bộ phận', 'Lý do cắt cơm', 'Từ ngày', 'Đến ngày', 'Ghi chú']).font = {
      bold: true,
    };
    regimes.forEach((rg, idx) => {
      regimeSheet.addRow([
        idx + 1,
        rg.employeeCode,
        rg.employeeName || '',
        rg.departmentName || '',
        rg.reason,
        rg.startDate,
        rg.endDate,
        rg.note,
      ]);
    });
    regimeSheet.getColumn(3).width = 24;
    regimeSheet.getColumn(5).width = 40;

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }
}
