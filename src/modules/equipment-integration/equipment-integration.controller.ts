import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import {
  CreateFinancialFromCmmsDto,
  EquipmentIntegrationService,
  SyncCmmsCaseStatusDto,
} from './equipment-integration.service';

@ApiTags('Equipment Integration (DK Request <-> CMMS PJ01)')
@Controller('integrations/equipment')
export class EquipmentIntegrationController {
  constructor(private readonly integrationService: EquipmentIntegrationService) {}

  @Get('purchase-requests')
  @ApiOperation({
    summary: 'Contract 1: CMMS kéo danh sách Đề nghị mua thiết bị / vật tư từ DK Request',
  })
  @ApiQuery({ name: 'status', required: false, example: 'APPROVED' })
  listPurchaseRequests(
    @Headers('x-integration-key') integrationKey?: string,
    @Query('status') status?: string,
  ) {
    this.integrationService.verifyIntegrationKey(integrationKey);
    return this.integrationService.listPurchaseRequests(status);
  }

  @Post('create-financial-request')
  @ApiOperation({
    summary: 'Contract 2: CMMS tạo phiếu Tạm ứng hoặc Đề nghị Thanh toán gắn vào PR gốc',
  })
  createFinancialRequest(
    @Headers('x-integration-key') integrationKey: string | undefined,
    @Body() body: CreateFinancialFromCmmsDto,
  ) {
    this.integrationService.verifyIntegrationKey(integrationKey);
    return this.integrationService.createFinancialRequestFromCmms(body);
  }

  @Patch('sync-case-status')
  @ApiOperation({
    summary: 'CMMS đồng bộ trạng thái đặt hàng / giao hàng / nghiệm thu bàn giao về DK Request',
  })
  syncCaseStatus(
    @Headers('x-integration-key') integrationKey: string | undefined,
    @Body() body: SyncCmmsCaseStatusDto,
  ) {
    this.integrationService.verifyIntegrationKey(integrationKey);
    return this.integrationService.syncCaseStatus(body);
  }

  @Get('chain/:requestId')
  @UseGuards(AttendanceAuthGuard)
  @ApiOperation({
    summary: 'Lấy chuỗi liên kết PR <-> CMMS <-> Tạm ứng <-> Thanh toán cho màn hình Chi tiết Request',
  })
  getLinkedChain(@Param('requestId', ParseIntPipe) requestId: number) {
    return this.integrationService.getLinkedChain(requestId);
  }
}
