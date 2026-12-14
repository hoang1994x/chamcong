import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ATTENDANCE_DRIVER,
  ATTENDANCE_RECORD_REPOSITORY,
} from './attendance.constants';
import { AttendanceController } from './controllers/attendance.controller';
import { DeviceController } from './controllers/device.controller';
import { LocationController } from './controllers/location.controller';
import { TimmyAttendanceDriver } from './drivers/timmy-attendance.driver';
import { ZktecoAttendanceDriver } from './drivers/zkteco-attendance.driver';
import { FileAttendanceRecordRepository } from './repositories/file-attendance-record.repository';
import { MySqlAttendanceRecordRepository } from './repositories/mysql-attendance-record.repository';
import { AttendanceAutoSyncService } from './services/attendance-auto-sync.service';
import { AttendanceDailyExportService } from './services/attendance-daily-export.service';
import { AttendanceDailyFullSyncService } from './services/attendance-daily-full-sync.service';
import { AttendanceQueryService } from './services/attendance-query.service';
import { AttendanceRealtimeSyncService } from './services/attendance-realtime-sync.service';
import { AttendanceSummaryService } from './services/attendance-summary.service';
import { AttendanceSyncService } from './services/attendance-sync.service';
import { LocationService } from './services/location.service';
import { MobilePunchService } from './services/mobile-punch.service';
import { HrmModule } from '../hrm/hrm.module';
import { RequestModule } from '../request/request.module';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [RequestModule, SettingsModule, HrmModule],
  controllers: [AttendanceController, DeviceController, LocationController],
  providers: [
    AttendanceQueryService,
    AttendanceDailyExportService,
    AttendanceSummaryService,
    AttendanceSyncService,
    AttendanceAutoSyncService,
    AttendanceRealtimeSyncService,
    AttendanceDailyFullSyncService,
    LocationService,
    MobilePunchService,
    {
      provide: ATTENDANCE_DRIVER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const driver = (
          configService.get<string>('ATTENDANCE_DRIVER', 'timmy') ?? 'timmy'
        ).toLowerCase();

        if (driver === 'timmy') {
          return new TimmyAttendanceDriver();
        }

        return new ZktecoAttendanceDriver();
      },
    },
    {
      provide: ATTENDANCE_RECORD_REPOSITORY,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const storage = (
          configService.get<string>('ATTENDANCE_STORAGE', 'mysql') ?? 'mysql'
        ).toLowerCase();

        if (storage === 'file') {
          return new FileAttendanceRecordRepository(
            configService.get<string>(
              'ATTENDANCE_STORAGE_FILE',
              './data/attendance-records.json',
            ),
          );
        }

        const mysqlPort = Number.parseInt(
          configService.get<string>('MYSQL_PORT', '3306'),
          10,
        );

        return new MySqlAttendanceRecordRepository({
          host: configService.get<string>('MYSQL_HOST', '127.0.0.1'),
          port: Number.isNaN(mysqlPort) ? 3306 : mysqlPort,
          user: configService.get<string>('MYSQL_USER', 'root'),
          password: configService.get<string>('MYSQL_PASSWORD', ''),
          database: configService.get<string>('MYSQL_DATABASE', 'dkpharma_db'),
        });
      },
    },
  ],
  exports: [
    AttendanceSummaryService,
    AttendanceQueryService,
    AttendanceSyncService,
    LocationService,
    MobilePunchService,
  ],
})
export class AttendanceModule {}
