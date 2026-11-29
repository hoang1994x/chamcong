import { Module } from '@nestjs/common';
import { AttendanceSettingsController } from './controllers/attendance-settings.controller';
import { AttendanceSettingsService } from './services/attendance-settings.service';

@Module({
  controllers: [AttendanceSettingsController],
  providers: [AttendanceSettingsService],
  exports: [AttendanceSettingsService],
})
export class SettingsModule {}

