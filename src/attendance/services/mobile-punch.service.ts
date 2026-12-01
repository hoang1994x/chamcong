import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createPool, Pool, PoolOptions, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { MobilePunchDto } from '../dto/mobile-punch.dto';
import { LocationService } from './location.service';
import { AttendanceSettingsService } from '../../settings/services/attendance-settings.service';

export type MobilePunchRecord = {
  id: number;
  machineUserId: number;
  employeeCode: string;
  employeeName?: string;
  departmentName?: string;
  punchTime: string;
  punchType: 'in' | 'out';
  latitude: number;
  longitude: number;
  distanceMeters: number;
  locationCode: string | null;
  locationName: string | null;
  photoUrl: string;
  clientIp: string | null;
  deviceInfo: string | null;
  createdAt: string;
};

type PunchRow = RowDataPacket & {
  id: number;
  machineUserId: number;
  employeeCode: string;
  employeeName: string | null;
  departmentName: string | null;
  punchTime: string;
  punchType: 'in' | 'out';
  latitude: string | number;
  longitude: string | number;
  distanceMeters: number;
  locationCode: string | null;
  locationName: string | null;
  photoUrl: string;
  clientIp: string | null;
  deviceInfo: string | null;
  createdAt: string;
};

@Injectable()
export class MobilePunchService {
  private readonly logger = new Logger(MobilePunchService.name);
  private readonly pool: Pool;
  private readonly uploadsDir: string;
  private initPromise?: Promise<void>;

  constructor(
    configService: ConfigService,
    private readonly locationService: LocationService,
    private readonly settingsService: AttendanceSettingsService,
  ) {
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
      connectionLimit: 5,
      dateStrings: true,
      waitForConnections: true,
    };
    this.pool = createPool(options);
    this.uploadsDir = join(process.cwd(), 'public', 'uploads', 'punches');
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
      CREATE TABLE IF NOT EXISTS att_mobile_punches (
        id INT AUTO_INCREMENT PRIMARY KEY,
        machineUserId INT NOT NULL,
        employeeCode VARCHAR(64) NOT NULL,
        punchTime DATETIME NOT NULL,
        punchType ENUM('in', 'out') NOT NULL,
        latitude DECIMAL(10, 8) NOT NULL,
        longitude DECIMAL(11, 8) NOT NULL,
        distanceMeters INT NOT NULL,
        locationCode VARCHAR(32) NULL,
        locationName VARCHAR(128) NULL,
        photoUrl VARCHAR(255) NOT NULL,
        clientIp VARCHAR(64) NULL,
        deviceInfo VARCHAR(255) NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_att_mob_user_time (machineUserId, punchTime)
      ) DEFAULT CHARSET=utf8mb4
    `);
    await mkdir(this.uploadsDir, { recursive: true });
  }

  async processPunch(
    dto: MobilePunchDto,
    clientIp?: string,
    options?: { skipGeofence?: boolean },
  ) {
    await this.ensureInitialized();

    const generalSettings = await this.settingsService.getGeneralSettings();

    // 0. Chống Fake GPS & kiểm tra yêu cầu App Mobile Native (nếu Admin bật)
    if (dto.isMockLocation === true) {
      const reason = dto.mockReason ? ` (${dto.mockReason})` : '';
      throw new BadRequestException(
        `Phát hiện giả lập vị trí (Fake GPS)${reason}! Vui lòng tắt ứng dụng giả lập GPS để chấm công.`,
      );
    }

    if (generalSettings.requireNativeAppForGps === true && dto.isNativeApp !== true) {
      throw new BadRequestException(
        'Quản trị viên đã bật chế độ chỉ cho phép chấm công GPS trên App Mobile DKPharma. Vui lòng mở ứng dụng trên điện thoại để chấm công.',
      );
    }

    const skipGeofence =
      options?.skipGeofence ?? generalSettings.requireGpsVerification === false;

    // 1. Kiểm tra vị trí địa lý (Geofencing)
    const nearest = await this.locationService.findNearestLocation(
      dto.latitude,
      dto.longitude,
    );

    if (!nearest && !skipGeofence) {
      throw new BadRequestException('Hệ thống chưa thiết lập địa điểm công ty cho phép chấm công.');
    }

    const location = nearest?.location ?? {
      code: null,
      name: 'Chấm công từ xa (Tắt xác minh GPS)',
      radiusMeters: 0,
      allowedIps: null,
    };
    const distanceMeters = nearest?.distanceMeters ?? 0;

    if (!skipGeofence && distanceMeters > location.radiusMeters) {
      throw new BadRequestException(
        `Vị trí không hợp lệ! Bạn đang cách "${location.name}" ${distanceMeters}m (Bán kính cho phép: ${location.radiusMeters}m). Vui lòng đến đúng địa điểm công ty để chấm công!`,
      );
    }

    // 2. Kiểm tra IP Wi-Fi công ty (nếu có cấu hình)
    if (location.allowedIps && clientIp) {
      const allowedList = location.allowedIps
        .split(',')
        .map((ip) => ip.trim())
        .filter(Boolean);
      const ipMatched = allowedList.some((ip) => clientIp.includes(ip));
      if (!ipMatched) {
        throw new BadRequestException(
          `Mạng không hợp lệ! Vui lòng kết nối vào mạng Wi-Fi của công ty để chấm công (IP hiện tại: ${clientIp}).`,
        );
      }
    }

    // 3. Lưu ảnh selfie
    const photoUrl = await this.savePhoto(dto.photoBase64, dto.machineUserId);

    // 4. Xác định thời gian chấm
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const getPart = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
    const dateStr = `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
    const timeStr = `${getPart('hour')}:${getPart('minute')}:${getPart('second')}`;
    const fullDateTimeStr = `${dateStr} ${timeStr}`;

