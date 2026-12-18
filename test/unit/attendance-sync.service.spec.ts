import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ATTENDANCE_DRIVER,
  ATTENDANCE_RECORD_REPOSITORY,
} from '../../src/attendance/attendance.constants';
import {
  AttendanceSyncService,
  SyncTrigger,
} from '../../src/attendance/services/attendance-sync.service';
import { AttendanceMachineDriver } from '../../src/attendance/drivers/attendance-machine-driver.interface';
import { AttendanceRecordRepository } from '../../src/attendance/repositories/attendance-record.repository';
import { AttendanceDeviceConfig } from '../../src/attendance/interfaces/attendance-device-config.interface';
import { AttendanceRecord } from '../../src/attendance/interfaces/attendance-record.interface';

const mockDriver = {
  driverName: 'test-driver',
  checkConnection: jest.fn(),
  fetchAttendanceLogs: jest.fn(),
  fetchUsers: jest.fn(),
} as any;

const mockRepository = {
  saveMany: jest.fn(),
} as any;

const envDefaults: Record<string, string> = {
  ATTENDANCE_DEVICE_IP: '192.168.100.201',
  ATTENDANCE_DEVICE_PORT: '5005',
  ATTENDANCE_DEVICE_TIMEOUT: '60000',
  ATTENDANCE_DEVICE_IN_PORT: '5200',
  ATTENDANCE_DEVICE_NAME: 'Test Device',
  ATTENDANCE_FULL_SYNC_ENABLED: 'true',
};

const baseConfigService = {
  get: (key: string, def?: any) => envDefaults[key] ?? def,
};

describe('AttendanceSyncService', () => {
  let service: AttendanceSyncService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceSyncService,
        { provide: ConfigService, useValue: baseConfigService },
        { provide: ATTENDANCE_DRIVER, useValue: mockDriver },
        { provide: ATTENDANCE_RECORD_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    service = module.get(AttendanceSyncService);
    configService = module.get(ConfigService);
    jest.clearAllMocks();
  });

  const expectedConfig: AttendanceDeviceConfig = {
    name: 'Test Device',
    ip: '192.168.100.201',
    port: 5005,
    timeout: 60000,
    inPort: 5200,
  };

  describe('checkDefaultDevice', () => {
    it('should call driver.checkConnection with resolved config', async () => {
      mockDriver.checkConnection.mockResolvedValue({
        device: expectedConfig,
        online: true,
        driver: 'test-driver',
      });

      const result = await service.checkDefaultDevice();

      expect(mockDriver.checkConnection).toHaveBeenCalledWith(expectedConfig);
      expect(result.online).toBe(true);
      expect(result.driver).toBe('test-driver');
    });

    it('should throw BadRequestException when device IP is missing', async () => {
      const originalGet = configService.get;
      (configService as any).get = (key: string) => {
        if (key === 'ATTENDANCE_DEVICE_IP') return undefined;
        return originalGet(key);
      };

      await expect(service.checkDefaultDevice()).rejects.toBeInstanceOf(
        BadRequestException,
      );

      (configService as any).get = originalGet;
    });
  });

  describe('sync', () => {
    const records: AttendanceRecord[] = [
      {
        employeeCode: '1001',
        deviceIp: '192.168.100.201',
        deviceName: 'Test Device',
        state: 'in',
        recordedAt: '2026-01-01T08:00:00Z',
        recordedAtRaw: '08:00',
        uniqueKey: 'key1',
      },
    ];

    beforeEach(() => {
      mockRepository.saveMany.mockResolvedValue({
        inserted: 1,
        skipped: 0,
        total: 1,
      });
      mockDriver.fetchAttendanceLogs.mockResolvedValue(records);
    });

    it('should fetch logs, save them, and return sync result', async () => {
      const result = await service.sync(undefined, 'manual');

      expect(mockDriver.fetchAttendanceLogs).toHaveBeenCalledWith(
        expectedConfig,
      );
      expect(mockRepository.saveMany).toHaveBeenCalledWith(records, {
        device: expectedConfig,
      });
      expect(result.driver).toBe('test-driver');
      expect(result.trigger).toBe('manual');
      expect(result.fetched).toBe(1);
      expect(result.inserted).toBe(1);
      expect(result.skipped).toBe(0);
    });

    it('should bypass full sync guard when option is set', async () => {
      const originalGet = configService.get;
      (configService as any).get = (key: string) => {
        if (key === 'ATTENDANCE_FULL_SYNC_ENABLED') return 'false';
        return originalGet(key);
      };

      await expect(
        service.sync(undefined, 'manual', { bypassFullSyncGuard: true }),
      ).resolves.toBeDefined();

      (configService as any).get = originalGet;
    });

    it('should throw ConflictException when full sync is disabled and no bypass', async () => {
      const originalGet = configService.get;
      (configService as any).get = (key: string) => {
        if (key === 'ATTENDANCE_FULL_SYNC_ENABLED') return 'false';
        return originalGet(key);
      };

      await expect(
        service.sync(undefined, 'manual'),
      ).rejects.toBeInstanceOf(ConflictException);

      (configService as any).get = originalGet;
    });

    it('should return the same promise if sync is already running', async () => {
      mockDriver.fetchAttendanceLogs.mockResolvedValue([]);

      const promise1 = service.sync(undefined, 'manual');
      const promise2 = service.sync(undefined, 'manual');

      const [r1, r2] = await Promise.all([promise1, promise2]);
      expect(r1).toBe(r2);
    });
  });

  describe('fetchDeviceUsers', () => {
    it('should call driver.fetchUsers and return users', async () => {
      const users = [
        { machineUserId: 1, name: 'Nguyen Van A' },
      ];
      mockDriver.fetchUsers.mockResolvedValue(users);

      const result = await service.fetchDeviceUsers();

      expect(mockDriver.fetchUsers).toHaveBeenCalledWith(expectedConfig);
      expect(result).toEqual(users);
    });

    it('should return empty array if driver does not implement fetchUsers', async () => {
      const driverNoFetchUsers = {
        driverName: 'no-fetch',
        checkConnection: jest.fn(),
        fetchAttendanceLogs: jest.fn(),
      } as unknown as AttendanceMachineDriver;

      const module = await Test.createTestingModule({
        providers: [
          AttendanceSyncService,
          { provide: ConfigService, useValue: baseConfigService },
          { provide: ATTENDANCE_DRIVER, useValue: driverNoFetchUsers },
          { provide: ATTENDANCE_RECORD_REPOSITORY, useValue: mockRepository },
        ],
      }).compile();
      const svc = module.get(AttendanceSyncService);

      const result = await svc.fetchDeviceUsers();
      expect(result).toEqual([]);
    });
  });
});
