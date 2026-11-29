import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPool, Pool, PoolOptions, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { LocationDto } from '../dto/location.dto';

export type OfficeLocation = {
  id: number;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  allowedIps: string | null;
  isActive: boolean;
  createdAt: string;
};

type LocationRow = RowDataPacket & {
  id: number;
  code: string;
  name: string;
  latitude: string | number;
  longitude: string | number;
  radiusMeters: number;
  allowedIps: string | null;
  isActive: number;
  createdAt: string;
};

export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371e3; // Bán kính Trái Đất (mét)
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

@Injectable()
export class LocationService {
  private readonly logger = new Logger(LocationService.name);
  private readonly pool: Pool;
  private initPromise?: Promise<void>;

  constructor(configService: ConfigService) {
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
      CREATE TABLE IF NOT EXISTS att_locations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(32) NOT NULL UNIQUE,
        name VARCHAR(128) NOT NULL,
        latitude DECIMAL(10, 8) NOT NULL,
        longitude DECIMAL(11, 8) NOT NULL,
        radiusMeters INT NOT NULL DEFAULT 100,
        allowedIps TEXT NULL,
        isActive TINYINT(1) NOT NULL DEFAULT 1,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) DEFAULT CHARSET=utf8mb4
    `);

    // Tạo sẵn 1 địa điểm mặc định (Trụ sở DK Pharma) nếu chưa có
    const [rows] = await this.pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM att_locations',
    );
    if (Number(rows[0]?.total ?? 0) === 0) {
      await this.pool.execute(
        `INSERT INTO att_locations (code, name, latitude, longitude, radiusMeters, allowedIps, isActive)
         VALUES ('DKP_HQ', 'Trụ sở / Nhà máy DK Pharma', 21.028511, 105.854444, 200, NULL, 1)`,
      );
      this.logger.log('Đã tạo địa điểm mặc định: Trụ sở / Nhà máy DK Pharma (Bán kính 200m)');
    }
  }

  async listLocations(): Promise<OfficeLocation[]> {
    await this.ensureInitialized();
    const [rows] = await this.pool.execute<LocationRow[]>(
      `SELECT id, code, name, latitude, longitude, radiusMeters, allowedIps, isActive, createdAt
       FROM att_locations ORDER BY id ASC`,
    );
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      radiusMeters: Number(r.radiusMeters),
      allowedIps: r.allowedIps,
      isActive: Boolean(r.isActive),
      createdAt: r.createdAt,
    }));
  }

  async createLocation(dto: LocationDto) {
    await this.ensureInitialized();
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO att_locations (code, name, latitude, longitude, radiusMeters, allowedIps, isActive)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        dto.code.trim().toUpperCase(),
        dto.name.trim(),
        dto.latitude,
        dto.longitude,
        dto.radiusMeters ?? 100,
        dto.allowedIps?.trim() || null,
        dto.isActive === false ? 0 : 1,
      ],
    );
    return { id: result.insertId };
  }

  async updateLocation(id: number, dto: LocationDto) {
    await this.ensureInitialized();
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE att_locations
       SET code = ?, name = ?, latitude = ?, longitude = ?, radiusMeters = ?, allowedIps = ?, isActive = ?
       WHERE id = ?`,
      [
        dto.code.trim().toUpperCase(),
        dto.name.trim(),
        dto.latitude,
        dto.longitude,
        dto.radiusMeters ?? 100,
        dto.allowedIps?.trim() || null,
        dto.isActive === false ? 0 : 1,
        id,
      ],
    );
    if (result.affectedRows === 0) {
      throw new NotFoundException(`Không tìm thấy địa điểm với ID #${id}`);
    }
    return { id };
  }

  async deleteLocation(id: number) {
    await this.ensureInitialized();
    const [result] = await this.pool.execute<ResultSetHeader>(
      `DELETE FROM att_locations WHERE id = ?`,
      [id],
    );
    if (result.affectedRows === 0) {
      throw new NotFoundException(`Không tìm thấy địa điểm với ID #${id}`);
    }
    return { id };
  }

  async findNearestLocation(
    lat: number,
    lng: number,
  ): Promise<{ location: OfficeLocation; distanceMeters: number } | null> {
    const locations = await this.listLocations();
    const active = locations.filter((l) => l.isActive);
    if (active.length === 0) return null;

    let nearest = active[0];
    let minDistance = calculateDistanceMeters(lat, lng, nearest.latitude, nearest.longitude);

    for (let i = 1; i < active.length; i++) {
      const dist = calculateDistanceMeters(lat, lng, active[i].latitude, active[i].longitude);
      if (dist < minDistance) {
        minDistance = dist;
        nearest = active[i];
      }
    }

    return {
      location: nearest,
      distanceMeters: minDistance,
    };
  }
}

