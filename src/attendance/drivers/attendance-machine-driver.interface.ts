import { AttendanceDeviceConfig } from '../interfaces/attendance-device-config.interface';
import { AttendanceRecord } from '../interfaces/attendance-record.interface';

export interface DeviceStatus {
  device: AttendanceDeviceConfig;
  online: boolean;
  driver: string;
  details?: unknown;
}

export type DeviceUserRecord = {
  machineUserId: number;
  name: string;
  cardNo?: string;
  role?: number;
};

export interface AttendanceMachineDriver {
  readonly driverName: string;
  checkConnection(config: AttendanceDeviceConfig): Promise<DeviceStatus>;
  fetchAttendanceLogs(config: AttendanceDeviceConfig): Promise<AttendanceRecord[]>;
  fetchUsers?(config: AttendanceDeviceConfig): Promise<DeviceUserRecord[]>;
}
