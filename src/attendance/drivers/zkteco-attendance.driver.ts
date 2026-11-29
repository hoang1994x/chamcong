import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  AttendanceMachineDriver,
  DeviceStatus,
  DeviceUserRecord,
} from './attendance-machine-driver.interface';
import { AttendanceDeviceConfig } from '../interfaces/attendance-device-config.interface';
import { AttendanceRecord } from '../interfaces/attendance-record.interface';

type ZkAttendanceLog = {
  uid?: number | string;
  id?: string | number;
  userId?: string | number;
  deviceUserId?: string | number;
  userSn?: string | number;
  state?: string | number;
  timestamp?: Date | string;
  recordTime?: Date | string;
};

type ZkAttendanceResponse =
  | ZkAttendanceLog[]
  | {
      data?: ZkAttendanceLog[];
      err?: unknown;
    };

type ZkErrorLike = {
  err?: unknown;
  message?: string;
  code?: string;
  toast?: () => string;
  getError?: () => unknown;
};

type ZkClient = {
  createSocket(): Promise<void>;
  disconnect(): Promise<void>;
  getInfo(): Promise<unknown>;
  getAttendances(): Promise<ZkAttendanceResponse>;
  getUsers?(): Promise<unknown>;
};

type ZkModuleConstructor = new (
  ip: string,
  port: number,
  timeout: number,
  inPort: number,
) => ZkClient;

@Injectable()
export class ZktecoAttendanceDriver implements AttendanceMachineDriver {
  readonly driverName = 'zkteco';

  async checkConnection(config: AttendanceDeviceConfig): Promise<DeviceStatus> {
    const client = await this.createClient(config);

    try {
      await client.createSocket();
      const details = await client.getInfo();

      return {
        device: config,
        online: true,
        driver: this.driverName,
        details,
      };
    } catch (error) {
      throw new ServiceUnavailableException({
        message: 'Unable to connect to attendance device',
        device: config,
        error: this.formatError(error),
      });
    } finally {
      await this.safeDisconnect(client);
    }
  }

  async fetchAttendanceLogs(
    config: AttendanceDeviceConfig,
  ): Promise<AttendanceRecord[]> {
    const client = await this.createClient(config);

    try {
      await client.createSocket();
      const response = await client.getAttendances();
      const logs = this.normalizeAttendanceLogs(response);

      return logs
        .map((log) => this.mapLogToRecord(config, log))
        .filter((record): record is AttendanceRecord => record !== null);
    } catch (error) {
      throw new ServiceUnavailableException({
        message: 'Unable to fetch attendance logs from device',
        device: config,
        error: this.formatError(error),
      });
    } finally {
      await this.safeDisconnect(client);
    }
  }

  async fetchUsers(config: AttendanceDeviceConfig): Promise<DeviceUserRecord[]> {
    const client = await this.createClient(config);

    try {
      await client.createSocket();
      if (typeof client.getUsers !== 'function') {
        return [];
      }
      const response: any = await client.getUsers();
      const rawUsers: any[] = Array.isArray(response)
        ? response
        : Array.isArray(response?.data)
          ? response.data
          : [];

      const result: DeviceUserRecord[] = [];
      for (const u of rawUsers) {
        const rawId = u?.userId ?? u?.uid ?? u?.id;
        const machineUserId = Number.parseInt(String(rawId ?? ''), 10);
        if (!Number.isInteger(machineUserId) || machineUserId <= 0) continue;
        result.push({
          machineUserId,
          name: String(u?.name || '').replace(/\0/g, '').trim() || `NV #${machineUserId}`,
          cardNo: u?.cardno ? String(u.cardno) : undefined,
          role: u?.role != null ? Number(u.role) : undefined,
        });
      }
      return result;
    } catch (error) {
      throw new ServiceUnavailableException({
        message: 'Unable to fetch users from attendance device',
        device: config,
        error: this.formatError(error),
      });
    } finally {
      await this.safeDisconnect(client);
    }
  }

  private async createClient(config: AttendanceDeviceConfig): Promise<ZkClient> {
    const importedModule = (await import('node-zklib')) as {
      default?: ZkModuleConstructor;
    };
    const ZkLibrary = importedModule.default ?? (importedModule as unknown as ZkModuleConstructor);

    return new ZkLibrary(
      config.ip,
      config.port,
      config.timeout,
      config.inPort,
    );
  }

  private normalizeAttendanceLogs(response: ZkAttendanceResponse) {
    if (Array.isArray(response)) {
      return response;
    }

    if (response?.err) {
      throw new Error(this.formatError(response.err));
    }

    if (Array.isArray(response?.data)) {
      return response.data;
    }

    return [];
  }

  private mapLogToRecord(
    config: AttendanceDeviceConfig,
    log: ZkAttendanceLog,
  ): AttendanceRecord | null {
    const employeeCode = String(
      log.deviceUserId ?? log.userId ?? log.id ?? log.userSn ?? '',
    ).trim();
    const machineUserId = String(log.uid ?? log.userSn ?? '').trim();
    const recordedAtSource = log.timestamp ?? log.recordTime;

    if (!employeeCode || !recordedAtSource) {
      return null;
    }

    const recordedAt = new Date(recordedAtSource);

    if (Number.isNaN(recordedAt.getTime())) {
      return null;
    }

    const state = log.state === undefined ? 'unknown' : String(log.state);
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
      recordedAtRaw: String(recordedAtSource),
      state,
      uniqueKey,
      machineUserId: machineUserId || undefined,
    };
  }

  private formatError(error: unknown) {
    if (error instanceof Error) {
      return error.message;
    }

    if (typeof error === 'object' && error !== null) {
      const zkError = error as ZkErrorLike;

      if (typeof zkError.toast === 'function') {
        try {
          return zkError.toast();
        } catch {
          // Fall back to structured details below.
        }
      }

      if (typeof zkError.getError === 'function') {
        try {
          return JSON.stringify(zkError.getError());
        } catch {
          // Fall back to structured details below.
        }
      }

      try {
        return JSON.stringify(error);
      } catch {
        return String(error);
      }
    }

    return String(error);
  }

  private async safeDisconnect(client: ZkClient) {
    try {
      await client.disconnect();
    } catch {
      // Ignore disconnect errors so sync errors remain clear.
    }
  }
}
