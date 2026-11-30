import { Module } from '@nestjs/common';
import { AttendanceModule } from '../attendance/attendance.module';
import { AuthModule } from '../auth/auth.module';
import { HrmModule } from '../hrm/hrm.module';
import { MealModule } from '../meal/meal.module';
import { SettingsModule } from '../settings/settings.module';
import { McpOAuthService } from './mcp-oauth.service';
import { McpWellKnownController } from './mcp-wellknown.controller';
import { McpController } from './mcp.controller';
import { McpService } from './mcp.service';

@Module({
  imports: [
    AuthModule,
    AttendanceModule,
    HrmModule,
    MealModule,
    SettingsModule,
  ],
  controllers: [McpController, McpWellKnownController],
  providers: [McpOAuthService, McpService],
})
export class McpModule {}
