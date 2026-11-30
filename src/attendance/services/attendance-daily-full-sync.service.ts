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
  private syncTimes: string[] = ['23:00'];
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
    this.syncTimes = this.parseTimes(
      this.configService.get<string>('ATTENDANCE_DAILY_FULL_SYNC_TIME'),
      ['23:00'],
    );
    this.syncTime = this.syncTimes.join(', ');

    if (!this.enabled) {
      return;
    }

    this.logger.log(`Daily full sync enabled for slots: ${this.syncTime}`);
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
      syncTimes: this.syncTimes,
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
    const nowMs = Date.now();
    const candidates: Date[] = [];

    for (const slot of this.syncTimes) {
      const [hour, minute] = slot
        .split(':')
        .map((part) => Number.parseInt(part, 10));
      const candidate = new Date(nowMs);
      candidate.setHours(hour, minute, 0, 0);

      if (candidate.getTime() <= nowMs + 1000) {
        candidate.setDate(candidate.getDate() + 1);
      }

      candidates.push(candidate);
    }

    candidates.sort((a, b) => a.getTime() - b.getTime());
    return candidates[0];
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

  private parseTimes(rawValue: string | undefined, fallback: string[]) {
    if (!rawValue) {
      return fallback;
    }

    const validSlots = new Set<string>();
    for (const part of rawValue.split(',')) {
      const trimmed = part.trim();
      const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
      if (!match) {
        continue;
      }

      const hour = Number.parseInt(match[1], 10);
      const minute = Number.parseInt(match[2], 10);
      if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
        continue;
      }

      validSlots.add(
        `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      );
    }

    if (validSlots.size === 0) {
      return fallback;
    }

    return Array.from(validSlots).sort();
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
