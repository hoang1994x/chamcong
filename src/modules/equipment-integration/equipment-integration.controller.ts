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
  CreatePurchaseRequestFromCmmsDto,
  EquipmentIntegrationService,
  SyncCmmsCaseStatusDto,
} from './equipment-integration.service';

@ApiTags('Equipment Integration (DK Request <-> CMMS PJ01)')
@Controller('integrations/equipment')
export class EquipmentIntegrationController {
  constructor(private readonly integrationService: EquipmentIntegrationService) {}

  @Post('create-purchase-request')
  @ApiOperation({
    summary:
      'Zero-Switch: CMMS tự tạo Đề nghị mua thiết bị/vật tư trên DK Request + tự gán người duyệt + bắn thông báo ngay',
  })
  createPurchaseRequest(
    @Headers('x-integration-key') integrationKey: string | undefined,
    @Body() body: CreatePurchaseRequestFromCmmsDto,
  ) {
    this.integrationService.verifyIntegrationKey(integrationKey);
    return this.integrationService.createPurchaseRequestFromCmms(body);
  }

  @Get('request-status/:requestId')
  @ApiOperation({
    summary: 'CMMS lấy trạng thái duyệt trực tiếp từng bước (Step 1..N) hiển thị ngay trong App Thiết bị',
  })
  getRequestStatus(
    @Headers('x-integration-key') integrationKey: string | undefined,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    this.integrationService.verifyIntegrationKey(integrationKey);
    return this.integrationService.getRequestApprovalStatus(requestId);
  }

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
    summary: 'Contract 2: CMMS tạo phiếu Tạm ứng hoặc Đề nghị Thanh toán gắn vào PR gốc + tự gán người duyệt',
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

  @Get('on-duty-staff')
  @ApiOperation({
    summary:
      'CMMS lấy danh sách nhân sự đang trực ca tại ngày & giờ cụ thể (phục vụ nhắc lịch bật/tắt hệ thống phụ trợ)',
  })
  @ApiQuery({ name: 'date', required: false, example: '2026-12-23' })
  @ApiQuery({ name: 'time', required: false, example: '06:00' })
  @ApiQuery({ name: 'department', required: false, example: 'Cơ Điện' })
  getOnDutyStaff(
    @Headers('x-integration-key') integrationKey?: string,
    @Query('date') date?: string,
    @Query('time') time?: string,
    @Query('department') department?: string,
  ) {
    this.integrationService.verifyIntegrationKey(integrationKey);
    return this.integrationService.getOnDutyStaff({ date, time, department });
  }
}
