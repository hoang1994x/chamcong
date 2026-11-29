import { Module } from '@nestjs/common';
import { RequestIntegrationController } from './controllers/request-integration.controller';
import { RequestIntegrationService } from './services/request-integration.service';

@Module({
  controllers: [RequestIntegrationController],
  providers: [RequestIntegrationService],
  exports: [RequestIntegrationService],
})
export class RequestModule {}
