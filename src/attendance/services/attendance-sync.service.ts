import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ATTENDANCE_DRIVER,
  ATTENDANCE_RECORD_REPOSITORY,
} from '../attendance.constants';
import { DeviceConfigDto } from '../dto/device-config.dto';
import {
  AttendanceMachineDriver,
  DeviceUserRecord,
} from '../drivers/attendance-machine-driver.interface';
import { AttendanceDeviceConfig } from '../interfaces/attendance-device-config.interface';
import { AttendanceRecordRepository } from '../repositories/attendance-record.repository';

export type SyncTrigger = 'manual' | 'auto' | 'daily-full';

export type AttendanceSyncOptions = {
  bypassFullSyncGuard?: boolean;
};

export type AttendanceSyncResult = {
  device: AttendanceDeviceConfig;
  driver: string;
  trigger: SyncTrigger;
  accessMode: 'read-only';
  fetched: number;
  inserted: number;
  skipped: number;
  timestamp: string;
};

@Injectable()
export class AttendanceSyncService {
  private readonly logger = new Logger(AttendanceSyncService.name);
  private currentSync?: Promise<AttendanceSyncResult>;
  private readonly postSyncHooks: Array<
    (result: AttendanceSyncResult) => Promise<void> | void
  > = [];

  constructor(
    private readonly configService: ConfigService,
    @Inject(ATTENDANCE_DRIVER)
    private readonly attendanceMachineDriver: AttendanceMachineDriver,
    @Inject(ATTENDANCE_RECORD_REPOSITORY)
    private readonly attendanceRecordRepository: AttendanceRecordRepository,
  ) {}

  registerPostSyncHook(
    hook: (result: AttendanceSyncResult) => Promise<void> | void,
  ) {
    this.postSyncHooks.push(hook);
  }

  async checkDefaultDevice() {
    const config = this.resolveDeviceConfig();
    return this.attendanceMachineDriver.checkConnection(config);
  }

  async fetchDeviceUsers(deviceOverride?: DeviceConfigDto): Promise<DeviceUserRecord[]> {
    const config = this.resolveDeviceConfig(deviceOverride);
    if (typeof this.attendanceMachineDriver.fetchUsers === 'function') {
      return this.attendanceMachineDriver.fetchUsers(config);
    }
    return [];
  }

  isRunning() {
    return this.currentSync !== undefined;
  }

  async sync(
    deviceOverride?: DeviceConfigDto,
    trigger: SyncTrigger = 'manual',
    options: AttendanceSyncOptions = {},
  ): Promise<AttendanceSyncResult> {
    if (!options.bypassFullSyncGuard && !this.isFullSyncEnabled()) {
      throw new ConflictException({
        message:
          'Full attendance log sync is disabled because it can make the device busy. Use realtime sync during working hours, and enable ATTENDANCE_FULL_SYNC_ENABLED only for off-hour reconciliation.',
        accessMode: 'read-only',
      });
    }

    if (this.currentSync) {
      return this.currentSync;
    }

    this.currentSync = this.executeSync(deviceOverride, trigger).finally(() => {
      this.currentSync = undefined;
    });

    return this.currentSync;
  }

  private async executeSync(
    deviceOverride: DeviceConfigDto | undefined,
    trigger: SyncTrigger,
  ): Promise<AttendanceSyncResult> {
    const config = this.resolveDeviceConfig(deviceOverride);
    const records = await this.attendanceMachineDriver.fetchAttendanceLogs(config);
    const saved = await this.attendanceRecordRepository.saveMany(records, {
      device: config,
    });

    const result: AttendanceSyncResult = {
      device: config,
      driver: this.attendanceMachineDriver.driverName,
      trigger,
      accessMode: 'read-only',
      fetched: records.length,
      inserted: saved.inserted,
      skipped: saved.skipped,
      timestamp: new Date().toISOString(),
    };

    for (const hook of this.postSyncHooks) {
      try {
        await hook(result);
      } catch (err) {
        this.logger.error(
          `Post-sync hook failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    return result;
  }

  private resolveDeviceConfig(
    deviceOverride?: DeviceConfigDto,
  ): AttendanceDeviceConfig {
    const ip =
      deviceOverride?.ip ?? this.configService.get<string>('ATTENDANCE_DEVICE_IP');

    if (!ip) {
      throw new BadRequestException(
        'Attendance device IP is required. Set ATTENDANCE_DEVICE_IP or pass device.ip in the request body.',
      );
    }

    const port = this.parseNumber(
      deviceOverride?.port ?? this.configService.get<string>('ATTENDANCE_DEVICE_PORT'),
      4370,
      'ATTENDANCE_DEVICE_PORT',
    );
    const timeout = this.parseNumber(
      deviceOverride?.timeout ??
        this.configService.get<string>('ATTENDANCE_DEVICE_TIMEOUT'),
      5000,
      'ATTENDANCE_DEVICE_TIMEOUT',
    );
    const inPort = this.parseNumber(
      deviceOverride?.inPort ??
        this.configService.get<string>('ATTENDANCE_DEVICE_IN_PORT'),
      5200,
      'ATTENDANCE_DEVICE_IN_PORT',
    );

    return {
      name:
        deviceOverride?.name ??
        this.configService.get<string>('ATTENDANCE_DEVICE_NAME'),
      ip,
      port,
      timeout,
      inPort,
    };
  }

  private parseNumber(
    rawValue: number | string | undefined,
    fallback: number,
    fieldName: string,
  ) {
    if (rawValue === undefined || rawValue === null || rawValue === '') {
      return fallback;
    }

    const parsedValue =
      typeof rawValue === 'number' ? rawValue : Number.parseInt(rawValue, 10);

    if (Number.isNaN(parsedValue)) {
      throw new BadRequestException(`${fieldName} must be a valid number.`);
    }

    return parsedValue;
  }

  private isFullSyncEnabled() {
    const rawValue = this.configService.get<string>(
      'ATTENDANCE_FULL_SYNC_ENABLED',
      'false',
    );

    return ['1', 'true', 'yes', 'on'].includes(rawValue.toLowerCase());
  }
}
