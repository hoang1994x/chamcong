import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPool, Pool, PoolOptions, RowDataPacket } from 'mysql2/promise';
import { PrismaService } from '../../database/prisma/prisma.service';
import { ApprovedRequestDto } from '../dto/approved-request.dto';
import {
  detectLeaveTypeFromReason,
  detectWorkConfirmCode,
} from '../../attendance/constants/attendance-symbols.constants';

export type ApprovedRequestRow = RowDataPacket & {
  id: number;
  requestId: string;
  requestType:
  | 'LEAVE'
  | 'OT'
  | 'ATTENDANCE_CONFIRM'
  | 'WORK_CONFIRM'
  | 'BUSINESS_TRIP'
  | 'MEAL_CUT';
  employeeCode: string;
  machineUserId: number;
  requestDate: string;
  leaveType: string | null;
  timeRange: string | null;
  approvedOtHours: number;
  otRate: number;
  confirmedCheckIn: string | null;
  confirmedCheckOut: string | null;
  approvedBy: string | null;
  note: string | null;
  approvedAt: string | null;
  createdAt: string;
  employeeName?: string;
  departmentName?: string;
};

@Injectable()
export class RequestIntegrationService {
  private readonly logger = new Logger(RequestIntegrationService.name);
  private readonly pool: Pool;
  private readonly configService: ConfigService;
  private isTableInitialized = false;

  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.configService = configService;
    const mysqlPort = Number.parseInt(
      configService.get<string>('MYSQL_PORT', '3306'),
      10,
    );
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

