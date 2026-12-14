import {
  Controller,
  Get,
  Put,
  Post,
  Param,
  Body,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { WorkflowsService } from './workflows.service';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RbacGuard } from '../rbac/rbac.guard';
import { RequirePermissions } from '../rbac/rbac.decorators';

@ApiTags('Approval Workflows')
@ApiBearerAuth('JWT-auth')
@Controller(['workflows', 'approval-workflows'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class WorkflowsController {
  constructor(private readonly workflowsService: WorkflowsService) {}

  @Get(['', '/'])
  @RequirePermissions('system:manage', 'request_type:manage')
  @ApiOperation({
    summary:
      'Lấy toàn bộ danh sách Quy trình phê duyệt động của 28+ Loại đề nghị',
    description:
      'Trả về cấu hình các bước duyệt (`steps`) và danh sách người theo dõi mặc định (`followers`) của từng loại đề nghị.',
  })
  async getAllWorkflows() {
    return this.workflowsService.getAllWorkflows();
  }

  @Get('org-metadata')
  @RequirePermissions('system:manage', 'request_type:manage')
  @ApiOperation({
    summary: 'Lấy danh mục Cấp bậc & Vị trí định biên từ sơ đồ tổ chức HRMS VIP',
  })
  async getOrgMetadata() {
    return this.workflowsService.getOrgMetadata();
  }

  @Post('simulate')
  @RequirePermissions('system:manage', 'request_type:manage')
  @ApiOperation({
    summary: 'Mô phỏng luồng phê duyệt động trực tiếp từ Sơ đồ tổ chức & Kiêm nhiệm',
  })
  async simulateWorkflow(@Body() body: any) {
    return this.workflowsService.simulateWorkflowSteps(body);
  }

  @Get(':requestTypeId')
  @RequirePermissions('system:manage', 'request_type:manage')
  @ApiOperation({
    summary: 'Xem chi tiết cấu hình Quy trình phê duyệt của một Loại đề nghị theo ID',
  })
  @ApiParam({
    name: 'requestTypeId',
    type: Number,
    example: 14,
    description: 'ID loại đề nghị',
  })
  async getWorkflowByRequestTypeId(
    @Param('requestTypeId', ParseIntPipe) requestTypeId: number,
  ) {
    return this.workflowsService.getWorkflowByRequestTypeId(requestTypeId);
  }

  @Put(':requestTypeId')
  @RequirePermissions('system:manage', 'request_type:manage')
  @ApiOperation({
    summary:
      'Cập nhật các bước phê duyệt (`steps`) và người theo dõi mặc định (`followers`) cho một Loại đề nghị',
  })
  @ApiParam({
    name: 'requestTypeId',
    type: Number,
    example: 14,
    description: 'ID loại đề nghị',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        steps: {
          type: 'array',
          description: 'Danh sách các bước phê duyệt theo thứ tự',
          items: {
            type: 'object',
            properties: {
              stepOrder: { type: 'number', example: 1 },
              stepName: { type: 'string', example: 'Trưởng bộ phận phê duyệt' },
              approverType: {
                type: 'string',
                enum: [
                  'DEPARTMENT_LEADER',
                  'SPECIFIC_USER',
                  'CUSTOM_DEPARTMENT_HEAD',
                ],
                example: 'DEPARTMENT_LEADER',
              },
              approverUserId: {
                type: 'number',
                nullable: true,
                example: null,
              },
              customDepartmentName: {
                type: 'string',
                nullable: true,
                example: 'TCKT',
              },
              isRequired: { type: 'boolean', example: true },
            },
          },
        },
        followers: {
          type: 'array',
          description: 'Danh sách người theo dõi mặc định khi tạo phiếu',
          items: {
            type: 'object',
            properties: {
              followerType: {
                type: 'string',
                enum: ['SPECIFIC_USER', 'DEPARTMENT_LEADER', 'CREATOR'],
                example: 'SPECIFIC_USER',
              },
              userId: { type: 'number', nullable: true, example: 15 },
            },
          },
        },
      },
    },
  })
  async updateWorkflow(
    @Param('requestTypeId', ParseIntPipe) requestTypeId: number,
    @Body() body: any,
  ) {
    return this.workflowsService.updateWorkflow(requestTypeId, body);
  }

  @Post(':requestTypeId/reset')
  @RequirePermissions('system:manage', 'request_type:manage')
  @ApiOperation({
    summary:
      'Khôi phục Quy trình phê duyệt của một Loại đề nghị về thiết lập mặc định ban đầu',
  })
  @ApiParam({
    name: 'requestTypeId',
    type: Number,
    example: 14,
    description: 'ID loại đề nghị',
  })
  async resetToDefault(
    @Param('requestTypeId', ParseIntPipe) requestTypeId: number,
  ) {
    return this.workflowsService.resetToDefault(requestTypeId);
  }
}
