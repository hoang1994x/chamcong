import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import {
  AttendanceMachineDriver,
  DeviceStatus,
  DeviceUserRecord,
} from './attendance-machine-driver.interface';
import { AttendanceDeviceConfig } from '../interfaces/attendance-device-config.interface';
import { AttendanceRecord } from '../interfaces/attendance-record.interface';

const execFileAsync = promisify(execFile);

type TimmyCheckResult = {
  success: boolean;
  serial?: string;
  ip?: string;
  port?: number;
  online?: boolean;
  error?: string;
};

type TimmyRawRecord = {
  enrollNumber: string;
  recordedAtRaw: string;
  inout: number;
  verifyMode: number;
};

type TimmyFetchResult = {
  success: boolean;
  serial?: string;
  total?: number;
  records?: TimmyRawRecord[];
  error?: string;
};

type TimmyRawUser = {
  enrollNumber: number;
  name?: string;
  privilege?: number;
  enabled?: number;
};

type TimmyUsersResult = {
  success: boolean;
  serial?: string;
  total?: number;
  users?: TimmyRawUser[];
  error?: string;
};

@Injectable()
export class TimmyAttendanceDriver implements AttendanceMachineDriver {
  readonly driverName = 'timmy';

  private readonly scriptPath = resolve(process.cwd(), 'tools', 'timmy-device.ps1');
  private readonly powershellPath = 'C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe';

  async checkConnection(config: AttendanceDeviceConfig): Promise<DeviceStatus> {
    try {
      const { stdout } = await execFileAsync(
        this.powershellPath,
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          this.scriptPath,
          '-Action',
          'check',
          '-IP',
          config.ip,
          '-Port',
          String(config.port || 5005),
          '-MachineNumber',
          '1',
        ],
        {
          cwd: resolve(process.cwd(), 'tools'),
          windowsHide: true,
          timeout: config.timeout || 30000,
        },
      );

      const parsed: TimmyCheckResult = JSON.parse(stdout.trim());

      if (!parsed.success) {
        throw new Error(parsed.error || 'Failed to check connection');
      }

      return {
        device: config,
        online: true,
        driver: this.driverName,
        details: parsed,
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
      const { stdout } = await execFileAsync(
        this.powershellPath,
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          this.scriptPath,
          '-Action',
          'fetch',
          '-IP',
          config.ip,
          '-Port',
          String(config.port || 5005),
          '-MachineNumber',
          '1',
        ],
        {
          cwd: resolve(process.cwd(), 'tools'),
          windowsHide: true,
          timeout: 120000,
          maxBuffer: 100 * 1024 * 1024,
        },
      );

      const parsed: TimmyFetchResult = JSON.parse(stdout.trim());

      if (!parsed.success || !Array.isArray(parsed.records)) {
        throw new Error(parsed.error || 'Failed to fetch attendance logs');
      }

      return parsed.records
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
      const { stdout } = await execFileAsync(
        this.powershellPath,
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          this.scriptPath,
          '-Action',
          'users',
          '-IP',
          config.ip,
          '-Port',
          String(config.port || 5005),
          '-MachineNumber',
          '1',
        ],
        {
          cwd: resolve(process.cwd(), 'tools'),
          windowsHide: true,
          timeout: 300000,
          maxBuffer: 50 * 1024 * 1024,
        },
      );

      const parsed: TimmyUsersResult = JSON.parse(stdout.trim());

      if (!parsed.success || !Array.isArray(parsed.users)) {
        throw new Error(parsed.error || 'Failed to fetch users from device');
      }

      return parsed.users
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
    raw: TimmyRawRecord,
  ): AttendanceRecord | null {
    const employeeCode = String(raw.enrollNumber || '').trim();
    if (!employeeCode || !raw.recordedAtRaw) {
      return null;
    }

    const recordedAt = new Date(raw.recordedAtRaw.replace(' ', 'T'));
    if (Number.isNaN(recordedAt.getTime())) {
      return null;
    }

    const state = raw.inout === 0 ? 'in' : raw.inout === 1 ? 'out' : String(raw.inout);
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
