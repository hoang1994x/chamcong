import { Module } from '@nestjs/common';
import {
  ItemsController,
  SupplyStationeryController,
  SapItemsController,
  BusinessPartnersController,
  InvoiceItemsController,
  LeaveHourController,
  OvertimeController,
} from './common-data.controller';
import { CommonDataService } from './common-data.service';

@Module({
  controllers: [
    ItemsController,
    SupplyStationeryController,
    SapItemsController,
    BusinessPartnersController,
    InvoiceItemsController,
    LeaveHourController,
    OvertimeController,
  ],
  providers: [CommonDataService],
  exports: [CommonDataService],
})
export class CommonDataModule {}
