import { Module } from '@nestjs/common';
import { RequestModule as AttendanceRequestSyncModule } from '../../request/request.module';
import { RequestsController } from './requests.controller';
import {
  RequestTypeController,
  RequestApproverController,
  RequestFollowerController,
  ApproverController,
  UpdateStatusController,
} from './requests-sub.controllers';
import { ApproversService } from './approvers.service';
import { RequestsService } from './requests.service';

@Module({
  imports: [AttendanceRequestSyncModule],
  controllers: [
    RequestsController,
    RequestTypeController,
    RequestApproverController,
    RequestFollowerController,
    ApproverController,
    UpdateStatusController,
  ],
  providers: [ApproversService, RequestsService],
  exports: [ApproversService, RequestsService],
})
export class RequestsModule {}
