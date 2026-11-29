import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AttendanceRealtimeSyncService } from './attendance-realtime-sync.service';
import {
  AttendanceSyncResult,
  AttendanceSyncService,
} from './attendance-sync.service';

@Injectable()
export class AttendanceDailyFullSyncService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(AttendanceDailyFullSyncService.name);
  private timer?: NodeJS.Timeout;
  private enabled = false;
  private stopped = false;
  private running = false;
  private syncTime = '23:00';
  private nextRunAt?: string;
  private lastStartedAt?: string;
  private lastFinishedAt?: string;
  private lastSuccessAt?: string;
  private lastErrorAt?: string;
  private lastError?: string;
  private lastResult?: AttendanceSyncResult;
  private skippedRuns = 0;

  constructor(
    private readonly configService: ConfigService,
    private readonly attendanceSyncService: AttendanceSyncService,
    private readonly attendanceRealtimeSyncService: AttendanceRealtimeSyncService,
  ) {}

  onModuleInit() {
    this.enabled = this.parseBoolean(
      this.configService.get<string>('ATTENDANCE_DAILY_FULL_SYNC_ENABLED'),
      false,
    );
    this.syncTime = this.parseTime(
      this.configService.get<string>('ATTENDANCE_DAILY_FULL_SYNC_TIME'),
      '23:00',
    );

    if (!this.enabled) {
      return;
    }

    this.scheduleNext();
  }

  onModuleDestroy() {
    this.stopped = true;
    this.clearTimer();
  }

  getStatus() {
    return {
      enabled: this.enabled,
      syncTime: this.syncTime,
      running: this.running,
      nextRunAt: this.nextRunAt,
      lastStartedAt: this.lastStartedAt,
      lastFinishedAt: this.lastFinishedAt,
      lastSuccessAt: this.lastSuccessAt,
      lastErrorAt: this.lastErrorAt,
      lastError: this.lastError,
      skippedRuns: this.skippedRuns,
      lastResult: this.lastResult,
    };
  }

  private scheduleNext() {
    this.clearTimer();

    if (this.stopped || !this.enabled) {
      this.nextRunAt = undefined;
      return;
    }

    const nextRun = this.computeNextRun();
    const delayMs = Math.max(nextRun.getTime() - Date.now(), 0);
    this.nextRunAt = nextRun.toISOString();
    this.timer = setTimeout(() => {
      void this.runScheduled();
    }, delayMs);
    this.timer.unref?.();
  }

  private async runScheduled() {
    try {
      await this.runOnce();
    } finally {
      this.scheduleNext();
    }
  }

  private async runOnce() {
    if (this.running || this.attendanceSyncService.isRunning()) {
      this.skippedRuns += 1;
      return;
    }

    this.running = true;
    this.lastStartedAt = new Date().toISOString();
    this.lastError = undefined;
    this.nextRunAt = undefined;

    try {
      const result = await this.attendanceRealtimeSyncService.runSuspended(
        () =>
          this.attendanceSyncService.sync(undefined, 'daily-full', {
            bypassFullSyncGuard: true,
          }),
      );
      this.lastResult = result;
      this.lastSuccessAt = result.timestamp;
      this.logger.log(
        `Daily full sync completed. fetched=${result.fetched}, inserted=${result.inserted}, skipped=${result.skipped}`,
      );
    } catch (error) {
      this.lastErrorAt = new Date().toISOString();
      this.lastError = this.formatError(error);
      this.logger.error(
        `Daily full sync failed: ${this.lastError}`,
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.lastFinishedAt = new Date().toISOString();
      this.running = false;
    }
  }

  private computeNextRun() {
    const [hour, minute] = this.syncTime.split(':').map((part) =>
      Number.parseInt(part, 10),
    );
    const nextRun = new Date();
    nextRun.setHours(hour, minute, 0, 0);

    if (nextRun.getTime() <= Date.now()) {
      nextRun.setDate(nextRun.getDate() + 1);
    }

    return nextRun;
  }

  private clearTimer() {
    if (!this.timer) {
      return;
    }

    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private parseBoolean(rawValue: string | undefined, fallback: boolean) {
    if (rawValue === undefined || rawValue === null || rawValue === '') {
      return fallback;
    }

    return ['1', 'true', 'yes', 'on'].includes(rawValue.toLowerCase());
  }

  private parseTime(rawValue: string | undefined, fallback: string) {
    if (!rawValue || !/^\d{2}:\d{2}$/.test(rawValue)) {
      return fallback;
    }

    const [hour, minute] = rawValue.split(':').map((part) =>
      Number.parseInt(part, 10),
    );

    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return fallback;
    }

    return rawValue;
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
