import { Module } from '@nestjs/common';
import { AttendanceModule } from '../attendance/attendance.module';
import { SettingsModule } from '../settings/settings.module';
import { GamificationController } from './gamification.controller';
import { GamificationService } from './gamification.service';

@Module({
  imports: [AttendanceModule, SettingsModule],
  controllers: [GamificationController],
  providers: [GamificationService],
  exports: [GamificationService],
})
export class GamificationModule {}