    const punchType = dto.punchType || 'in';
    const kieuCham = punchType === 'out' ? 'O' : 'I';

    // 5. Ghi vào bảng nhật ký mobile att_mobile_punches
    const [punchResult] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO att_mobile_punches (
        machineUserId, employeeCode, punchTime, punchType, latitude, longitude,
        distanceMeters, locationCode, locationName, photoUrl, clientIp, deviceInfo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dto.machineUserId,
        dto.employeeCode,
        fullDateTimeStr,
        punchType,
        dto.latitude,
        dto.longitude,
        distanceMeters,
        location.code,
        location.name,
        photoUrl,
        clientIp || null,
        dto.deviceInfo || null,
      ],
    );

    // 6. Ghi đồng thời vào bảng CheckInOut để tất cả bảng công ngày/tháng, giờ làm việc và Excel đều tự động tính
    try {
      await this.pool.execute(
        `INSERT INTO CheckInOut (MaChamCong, NgayCham, GioCham, KieuCham, NguonCham, MaSoMay, TenMay)
         VALUES (?, ?, ?, ?, 'APP', 999, 'App Mobile GPS')`,
        [
          dto.machineUserId,
          dateStr,
          `${fullDateTimeStr}.000`,
          kieuCham,
        ],
      );
    } catch (err: unknown) {
      // Bỏ qua lỗi duplicate nếu quẹt liên tiếp trong cùng 1 giây
      this.logger.warn(`CheckInOut insert warning: ${(err as Error).message}`);
    }

    return {
      success: true,
      punchId: punchResult.insertId,
      machineUserId: dto.machineUserId,
      employeeCode: dto.employeeCode,
      punchTime: fullDateTimeStr,
      punchType,
      locationName: location.name,
      distanceMeters,
      photoUrl,
      message: `Chấm công ${punchType === 'in' ? 'VÀO' : 'RA'} thành công lúc ${timeStr} tại ${location.name} (cách ${distanceMeters}m)!`,
    };
  }

  async listPunches(query?: {
    date?: string;
    machineUserId?: number;
    employeeCode?: string;
    limit?: number;
  }): Promise<MobilePunchRecord[]> {
    await this.ensureInitialized();
    let sql = `
      SELECT
        p.id, p.machineUserId, p.employeeCode, p.punchTime, p.punchType,
        p.latitude, p.longitude, p.distanceMeters, p.locationCode, p.locationName,
        p.photoUrl, p.clientIp, p.deviceInfo, p.createdAt,
        nv.TenNhanVien AS employeeName,
        pb.TenPhongBan AS departmentName
      FROM att_mobile_punches p
      LEFT JOIN NHANVIEN nv ON nv.MaChamCong = p.machineUserId
      LEFT JOIN PHONGBAN pb ON pb.MaPhongBan = nv.MaPhongBan
      WHERE 1=1
    `;
    const params: Array<string | number> = [];

    if (query?.date) {
      sql += ` AND DATE(p.punchTime) = ?`;
      params.push(query.date);
    }
    if (query?.machineUserId) {
      sql += ` AND p.machineUserId = ?`;
      params.push(query.machineUserId);
    }
    if (query?.employeeCode) {
      sql += ` AND p.employeeCode = ?`;
      params.push(query.employeeCode);
    }

    const safeLimit = Math.max(1, Math.min(query?.limit ? Number(query.limit) : 100, 1000));
    sql += ` ORDER BY p.punchTime DESC LIMIT ${safeLimit}`;

    const [rows] = await this.pool.execute<PunchRow[]>(sql, params);
    return rows.map((r) => ({
      id: r.id,
      machineUserId: r.machineUserId,
      employeeCode: r.employeeCode,
      employeeName: r.employeeName ?? undefined,
      departmentName: r.departmentName ?? undefined,
      punchTime: r.punchTime,
      punchType: r.punchType,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      distanceMeters: Number(r.distanceMeters),
      locationCode: r.locationCode,
      locationName: r.locationName,
      photoUrl: r.photoUrl,
      clientIp: r.clientIp,
      deviceInfo: r.deviceInfo,
      createdAt: r.createdAt,
    }));
  }

  private async savePhoto(base64Data: string, userId: number): Promise<string> {
    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      throw new BadRequestException('Ảnh chụp khuôn mặt không đúng định dạng base64.');
    }

    const ext = matches[1].includes('png') ? 'png' : 'jpg';
    const buffer = Buffer.from(matches[2], 'base64');

    const now = new Date();
    const monthFolder = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const targetDir = join(this.uploadsDir, monthFolder);
    await mkdir(targetDir, { recursive: true });

    const fileName = `punch_${userId}_${Date.now()}.${ext}`;
    const filePath = join(targetDir, fileName);
    await writeFile(filePath, buffer);

    return `/uploads/punches/${monthFolder}/${fileName}`;
  }
}
