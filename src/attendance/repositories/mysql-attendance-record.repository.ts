import {
  createPool,
  Pool,
  PoolOptions,
  ResultSetHeader,
  RowDataPacket,
} from 'mysql2/promise';
import { ListAttendanceRecordsQueryDto } from '../dto/list-attendance-records-query.dto';
import { AttendanceDeviceConfig } from '../interfaces/attendance-device-config.interface';
import { AttendanceRecord } from '../interfaces/attendance-record.interface';
import {
  AttendanceRecordRepository,
  SaveAttendanceRecordsOptions,
} from './attendance-record.repository';
import {
  formatLocalDateTime,
  formatMySqlDateStart,
  formatMySqlDateTime,
} from '../utils/date-time.util';

type MachineMetadata = {
  deviceIp: string;
  maSoMay: number;
  tenMay: string;
};

type PendingAttendanceRow = {
  maChamCong: number;
  ngayCham: string;
  gioCham: string;
  kieuCham: string;
  nguonCham: string;
  maSoMay: number;
  tenMay: string;
};

type MachineMetadataRow = RowDataPacket & {
  IDMCC: number | null;
  TenMCC: string | null;
  DiaChiIP: string | null;
};

type EmployeeIdRow = RowDataPacket & {
  MaChamCong: number;
};

type AttendanceCountRow = RowDataPacket & {
  total: number;
};

type AttendanceQueryRow = RowDataPacket & {
  employeeCode: string | null;
  employeeName: string | null;
  departmentName: string | null;
  deviceIp: string | null;
  deviceName: string | null;
  machineUserId: string | null;
  state: string | null;
  recordedAt: string | null;
  uniqueKey: string | null;
};

