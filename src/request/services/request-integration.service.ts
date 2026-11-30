import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPool, Pool, PoolOptions, RowDataPacket } from 'mysql2/promise';
import { ApprovedRequestDto } from '../dto/approved-request.dto';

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

  constructor(configService: ConfigService) {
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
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
    return {
      baseUrl: this.configService.get<string>('REQUEST_APP_API_BASE_URL', ''),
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
      return {
        success: false,
        message:
          'Chưa cấu hình REQUEST_APP_API_BASE_URL trong .env hoặc chưa nhập URL. Vui lòng cung cấp URL API của App Request.',
        totalFetched: 0,
        insertedCount: 0,
      };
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
}
