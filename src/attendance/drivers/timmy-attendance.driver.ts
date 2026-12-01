import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  AttendanceMachineDriver,
  DeviceStatus,
  DeviceUserRecord,
} from './attendance-machine-driver.interface';
import { TimmyTcpClient, TimmyTcpLogRecord } from './timmy-tcp.client';
import { AttendanceDeviceConfig } from '../interfaces/attendance-device-config.interface';
import { AttendanceRecord } from '../interfaces/attendance-record.interface';

@Injectable()
export class TimmyAttendanceDriver implements AttendanceMachineDriver {
  readonly driverName = 'timmy';

  private async withClient<T>(
    config: AttendanceDeviceConfig,
    timeoutMs: number,
    fn: (client: TimmyTcpClient) => Promise<T>,
    maxAttempts = 2,
  ): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const client = new TimmyTcpClient(
        config.ip,
        config.port || 5005,
        1,
        timeoutMs,
      );
      try {
        await client.connect();
        await client.open();
        return await fn(client);
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 1500));
        }
      } finally {
        client.close();
      }
    }
    throw lastError;
  }

  async checkConnection(config: AttendanceDeviceConfig): Promise<DeviceStatus> {
    try {
      const serial = await this.withClient(
        config,
        config.timeout || 30000,
        (client) => client.getSerialNumber(),
      );

      return {
        device: config,
        online: true,
        driver: this.driverName,
        details: {
          success: true,
          serial,
          ip: config.ip,
          port: config.port || 5005,
          online: true,
          transport: 'tcp-native',
        },
      };
    } catch (error) {
      throw new ServiceUnavailableException({
        message: 'Unable to connect to attendance device (Timmy driver)',
        device: config,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async fetchAttendanceLogs(
    config: AttendanceDeviceConfig,
  ): Promise<AttendanceRecord[]> {
    try {
      const records = await this.withClient(
        config,
        Math.max(config.timeout || 0, 120000),
        (client) => client.fetchAttendanceLogs(),
      );

      return records
        .map((log) => this.mapToRecord(config, log))
        .filter((record): record is AttendanceRecord => record !== null);
    } catch (error) {
      throw new ServiceUnavailableException({
        message: 'Unable to fetch attendance logs from device (Timmy driver)',
        device: config,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async fetchUsers(config: AttendanceDeviceConfig): Promise<DeviceUserRecord[]> {
    try {
      const users = await this.withClient(
        config,
        Math.max(config.timeout || 0, 120000),
        (client) => client.fetchAllUsers(),
      );

      return users
        .filter((u) => Number.isInteger(u.enrollNumber) && u.enrollNumber > 0)
        .map((u) => ({
          machineUserId: u.enrollNumber,
          name: String(u.name || '').trim() || `NV #${u.enrollNumber}`,
          role: u.privilege,
        }));
    } catch (error) {
      throw new ServiceUnavailableException({
        message: 'Unable to fetch users from device (Timmy driver)',
        device: config,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private mapToRecord(
    config: AttendanceDeviceConfig,
    raw: TimmyTcpLogRecord,
  ): AttendanceRecord | null {
    const employeeCode = String(raw.enrollNumber || '').trim();
    if (!employeeCode || !raw.recordedAtRaw) {
      return null;
    }

    const recordedAt = new Date(raw.recordedAtRaw.replace(' ', 'T'));
    if (Number.isNaN(recordedAt.getTime())) {
      return null;
    }

    const state =
      raw.inout === 0 ? 'in' : raw.inout === 1 ? 'out' : String(raw.inout);
    const uniqueKey = [
      config.ip,
      employeeCode,
      recordedAt.toISOString(),
      state,
    ].join('|');

    return {
      employeeCode,
      deviceIp: config.ip,
      deviceName: config.name,
      recordedAt: recordedAt.toISOString(),
      recordedAtRaw: raw.recordedAtRaw,
      state,
      uniqueKey,
      machineUserId: employeeCode,
    };
  }
}
