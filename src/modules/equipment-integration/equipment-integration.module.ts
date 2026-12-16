import { Global, Module } from '@nestjs/common';
import { EquipmentIntegrationController } from './equipment-integration.controller';
import { EquipmentIntegrationService } from './equipment-integration.service';

@Global()
@Module({
  controllers: [EquipmentIntegrationController],
  providers: [EquipmentIntegrationService],
  exports: [EquipmentIntegrationService],
})
export class EquipmentIntegrationModule {}
