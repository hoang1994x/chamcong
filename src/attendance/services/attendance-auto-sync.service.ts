import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AttendanceSyncResult,
  AttendanceSyncService,
  SyncTrigger,
} from './attendance-sync.service';

type AutoSyncRunResult =
  | {
      status: 'completed';
      trigger: SyncTrigger;
      result: AttendanceSyncResult;
    }
  | {
      status: 'skipped';
      trigger: SyncTrigger;
      reason: 'sync-already-running' | 'auto-sync-disabled';
      timestamp: string;
    };

@Injectable()
export class AttendanceAutoSyncService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(AttendanceAutoSyncService.name);
  private timer?: NodeJS.Timeout;
  private enabled = false;
  private runOnStart = false;
  private stopped = false;
  private intervalMs = 300_000;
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
  ) {}

  onModuleInit() {
    this.enabled = this.parseBoolean(
      this.configService.get<string>('ATTENDANCE_AUTO_SYNC_ENABLED'),
      false,
    );
    this.runOnStart = this.parseBoolean(
      this.configService.get<string>('ATTENDANCE_AUTO_SYNC_RUN_ON_START'),
      false,
    );
    this.intervalMs = this.parseInterval(
      this.configService.get<string>('ATTENDANCE_AUTO_SYNC_INTERVAL_MS'),
      300_000,
    );

    if (!this.enabled) {
      return;
    }

    this.scheduleNext(this.runOnStart ? 0 : this.intervalMs);
  }

  onModuleDestroy() {
    this.stopped = true;
    this.clearTimer();
  }

  getStatus() {
    return {
      enabled: this.enabled,
      intervalMs: this.intervalMs,
      intervalMinutes: this.intervalMs / 60_000,
      runOnStart: this.runOnStart,
      running: this.attendanceSyncService.isRunning(),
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

  async runNow(): Promise<AutoSyncRunResult> {
    const result = await this.runOnce('manual');

    if (result.status === 'completed') {
      this.scheduleNext(this.intervalMs);
    }

    return result;
  }

  private scheduleNext(delayMs: number) {
    this.clearTimer();

    if (this.stopped || !this.enabled) {
      this.nextRunAt = undefined;
      return;
    }

    this.nextRunAt = new Date(Date.now() + delayMs).toISOString();
    this.timer = setTimeout(() => {
      void this.runScheduled();
    }, delayMs);
    this.timer.unref?.();
  }

  private async runScheduled() {
    try {
      await this.runOnce('auto');
    } finally {
      this.scheduleNext(this.intervalMs);
    }
  }

  private async runOnce(trigger: SyncTrigger): Promise<AutoSyncRunResult> {
    if (!this.enabled && trigger === 'auto') {
      return {
        status: 'skipped',
        trigger,
        reason: 'auto-sync-disabled',
        timestamp: new Date().toISOString(),
      };
    }

    if (this.attendanceSyncService.isRunning()) {
      this.skippedRuns += 1;
      return {
        status: 'skipped',
        trigger,
        reason: 'sync-already-running',
        timestamp: new Date().toISOString(),
      };
    }

    this.lastStartedAt = new Date().toISOString();
    this.lastError = undefined;

    if (trigger === 'auto') {
      this.nextRunAt = undefined;
    }

    try {
      const result = await this.attendanceSyncService.sync(undefined, trigger);
      this.lastResult = result;
      this.lastSuccessAt = result.timestamp;

      return {
        status: 'completed',
        trigger,
        result,
      };
    } catch (error) {
      this.lastErrorAt = new Date().toISOString();
      this.lastError = this.formatError(error);
      this.logger.error(
        `Auto attendance sync failed: ${this.lastError}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    } finally {
      this.lastFinishedAt = new Date().toISOString();
    }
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

  private parseInterval(rawValue: string | undefined, fallback: number) {
    const parsedValue =
      rawValue === undefined || rawValue === null || rawValue === ''
        ? fallback
        : Number.parseInt(rawValue, 10);

    if (Number.isNaN(parsedValue)) {
      return fallback;
    }

    return Math.max(parsedValue, 60_000);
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

