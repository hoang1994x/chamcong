import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AttendanceAutoSyncService } from '../../src/attendance/services/attendance-auto-sync.service';
import { AttendanceSyncService } from '../../src/attendance/services/attendance-sync.service';

const mockSyncService = {
  sync: jest.fn(),
  isRunning: jest.fn(() => false),
} as any;

const baseConfigService = {
  get: jest.fn((key: string, def?: any) => {
    const env: Record<string, string> = {
      ATTENDANCE_AUTO_SYNC_ENABLED: 'false',
      ATTENDANCE_AUTO_SYNC_RUN_ON_START: 'false',
      ATTENDANCE_AUTO_SYNC_INTERVAL_MS: '300000',
    };
    return env[key] ?? def;
  }),
};

describe('AttendanceAutoSyncService', () => {
  let service: AttendanceAutoSyncService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceAutoSyncService,
        { provide: ConfigService, useValue: baseConfigService },
        { provide: AttendanceSyncService, useValue: mockSyncService },
      ],
    }).compile();

    service = module.get(AttendanceAutoSyncService);
    configService = module.get(ConfigService);
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getStatus', () => {
    it('should return disabled status when auto sync is disabled', () => {
      const status = service.getStatus();

      expect(status.enabled).toBe(false);
      expect(status.runOnStart).toBe(false);
      expect(status.intervalMs).toBe(300_000);
    });
  });

  describe('runNow', () => {
    it('should run sync and return completed result', async () => {
      (configService.get as jest.Mock).mockImplementation((key: string) => {
        if (key === 'ATTENDANCE_AUTO_SYNC_ENABLED') return 'true';
        if (key === 'ATTENDANCE_AUTO_SYNC_INTERVAL_MS') return '300000';
        if (key === 'ATTENDANCE_AUTO_SYNC_RUN_ON_START') return 'false';
        return undefined;
      });

      const module = await Test.createTestingModule({
        providers: [
          AttendanceAutoSyncService,
          { provide: ConfigService, useValue: configService },
          { provide: AttendanceSyncService, useValue: mockSyncService },
        ],
      }).compile();
      const svc = module.get(AttendanceAutoSyncService);

      const fakeResult = {
        fetched: 10,
        inserted: 5,
        skipped: 5,
        timestamp: new Date().toISOString(),
      };
      mockSyncService.sync.mockResolvedValue(fakeResult);

      const result = await svc.runNow();

      expect(mockSyncService.sync).toHaveBeenCalledWith(undefined, 'manual');
      expect(result.status).toBe('completed');
      expect((result as any).result).toEqual(fakeResult);
    });

    it('should return skipped if sync is already running', async () => {
      (configService.get as jest.Mock).mockImplementation((key: string) => {
        if (key === 'ATTENDANCE_AUTO_SYNC_ENABLED') return 'true';
        if (key === 'ATTENDANCE_AUTO_SYNC_INTERVAL_MS') return '300000';
        if (key === 'ATTENDANCE_AUTO_SYNC_RUN_ON_START') return 'false';
        return undefined;
      });

      const module = await Test.createTestingModule({
        providers: [
          AttendanceAutoSyncService,
          { provide: ConfigService, useValue: configService },
          { provide: AttendanceSyncService, useValue: mockSyncService },
        ],
      }).compile();
      const svc = module.get(AttendanceAutoSyncService);

      mockSyncService.isRunning.mockReturnValue(true);

      const result = await svc.runNow();

      expect(result.status).toBe('skipped');
      expect((result as any).reason).toBe('sync-already-running');
    });
  });
});
