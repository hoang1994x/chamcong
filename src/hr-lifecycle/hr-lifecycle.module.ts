import { Module } from '@nestjs/common';
import { HrLifecycleController } from './hr-lifecycle.controller';
import { HrLifecycleService } from './hr-lifecycle.service';

@Module({
  controllers: [HrLifecycleController],
  providers: [HrLifecycleService],
  exports: [HrLifecycleService],
})
export class HrLifecycleModule {}
