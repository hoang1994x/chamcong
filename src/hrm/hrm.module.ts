import { Module } from '@nestjs/common';
import { EmployeesController } from './controllers/employees.controller';
import { HrmIntegrationController } from './controllers/hrm-integration.controller';
import { HrmIntegrationService } from './services/hrm-integration.service';

@Module({
  controllers: [EmployeesController, HrmIntegrationController],
  providers: [HrmIntegrationService],
  exports: [HrmIntegrationService],
})
export class HrmModule {}