export class MySqlAttendanceRecordRepository
  implements AttendanceRecordRepository
{
  private readonly pool: Pool;
  private initializationPromise?: Promise<void>;

  constructor(options: PoolOptions) {
    this.pool = createPool({
      ...options,
      charset: 'utf8mb4',
      connectionLimit: 10,
      dateStrings: true,
      waitForConnections: true,
    });
  }

  async saveMany(
    records: AttendanceRecord[],
    options?: SaveAttendanceRecordsOptions,
  ) {
    await this.ensureInitialized();

    if (records.length === 0) {
      return {
        inserted: 0,
        skipped: 0,
        total: 0,
      };
    }

    const machineMetadata = await this.resolveMachineMetadata(options?.device);
    const pendingRows = records
      .map((record) => this.mapRecordToPendingRow(record, machineMetadata))
      .filter(
        (record): record is PendingAttendanceRow =>
          record !== null,
      );

    let skipped = records.length - pendingRows.length;

    if (pendingRows.length === 0) {
      return {
        inserted: 0,
        skipped,
        total: records.length,
      };
    }

    const knownEmployeeIds = await this.loadKnownEmployeeIds(
      pendingRows.map((record) => record.maChamCong),
    );
    const validRows = pendingRows.filter((record) =>
      knownEmployeeIds.has(record.maChamCong),
    );

    skipped += pendingRows.length - validRows.length;

    let inserted = 0;

    for (const chunk of this.chunk(validRows, 500)) {
      const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ');
      const params: Array<number | string> = [];

      for (const row of chunk) {
        params.push(
          row.maChamCong,
          row.ngayCham,
          row.gioCham,
          row.kieuCham,
          row.nguonCham,
          row.maSoMay,
          row.tenMay,
        );
      }

      const [result] = await this.pool.execute<ResultSetHeader>(
        `
          INSERT IGNORE INTO attendance_logs
            (machine_user_id, punch_date, punch_time, punch_type, punch_source, device_number, device_name)
          VALUES ${placeholders}
        `,
        params,
      );

      inserted += result.affectedRows;
      skipped += chunk.length - result.affectedRows;
    }

    return {
      inserted,
      skipped,
      total: records.length,
    };
  }

  async findMany(query: ListAttendanceRecordsQueryDto) {
    await this.ensureInitialized();

    const { whereSql, params } = this.buildWhereClause(query);
    const limit = this.resolveLimit(query.limit);
    const offset = this.resolveOffset(query.offset);
    const [rows] = await this.pool.execute<AttendanceQueryRow[]>(
      `
        SELECT
          COALESCE(NULLIF(TRIM(nv.employee_code), ''), CAST(cio.machine_user_id AS CHAR)) AS employeeCode,
          nv.full_name AS employeeName,
          pb.name AS departmentName,
          m.ip_address AS deviceIp,
          COALESCE(NULLIF(TRIM(cio.device_name), ''), NULLIF(TRIM(m.name), ''), 'Ronald Jack 9300 Pro') AS deviceName,
          CAST(cio.machine_user_id AS CHAR) AS machineUserId,
          COALESCE(cio.punch_type, 'unknown') AS state,
          cio.punch_time AS recordedAt,
          CONCAT(
            COALESCE(m.ip_address, ''),
            '|',
            cio.machine_user_id,
            '|',
            cio.punch_time,
            '|',
            COALESCE(cio.punch_type, 'unknown')
          ) AS uniqueKey
        FROM attendance_logs cio
        LEFT JOIN employees nv ON nv.machine_user_id = cio.machine_user_id
        LEFT JOIN departments pb ON pb.department_code = nv.department_code
        LEFT JOIN attendance_devices m ON m.device_id = cio.device_number
        ${whereSql}
        ORDER BY cio.punch_time DESC, cio.id DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
      params,
    );

    return rows.map((row) => ({
      employeeCode: row.employeeCode ?? row.machineUserId ?? '',
      employeeName: row.employeeName?.trim() || '',
      departmentName: row.departmentName?.trim() || '',
      deviceIp: row.deviceIp ?? '',
      deviceName: row.deviceName ?? undefined,
      machineUserId: row.machineUserId ?? undefined,
      state: row.state ?? 'unknown',
      recordedAt: row.recordedAt ?? '',
      recordedAtRaw: row.recordedAt ?? '',
      timestamp: row.recordedAt ?? '',
      uniqueKey: row.uniqueKey ?? '',
    }));
  }

  async count(query: ListAttendanceRecordsQueryDto) {
    await this.ensureInitialized();

    const { whereSql, params } = this.buildWhereClause(query);
    const [rows] = await this.pool.execute<AttendanceCountRow[]>(
      `
        SELECT COUNT(*) AS total
        FROM attendance_logs cio
        LEFT JOIN employees nv ON nv.machine_user_id = cio.machine_user_id
        LEFT JOIN attendance_devices m ON m.device_id = cio.device_number
        ${whereSql}
      `,
      params,
    );

    return rows[0]?.total ?? 0;
  }

  private async ensureInitialized() {
    if (!this.initializationPromise) {
      this.initializationPromise = this.initialize();
    }

    return this.initializationPromise;
  }

  private async initialize() {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      "SHOW INDEX FROM attendance_logs WHERE Key_name = 'uq_CheckInOut_sync'",
    );

    if (rows.length > 0) {
      return;
    }

    try {
      await this.pool.execute(`
        ALTER TABLE attendance_logs
        ADD UNIQUE KEY uq_CheckInOut_sync (machine_user_id, punch_time, punch_type, device_number)
      `);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      if (!message.includes('Duplicate key name')) {
        throw error;
      }
    }
  }

  private async resolveMachineMetadata(device?: AttendanceDeviceConfig) {
    if (device?.ip) {
      const [rows] = await this.pool.execute<MachineMetadataRow[]>(
        `
          SELECT device_id AS IDMCC, name AS TenMCC, ip_address AS DiaChiIP
          FROM attendance_devices
          WHERE ip_address = ?
          LIMIT 1
        `,
        [device.ip],
      );

      if (rows.length > 0) {
        return {
          deviceIp: rows[0].DiaChiIP ?? device.ip,
          maSoMay: rows[0].IDMCC ?? 0,
          tenMay: rows[0].TenMCC?.trim() || device.name || device.ip,
        };
      }
    }

    return {
      deviceIp: device?.ip ?? '',
      maSoMay: 0,
      tenMay: device?.name ?? device?.ip ?? 'Direct machine sync',
    };
  }

  private async loadKnownEmployeeIds(employeeIds: number[]) {
    const uniqueEmployeeIds = [...new Set(employeeIds)];

    if (uniqueEmployeeIds.length === 0) {
      return new Set<number>();
    }

    const placeholders = uniqueEmployeeIds.map(() => '?').join(', ');
    const [rows] = await this.pool.execute<EmployeeIdRow[]>(
      `
        SELECT machine_user_id AS MaChamCong
        FROM employees
        WHERE machine_user_id IN (${placeholders})
      `,
      uniqueEmployeeIds,
    );

    return new Set(rows.map((row) => row.MaChamCong));
  }

  private mapRecordToPendingRow(
    record: AttendanceRecord,
    machineMetadata: MachineMetadata,
  ) {
    const maChamCong = Number.parseInt(record.employeeCode, 10);
    const gioCham = formatMySqlDateTime(record.recordedAt);
    const ngayCham = formatMySqlDateStart(record.recordedAt);

    if (Number.isNaN(maChamCong) || !gioCham || !ngayCham) {
      return null;
    }

    return {
      maChamCong,
      ngayCham,
      gioCham,
      kieuCham: record.state || 'unknown',
      nguonCham: '1',
      maSoMay: machineMetadata.maSoMay,
      tenMay: machineMetadata.tenMay,
    };
  }

  private buildWhereClause(query: ListAttendanceRecordsQueryDto) {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (query.employeeCode) {
      conditions.push(
        '(nv.employee_code = ? OR CAST(cio.machine_user_id AS CHAR) = ?)',
      );
      params.push(query.employeeCode, query.employeeCode);
    }

    if (query.deviceIp) {
      conditions.push('m.ip_address = ?');
      params.push(query.deviceIp);
    }

    if (query.from) {
      const fromDateTime = formatMySqlDateTime(query.from);

      if (fromDateTime) {
        conditions.push('cio.punch_time >= ?');
        params.push(fromDateTime);
      }
    }

    if (query.to) {
      const toDateTime = formatMySqlDateTime(query.to);

      if (toDateTime) {
        conditions.push('cio.punch_time <= ?');
        params.push(toDateTime);
      }
    }

    if (conditions.length === 0) {
      return {
        whereSql: '',
        params,
      };
    }

    return {
      whereSql: `WHERE ${conditions.join(' AND ')}`,
      params,
    };
  }

  private resolveLimit(limit?: number) {
    if (!Number.isInteger(limit) || limit === undefined || limit < 1) {
      return 100;
    }

    return limit;
  }

  private resolveOffset(offset?: number) {
    if (!Number.isInteger(offset) || offset === undefined || offset < 0) {
      return 0;
    }

    return offset;
  }

  private chunk<T>(items: T[], size: number) {
    if (!Number.isInteger(size) || size <= 0 || items.length === 0) {
      return [];
    }
    const chunks: T[][] = [];

    for (let index = 0; index < items.length; index += size) {
      chunks.push(items.slice(index, index + size));
    }

    return chunks;
  }
}
