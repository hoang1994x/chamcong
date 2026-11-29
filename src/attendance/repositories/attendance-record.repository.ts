import { ListAttendanceRecordsQueryDto } from '../dto/list-attendance-records-query.dto';
import { AttendanceDeviceConfig } from '../interfaces/attendance-device-config.interface';
import { AttendanceRecord } from '../interfaces/attendance-record.interface';

export type SaveAttendanceRecordsOptions = {
  device?: AttendanceDeviceConfig;
};

export interface AttendanceRecordRepository {
  saveMany(
    records: AttendanceRecord[],
    options?: SaveAttendanceRecordsOptions,
  ): Promise<{
    inserted: number;
    skipped: number;
    total: number;
  }>;
  findMany(query: ListAttendanceRecordsQueryDto): Promise<AttendanceRecord[]>;
  count(query: ListAttendanceRecordsQueryDto): Promise<number>;
}
