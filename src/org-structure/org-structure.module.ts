import { Global, Module, OnModuleInit } from '@nestjs/common';
import { registerOrgStructureService } from '../service/approvalWorkflow.service';
import { OrgStructureController } from './org-structure.controller';
import { OrgStructureService } from './org-structure.service';

@Global()
@Module({
  controllers: [OrgStructureController],
  providers: [OrgStructureService],
  exports: [OrgStructureService],
})
export class OrgStructureModule implements OnModuleInit {
  constructor(private readonly orgService: OrgStructureService) {}

  onModuleInit() {
    registerOrgStructureService(this.orgService);
  }
}
