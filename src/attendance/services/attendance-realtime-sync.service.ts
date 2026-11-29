import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AttendanceDeviceConfig } from '../interfaces/attendance-device-config.interface';
import { AttendanceRecord } from '../interfaces/attendance-record.interface';
import { AttendanceRecordRepository } from '../repositories/attendance-record.repository';
import { ATTENDANCE_RECORD_REPOSITORY } from '../attendance.constants';
import { Inject } from '@nestjs/common';

type ZkRealtimeLog = {
  userId?: string | number;
  deviceUserId?: string | number;
  id?: string | number;
  userSn?: string | number;
  uid?: string | number;
  attTime?: Date | string;
  recordTime?: Date | string;
  timestamp?: Date | string;
  state?: string | number;
};

type ZkRealtimeClient = {
  createSocket(
    cbError?: (error: unknown) => void,
    cbClose?: () => void,
  ): Promise<void>;
  disconnect(): Promise<void>;
  getRealTimeLogs(callback: (data: ZkRealtimeLog) => void): Promise<void> | void;
};

type ZkModuleConstructor = new (
  ip: string,
  port: number,
  timeout: number,
  inPort: number,
) => ZkRealtimeClient;

@Injectable()
export class AttendanceRealtimeSyncService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(AttendanceRealtimeSyncService.name);
  private client?: ZkRealtimeClient;
  private reconnectTimer?: NodeJS.Timeout;
  private enabled = false;
  private stopped = false;
  private connected = false;
  private connecting = false;
  private reconnectPaused = false;
  private reconnectMs = 15_000;
  private lastConnectedAt?: string;
  private lastDisconnectedAt?: string;
  private lastEventAt?: string;
  private lastErrorAt?: string;
  private lastError?: string;
  private received = 0;
  private inserted = 0;
  private skipped = 0;
  private saveChain = Promise.resolve();

  constructor(
    private readonly configService: ConfigService,
    @Inject(ATTENDANCE_RECORD_REPOSITORY)
    private readonly attendanceRecordRepository: AttendanceRecordRepository,
  ) {}

  onModuleInit() {
    this.enabled = this.parseBoolean(
      this.configService.get<string>('ATTENDANCE_REALTIME_SYNC_ENABLED'),
      false,
    );
    this.reconnectMs = this.parseNumber(
      this.configService.get<string>('ATTENDANCE_REALTIME_RECONNECT_MS'),
      15_000,
    );

    if (!this.enabled) {
      return;
    }

    void this.connect();
  }

  async onModuleDestroy() {
    this.stopped = true;
    this.clearReconnectTimer();
    await this.disconnectClient();
  }

  getStatus() {
    return {
      enabled: this.enabled,
      connected: this.connected,
      connecting: this.connecting,
      reconnectMs: this.reconnectMs,
      lastConnectedAt: this.lastConnectedAt,
      lastDisconnectedAt: this.lastDisconnectedAt,
      lastEventAt: this.lastEventAt,
      lastErrorAt: this.lastErrorAt,
      lastError: this.lastError,
      received: this.received,
      inserted: this.inserted,
      skipped: this.skipped,
    };
  }

  async reconnect() {
    await this.disconnectClient();
    await this.connect();
    return this.getStatus();
  }

  async runSuspended<T>(operation: () => Promise<T>): Promise<T> {
    const shouldReconnect = this.enabled && !this.stopped;
    this.reconnectPaused = true;
    this.clearReconnectTimer();
    await this.disconnectClient();

    try {
      return await operation();
    } finally {
      this.reconnectPaused = false;

      if (shouldReconnect) {
        await this.connect();
      }
    }
  }

  private async connect() {
    if (this.stopped || !this.enabled || this.connecting || this.connected) {
      return;
    }

    this.connecting = true;
    this.lastError = undefined;

    try {
      const config = this.resolveDeviceConfig();
      const client = await this.createClient(config);
      this.client = client;

      await client.createSocket(
        (error) => this.handleConnectionError(error),
        () => this.handleConnectionClosed(),
      );
      await client.getRealTimeLogs((data) => {
        this.enqueueRealtimeLog(config, data);
      });

      this.connected = true;
      this.lastConnectedAt = new Date().toISOString();
      this.logger.log(
        `Realtime attendance listener connected to ${config.ip}:${config.port}`,
      );
    } catch (error) {
      this.handleConnectionError(error);
      await this.disconnectClient();
      this.scheduleReconnect();
    } finally {
      this.connecting = false;
    }
  }

  private enqueueRealtimeLog(
    config: AttendanceDeviceConfig,
    log: ZkRealtimeLog,
  ) {
    this.saveChain = this.saveChain.then(
      () => this.saveRealtimeLog(config, log),
      () => this.saveRealtimeLog(config, log),
    );
  }

  private async saveRealtimeLog(
    config: AttendanceDeviceConfig,
    log: ZkRealtimeLog) {
    const record = this.mapRealtimeLogToRecord(config, log);

    if (!record) {
      this.skipped += 1;
      return;
    }

    this.received += 1;
    this.lastEventAt = new Date().toISOString();

    const saved = await this.attendanceRecordRepository.saveMany([record], {
      device: config,
    });
    this.inserted += saved.inserted;
    this.skipped += saved.skipped;
  }

  private mapRealtimeLogToRecord(
    config: AttendanceDeviceConfig,
    log: ZkRealtimeLog,
  ): AttendanceRecord | null {
    const employeeCode = String(
      log.userId ?? log.deviceUserId ?? log.id ?? log.userSn ?? '',
    ).trim();
    const machineUserId = String(log.uid ?? log.userSn ?? '').trim();
    const recordedAtSource = log.attTime ?? log.recordTime ?? log.timestamp;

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
      machineUserId: machineUserId || undefined,
      state,
      recordedAt: recordedAt.toISOString(),
      recordedAtRaw: String(recordedAtSource),
      uniqueKey,
    };
  }

  private async createClient(config: AttendanceDeviceConfig) {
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

  private resolveDeviceConfig(): AttendanceDeviceConfig {
    const ip = this.configService.get<string>('ATTENDANCE_DEVICE_IP');

    if (!ip) {
      throw new Error('ATTENDANCE_DEVICE_IP is required for realtime sync.');
    }

    return {
      name: this.configService.get<string>('ATTENDANCE_DEVICE_NAME'),
      ip,
      port: this.parseNumber(
        this.configService.get<string>('ATTENDANCE_DEVICE_PORT'),
        4370,
      ),
      timeout: this.parseNumber(
        this.configService.get<string>('ATTENDANCE_DEVICE_TIMEOUT'),
        60_000,
      ),
      inPort: this.parseNumber(
        this.configService.get<string>('ATTENDANCE_DEVICE_IN_PORT'),
        5200,
      ),
    };
  }

  private handleConnectionError(error: unknown) {
    this.lastErrorAt = new Date().toISOString();
    this.lastError = this.formatError(error);
    this.logger.error(`Realtime attendance listener error: ${this.lastError}`);
  }

  private handleConnectionClosed() {
    this.connected = false;
    this.lastDisconnectedAt = new Date().toISOString();

    if (!this.reconnectPaused) {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.stopped || !this.enabled || this.reconnectTimer) {
      return;
    }

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      void this.connect();
    }, this.reconnectMs);
    this.reconnectTimer.unref?.();
  }

  private async disconnectClient() {
    const client = this.client;
    this.client = undefined;
    this.connected = false;

    if (!client) {
      return;
    }

    try {
      await client.disconnect();
    } catch {
      // Ignore disconnect errors during reconnect/shutdown.
    }
  }

  private clearReconnectTimer() {
    if (!this.reconnectTimer) {
      return;
    }

    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = undefined;
  }

  private parseBoolean(rawValue: string | undefined, fallback: boolean) {
    if (rawValue === undefined || rawValue === null || rawValue === '') {
      return fallback;
    }

    return ['1', 'true', 'yes', 'on'].includes(rawValue.toLowerCase());
  }

  private parseNumber(rawValue: string | undefined, fallback: number) {
    if (rawValue === undefined || rawValue === null || rawValue === '') {
      return fallback;
    }

    const parsedValue = Number.parseInt(rawValue, 10);
    return Number.isNaN(parsedValue) ? fallback : parsedValue;
  }

  private formatError(error: unknown) {
    if (error instanceof Error) {
      return error.message;
    }

    if (typeof error === 'object' && error !== null) {
      try {
        return JSON.stringify(error);
      } catch {
        return String(error);
      }
    }

    return String(error);
  }
}



