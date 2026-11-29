import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { ListAttendanceRecordsQueryDto } from '../dto/list-attendance-records-query.dto';
import { AttendanceRecord } from '../interfaces/attendance-record.interface';
import {
  AttendanceRecordRepository,
  SaveAttendanceRecordsOptions,
} from './attendance-record.repository';

export class FileAttendanceRecordRepository
  implements AttendanceRecordRepository
{
  private readonly storageFilePath: string;
  private writeChain = Promise.resolve();

  constructor(storageFilePath: string) {
    this.storageFilePath = resolve(storageFilePath);
  }

  async saveMany(
    records: AttendanceRecord[],
    _options?: SaveAttendanceRecordsOptions,
  ) {
    return this.enqueueWrite(async () => {
      await this.ensureStorageDirectory();
      const existingRecords = await this.readAll();
      const existingKeys = new Set(
        existingRecords.map((record) => record.uniqueKey),
      );
      const now = new Date().toISOString();

      let inserted = 0;
      let skipped = 0;

      for (const record of records) {
        if (existingKeys.has(record.uniqueKey)) {
          skipped += 1;
          continue;
        }

        existingRecords.push({
          ...record,
          syncedAt: now,
        });
        existingKeys.add(record.uniqueKey);
        inserted += 1;
      }

      existingRecords.sort((left, right) =>
        left.recordedAt.localeCompare(right.recordedAt),
      );

      await writeFile(
        this.storageFilePath,
        JSON.stringify(existingRecords, null, 2),
        'utf8',
      );

      return {
        inserted,
        skipped,
        total: records.length,
      };
    });
  }

  async findMany(query: ListAttendanceRecordsQueryDto) {
    const records = await this.filterRecords(query);
    const offset = query.offset ?? 0;
    const limit = query.limit ?? 100;

    return records.slice(offset, offset + limit);
  }

  async count(query: ListAttendanceRecordsQueryDto) {
    const records = await this.filterRecords(query);
    return records.length;
  }

  private async filterRecords(query: ListAttendanceRecordsQueryDto) {
    const records = await this.readAll();
    const fromTime = query.from ? new Date(query.from).getTime() : undefined;
    const toTime = query.to ? new Date(query.to).getTime() : undefined;

    return records.filter((record) => {
      if (query.employeeCode && record.employeeCode !== query.employeeCode) {
        return false;
      }

      if (query.deviceIp && record.deviceIp !== query.deviceIp) {
        return false;
      }

      const recordTime = new Date(record.recordedAt).getTime();

      if (fromTime !== undefined && recordTime < fromTime) {
        return false;
      }

      if (toTime !== undefined && recordTime > toTime) {
        return false;
      }

      return true;
    });
  }

  private async readAll(): Promise<AttendanceRecord[]> {
    try {
      const content = await readFile(this.storageFilePath, 'utf8');
      const parsed = JSON.parse(content) as AttendanceRecord[];

      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      const errorCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String(error.code)
          : undefined;

      if (errorCode === 'ENOENT') {
        return [];
      }

      throw error;
    }
  }

  private async ensureStorageDirectory() {
    await mkdir(dirname(this.storageFilePath), {
      recursive: true,
    });
  }

  private async enqueueWrite<T>(operation: () => Promise<T>): Promise<T> {
    const nextWrite = this.writeChain.then(operation, operation);
    this.writeChain = nextWrite.then(
      () => undefined,
      () => undefined,
    );
    return nextWrite;
  }
}
