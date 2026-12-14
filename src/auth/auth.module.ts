import { Global, Module } from '@nestjs/common';
import { HrmModule } from '../hrm/hrm.module';
import { SettingsModule } from '../settings/settings.module';
import { OrganizationController } from '../hrm/controllers/organization.controller';
import { EmployeesController } from '../hrm/controllers/employees.controller';
import { AuthService } from './auth.service';
import { AttendanceAuthGuard } from './guards/attendance-auth.guard';

@Global()
@Module({
  imports: [HrmModule, SettingsModule],
  controllers: [OrganizationController, EmployeesController],
  providers: [AuthService, AttendanceAuthGuard],
  exports: [AuthService, AttendanceAuthGuard],
})
export class AuthModule {}
