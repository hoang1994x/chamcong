import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AttendanceModule } from './attendance/attendance.module';
import { AuthModule } from './auth/auth.module';
import { GamificationModule } from './gamification/gamification.module';
import { HealthController } from './health.controller';
import { HrmModule } from './hrm/hrm.module';
import { MealModule } from './meal/meal.module';
import { McpModule } from './mcp/mcp.module';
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
    GamificationModule,
    HrmModule,
    MealModule,
    McpModule,
    PayrollModule,
    RequestModule,
    SettingsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
