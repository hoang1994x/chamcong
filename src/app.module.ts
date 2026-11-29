import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AttendanceModule } from './attendance/attendance.module';
import { AuthModule } from './auth/auth.module';
import { HealthController } from './health.controller';
import { HrmModule } from './hrm/hrm.module';
import { PayrollModule } from './payroll/payroll.module';
import { RequestModule } from './request/request.module';
import { SettingsModule } from './settings/settings.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    AuthModule,
    AttendanceModule,
    HrmModule,
    PayrollModule,
    RequestModule,
    SettingsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
