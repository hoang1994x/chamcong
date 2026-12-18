import { Module } from '@nestjs/common';
import { HrmIntegrationController } from './controllers/hrm-integration.controller';
import { HrmIntegrationService } from './services/hrm-integration.service';
import { OrganizationEmployeeReader } from './services/organization-employee-reader.service';

@Module({
  controllers: [HrmIntegrationController],
  providers: [HrmIntegrationService, OrganizationEmployeeReader],
  exports: [HrmIntegrationService, OrganizationEmployeeReader],
})
export class HrmModule {}