  async ensureTableCreated() {
    if (this.isTableInitialized) return;

    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS ApprovedRequests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        requestId VARCHAR(50) NOT NULL UNIQUE,
        requestType VARCHAR(30) NOT NULL,
        employeeCode VARCHAR(20) NOT NULL,
        machineUserId INT NOT NULL,
        requestDate DATE NOT NULL,
        leaveType VARCHAR(20) NULL,
        timeRange VARCHAR(20) NULL,
        approvedOtHours DECIMAL(5,2) DEFAULT 0,
        otRate DECIMAL(3,2) DEFAULT 1.5,
        confirmedCheckIn VARCHAR(10) NULL,
        confirmedCheckOut VARCHAR(10) NULL,
        approvedBy VARCHAR(100) NULL,
        note TEXT NULL,
        approvedAt DATETIME NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_req_emp_date (machineUserId, requestDate),
        INDEX idx_req_date (requestDate)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await this.pool.execute(`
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    this.isTableInitialized = true;
  }

  async saveApprovedRequest(dto: ApprovedRequestDto) {
    await this.ensureTableCreated();

    const d = dto.details || {};
    const approvedOtHours = Number(d.approvedOtHours || 0);
    const otRate = Number(d.otRate || 1.5);

    await this.pool.execute(
      `
        INSERT INTO ApprovedRequests (
          requestId,
          requestType,
          employeeCode,
          machineUserId,
          requestDate,
          leaveType,
          timeRange,
          approvedOtHours,
          otRate,
          confirmedCheckIn,
          confirmedCheckOut,
          approvedBy,
          note,
          approvedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          requestType = VALUES(requestType),
          employeeCode = VALUES(employeeCode),
          machineUserId = VALUES(machineUserId),
          requestDate = VALUES(requestDate),
          leaveType = VALUES(leaveType),
          timeRange = VALUES(timeRange),
          approvedOtHours = VALUES(approvedOtHours),
          otRate = VALUES(otRate),
          confirmedCheckIn = VALUES(confirmedCheckIn),
          confirmedCheckOut = VALUES(confirmedCheckOut),
          approvedBy = VALUES(approvedBy),
          note = VALUES(note),
          approvedAt = VALUES(approvedAt)
      `,
      [
        dto.requestId,
        dto.type,
        dto.employeeCode,
        dto.machineUserId,
        dto.date,
        d.leaveType || null,
        d.timeRange || null,
        approvedOtHours,
        otRate,
        d.confirmedCheckIn || null,
        d.confirmedCheckOut || null,
        dto.approvedBy || null,
        dto.note || null,
        dto.approvedAt ? dto.approvedAt.slice(0, 19).replace('T', ' ') : null,
      ],
    );

    this.logger.log(
      `Received Approved Request: ${dto.requestId} (${dto.type}) for ${dto.employeeCode} on ${dto.date}`,
    );

    return {
      success: true,
      message: 'Approved request saved and synced to attendance engine.',
      requestId: dto.requestId,
      type: dto.type,
      date: dto.date,
    };
  }

  async listApprovedRequests(params?: {
    month?: string;
    date?: string;
    employeeCode?: string;
  }) {
    await this.ensureTableCreated();

    let sql = `
      SELECT 
        r.*,
        nv.TenNhanVien AS employeeName,
        pb.TenPhongBan AS departmentName
      FROM ApprovedRequests r
      LEFT JOIN NHANVIEN nv ON nv.MaChamCong = r.machineUserId
      LEFT JOIN PHONGBAN pb ON pb.MaPhongBan = nv.MaPhongBan
      WHERE 1=1
    `;
    const queryParams: Array<string | number> = [];

    if (params?.date) {
      sql += ` AND r.requestDate = ?`;
      queryParams.push(params.date);
    } else if (params?.month) {
      sql += ` AND r.requestDate >= ? AND r.requestDate <= ?`;
      queryParams.push(`${params.month}-01`, `${params.month}-31`);
    }

    if (params?.employeeCode) {
      sql += ` AND (r.employeeCode = ? OR CAST(r.machineUserId AS CHAR) = ?)`;
      queryParams.push(params.employeeCode, params.employeeCode);
    }

    sql += ` ORDER BY r.requestDate DESC, r.id DESC LIMIT 200`;

    const [rows] = await this.pool.execute<ApprovedRequestRow[]>(
      sql,
      queryParams,
    );
    return rows;
  }

  async getRequestsMapForRange(
    startDate: string,
    endDate: string,
  ): Promise<Map<number, Map<string, ApprovedRequestRow[]>>> {
    await this.ensureTableCreated();

    const [rows] = await this.pool.execute<ApprovedRequestRow[]>(
      `
        SELECT *
        FROM ApprovedRequests
        WHERE requestDate >= ? AND requestDate < ?
        ORDER BY machineUserId, requestDate
      `,
      [startDate, endDate],
    );

    // Map: machineUserId -> Map<dateStr (YYYY-MM-DD), ApprovedRequestRow[]>
    const map = new Map<number, Map<string, ApprovedRequestRow[]>>();

    for (const row of rows) {
      let empMap = map.get(row.machineUserId);
      if (!empMap) {
        empMap = new Map<string, ApprovedRequestRow[]>();
        map.set(row.machineUserId, empMap);
      }

      const dateStr = String(row.requestDate).slice(0, 10);
      const reqList = empMap.get(dateStr) ?? [];
      reqList.push(row);
      empMap.set(dateStr, reqList);
    }

    return map;
  }

  getExternalConfig() {
    const baseUrl = this.configService.get<string>(
      'REQUEST_APP_API_BASE_URL',
      '',
    );
    return {
      mode: baseUrl ? 'external_http' : 'unified_local_db',
      database: this.configService.get<string>('MYSQL_DATABASE', 'dkpharma_db'),
      baseUrl,
      approvedPath: this.configService.get<string>(
        'REQUEST_APP_API_APPROVED_PATH',
        '/requests/approved',
      ),
      hasToken: Boolean(
        this.configService.get<string>('REQUEST_APP_API_TOKEN', ''),
      ),
    };
  }

  async pullApprovedRequestsFromExternal(options?: {
    month?: string;
    from?: string;
    to?: string;
    customUrl?: string;
    customToken?: string;
  }) {
    const rawBaseUrl =
      options?.customUrl ||
      this.configService.get<string>('REQUEST_APP_API_BASE_URL', '');
    const baseUrl = (rawBaseUrl || '').trim();

    if (!baseUrl) {
      return this.syncAllApprovedRequestsFromLocalDb({
        month: options?.month,
        from: options?.from,
        to: options?.to,
      });
    }

    const path = this.configService.get<string>(
      'REQUEST_APP_API_APPROVED_PATH',
      '/requests/approved',
    );
    const token =
      options?.customToken ||
      this.configService.get<string>('REQUEST_APP_API_TOKEN', '');

    let query = '';
    if (options?.month) {
      query = `?month=${options.month}`;
    } else if (options?.from && options?.to) {
      query = `?from=${options.from}&to=${options.to}`;
    }

    const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const url = `${cleanBase}${cleanPath}${query}`;

    this.logger.log(`Pulling approved requests from App Request: ${url}`);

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
      this.logger.error(`Failed to pull requests from ${url}: ${err.message}`);
      return {
        success: false,
        message: `Lỗi kết nối tới App Request (${url}): ${err.message}`,
        totalFetched: 0,
        insertedCount: 0,
        sourceUrl: url,
      };
    }

    // Parse array flexibly
    let items: any[] = [];
    if (Array.isArray(rawData)) {
      items = rawData;
    } else if (Array.isArray(rawData?.data)) {
      items = rawData.data;
    } else if (Array.isArray(rawData?.items)) {
      items = rawData.items;
    } else if (Array.isArray(rawData?.requests)) {
      items = rawData.requests;
    }

    let insertedCount = 0;
    for (const item of items) {
      try {
        const dto: ApprovedRequestDto = {
          requestId: String(
            item.requestId ||
            item.id ||
            `PULL-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          ),
          type: item.type || item.requestType || 'LEAVE',
          employeeCode: String(
            item.employeeCode || item.code || item.MaNhanVien || '',
          ),
          machineUserId: Number(
            item.machineUserId || item.machineCode || item.MaChamCong || 0,
          ),
          date: String(item.date || item.requestDate || '').slice(0, 10),
          details: item.details || {
            leaveType: item.leaveType,
            timeRange: item.timeRange,
            approvedOtHours: item.approvedOtHours,
            otRate: item.otRate,
            confirmedCheckIn: item.confirmedCheckIn,
            confirmedCheckOut: item.confirmedCheckOut,
            workLocation: item.workLocation,
            workTask: item.workTask,
          },
          approvedBy: item.approvedBy || item.approver,
          note: item.note || item.reason,
          approvedAt: item.approvedAt,
        };

        if (dto.machineUserId && dto.date) {
          await this.saveApprovedRequest(dto);
          insertedCount += 1;
        }
      } catch (e: any) {
        this.logger.warn(`Could not save pulled request: ${e.message}`);
      }
    }

    return {
      success: true,
      message: `Đã gọi API sang App Request kéo thành công ${items.length} đơn đã duyệt (Ghi mới / Cập nhật: ${insertedCount}).`,
      totalFetched: items.length,
      insertedCount,
      sourceUrl: url,
    };
  }

  // =========================================================================
  // GIAI ĐOẠN 2: ĐỒNG BỘ TRỰC TIẾP TRONG CÙNG DB (ZERO-HTTP SYNC)
  // Liên thông 4 loại đơn: #3 Xin nghỉ, #7 OT, #8 Xác nhận công việc, #27 Dừng ăn trưa
  // =========================================================================

  private formatVnDate(dateVal: Date | string): string {
    const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  }

  private formatVnTime(dateVal: Date | string): string {
    const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const hh = parts.find((p) => p.type === 'hour')?.value ?? '08';
    const mm = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return `${hh}:${mm}`;
  }

  private expandDateRange(startStr: string, endStr: string): string[] {
    const dates: string[] = [];
    const s = new Date(`${startStr}T00:00:00Z`);
    const e = new Date(`${endStr || startStr}T00:00:00Z`);
    if (Number.isNaN(s.getTime())) return dates;
    const end = Number.isNaN(e.getTime()) || e < s ? s : e;
    const cur = new Date(s.getTime());
    let guard = 0;
    while (cur <= end && guard < 90) {
      dates.push(cur.toISOString().slice(0, 10));
      cur.setUTCDate(cur.getUTCDate() + 1);
      guard += 1;
    }
    return dates;
  }

  private detectLeaveType(reason?: string | null) {
    return detectLeaveTypeFromReason(reason);
  }

  async removeSyncedRequestById(requestId: number) {
    await this.ensureTableCreated();
    const prefix = `DKREQ-${requestId}-%`;
    const [res] = await this.pool.execute(
      `DELETE FROM ApprovedRequests WHERE requestId LIKE ?`,
      [prefix],
    );
    try {
      await this.pool.execute(
        `DELETE FROM att_meal_cut_regimes WHERE note LIKE ?`,
        [`[DKREQ-${requestId}]%`],
      );
    } catch {
      // Bảng att_meal_cut_regimes có thể chưa được khởi tạo nếu chưa mở module Báo cơm
    }
    this.logger.log(`Removed synced attendance/meal records for Request #${requestId}`);
    return { removed: true, requestId, affectedRows: (res as any)?.affectedRows ?? 0 };
  }

  async syncApprovedRequestById(
    requestId: number,
    approvedByOverride?: string,
  ): Promise<{ syncedCount: number; mealCutCount: number; skipped?: string }> {
    await this.ensureTableCreated();

    const req = await this.prisma.requests.findUnique({
      where: { id: Number(requestId) },
      include: {
        users_requests_requestor_idTousers: true,
        request_approvers: true,
        request_statuses: true,
        leave_registrations: true,
        overtime_registrations: true,
        task_registrations: true,
        lunch_stop_requests: true,
      },
    });

    if (!req) {
      return { syncedCount: 0, mealCutCount: 0, skipped: 'Request not found' };
    }

    const typeId = Number(req.requestType_id);
    if (![3, 7, 8, 27].includes(typeId)) {
      return { syncedCount: 0, mealCutCount: 0, skipped: `Type #${typeId} does not impact attendance` };
    }

    // Kiểm tra trạng thái bị hủy/khóa hoặc chưa duyệt xong
    const st = req.request_statuses;
    if (st?.isCanceled || st?.isBlocked) {
      await this.removeSyncedRequestById(req.id);
      return { syncedCount: 0, mealCutCount: 0, skipped: 'Request canceled or blocked' };
    }

    const approvers = req.request_approvers || [];
    const hasPendingOrRejected = approvers.some(
      (a) => a.status !== 'approved',
    );
    if (approvers.length > 0 && hasPendingOrRejected) {
      return { syncedCount: 0, mealCutCount: 0, skipped: 'Not fully approved yet' };
    }

    const emp = req.users_requests_requestor_idTousers;
    const employeeCode = String(emp?.employee_code || '').trim();
    const machineUserId = Number(emp?.MaChamCong || 0);
    if (!employeeCode || !machineUserId || machineUserId <= 0) {
      return {
        syncedCount: 0,
        mealCutCount: 0,
        skipped: `Requestor (${employeeCode || req.requestor_id}) does not have positive MaChamCong`,
      };
    }

    const approvedAtIso = new Date().toISOString();
    const approvedBy = approvedByOverride || 'Hệ thống DK Request';

    // Xóa bản ghi cũ của request này trước khi ghi mới để đảm bảo idempotent 100%
    await this.removeSyncedRequestById(req.id);

    let syncedCount = 0;
    let mealCutCount = 0;

    // 1. ĐƠN #3: Đề nghị xin nghỉ (LEAVE)
    if (typeId === 3) {
      const rows = req.leave_registrations || [];
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        const startDate = this.formatVnDate(row.start_time);
        const endDate = this.formatVnDate(row.end_time);
        const dates = this.expandDateRange(startDate, endDate);
        const leaveType = this.detectLeaveType(row.reason || req.description);
        const startTimeStr = this.formatVnTime(row.start_time);
        const endTimeStr = this.formatVnTime(row.end_time);

        for (const d of dates) {
          let timeRange: 'FULL_DAY' | 'MORNING' | 'AFTERNOON' = 'FULL_DAY';
          if (dates.length === 1 && row.hours && Number(row.hours) <= 4.5) {
            const startHour = Number(startTimeStr.split(':')[0] || 8);
            timeRange = startHour >= 12 ? 'AFTERNOON' : 'MORNING';
          }
          await this.saveApprovedRequest({
            requestId: `DKREQ-${req.id}-L-${i + 1}-${d}`,
            type: 'LEAVE',
            employeeCode,
            machineUserId,
            date: d,
            details: {
              leaveType,
              timeRange,
              confirmedCheckIn: startTimeStr,
              confirmedCheckOut: endTimeStr,
            },
            approvedBy,
            note: `[#${req.id}] ${row.reason || req.requestName}`,
            approvedAt: approvedAtIso,
          });
          syncedCount += 1;
        }
      }
    }

    // 2. ĐƠN #7: Đăng ký làm thêm giờ (OT)
    if (typeId === 7) {
      const rows = req.overtime_registrations || [];
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        const d = this.formatVnDate(row.start_time);
        const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
        const otRate = dow === 0 ? 2.0 : 1.5;
        await this.saveApprovedRequest({
          requestId: `DKREQ-${req.id}-OT-${i + 1}-${d}`,
          type: 'OT',
          employeeCode,
          machineUserId,
          date: d,
          details: {
            approvedOtHours: Number(row.hours || 0),
            otRate,
            confirmedCheckIn: this.formatVnTime(row.start_time),
            confirmedCheckOut: this.formatVnTime(row.end_time),
          },
          approvedBy,
          note: `[#${req.id}] ${row.reason || req.requestName}`,
          approvedAt: approvedAtIso,
        });
        syncedCount += 1;
      }
    }

    // 3. ĐƠN #8: Xác nhận công việc (WORK_CONFIRM -> CT / HN / BN / HB / TX / H)
    if (typeId === 8) {
      const rows = req.task_registrations || [];
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        const startDate = this.formatVnDate(row.start_time);
        const endDate = this.formatVnDate(row.end_time);
        const dates = this.expandDateRange(startDate, endDate);
        const inStr = this.formatVnTime(row.start_time);
        const outStr = this.formatVnTime(row.end_time);
        const workCode = detectWorkConfirmCode(row.reason || req.requestName);

        for (const d of dates) {
          let timeRange: 'FULL_DAY' | 'MORNING' | 'AFTERNOON' = 'FULL_DAY';
          if (dates.length === 1 && row.hours && Number(row.hours) <= 4.5) {
            const startHour = Number(inStr.split(':')[0] || 8);
            timeRange = startHour >= 12 ? 'AFTERNOON' : 'MORNING';
          }
          await this.saveApprovedRequest({
            requestId: `DKREQ-${req.id}-WC-${i + 1}-${d}`,
            type: 'WORK_CONFIRM',
            employeeCode,
            machineUserId,
            date: d,
            details: {
              leaveType: workCode,
              timeRange,
              confirmedCheckIn: inStr,
              confirmedCheckOut: outStr,
              workTask: row.reason || req.requestName,
            },
            approvedBy,
            note: `[#${req.id}] ${row.reason || req.requestName}`,
            approvedAt: approvedAtIso,
          });
          syncedCount += 1;
        }
      }
    }

    // 4. ĐƠN #27: Đề nghị dừng ăn trưa (MEAL_CUT -> ApprovedRequests -> MealService hiển thị ký hiệu CC)
    if (typeId === 27) {
      const rows = req.lunch_stop_requests || [];
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        const startDate = this.formatVnDate(row.from_date);
        const endDate = this.formatVnDate(row.to_date || row.from_date);
        const dates = this.expandDateRange(startDate, endDate);
        const reasonText = row.reason || req.requestName || 'Đề nghị dừng ăn trưa';

        for (const d of dates) {
          await this.saveApprovedRequest({
            requestId: `DKREQ-${req.id}-MC-${i + 1}-${d}`,
            type: 'MEAL_CUT',
            employeeCode,
            machineUserId,
            date: d,
            approvedBy,
            note: `[#${req.id}] ${reasonText}`,
            approvedAt: approvedAtIso,
          });
          syncedCount += 1;
          mealCutCount += 1;
        }
      }
    }

    this.logger.log(
      `[Zero-HTTP Sync] Request #${req.id} (type #${typeId}, emp ${employeeCode}) -> synced ${syncedCount} ApprovedRequests (${mealCutCount} meal cut CC days).`,
    );
    return { syncedCount, mealCutCount };
  }

  async syncAllApprovedRequestsFromLocalDb(options?: {
    month?: string;
    from?: string;
    to?: string;
  }) {
    await this.ensureTableCreated();

    const candidates = await this.prisma.requests.findMany({
      where: {
        requestType_id: { in: [3, 7, 8, 27] },
      },
      include: {
        request_approvers: true,
        request_statuses: true,
      },
      orderBy: { id: 'desc' },
      take: 500,
    });

    const approvedList = candidates.filter((r) => {
      if (r.request_statuses?.isCanceled || r.request_statuses?.isBlocked) return false;
      const apps = r.request_approvers || [];
      if (apps.length === 0) return false;
      return apps.every((a) => a.status === 'approved');
    });

    let insertedCount = 0;
    let mealCutCount = 0;
    for (const r of approvedList) {
      const res = await this.syncApprovedRequestById(r.id);
      insertedCount += res.syncedCount;
      mealCutCount += res.mealCutCount;
    }

    return {
      success: true,
      mode: 'unified_local_db',
      message: `Đồng bộ nội bộ trực tiếp trong dkpharma_db thành công: ${approvedList.length} đơn đã duyệt (${insertedCount} dòng bảng công, ${mealCutCount} ngày cắt cơm CC).`,
      totalFetched: approvedList.length,
      insertedCount,
      mealCutCount,
      filter: options || null,
    };
  }
}
