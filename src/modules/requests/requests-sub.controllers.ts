import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RbacGuard } from '../rbac/rbac.guard';
import { RequirePermissions } from '../rbac/rbac.decorators';
import { ApproversService } from './approvers.service';
import { RequestsService } from './requests.service';
import {
  UpdateApprovalStatusDto,
  ForwardApprovalDto,
} from './dto/update-approval.dto';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';

@ApiTags('Request Types')
@ApiBearerAuth('JWT-auth')
@Controller(['requesttype', 'requesttypes'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class RequestTypeController {
  constructor(private readonly requestsService: RequestsService) {}

  @Get(['getall', ''])
  @ApiOperation({
    summary:
      'Lấy danh sách toàn bộ Loại đề nghị kèm phòng ban phụ trách và cấu hình biểu mẫu động (`form_schema`)',
  })
  async getAll() {
    return this.requestsService.getAllRequestTypes();
  }

  @Get(['getbyid/:id', ':id'])
  @ApiOperation({
    summary: 'Xem thông tin chi tiết và `form_schema` của một Loại đề nghị theo ID',
  })
  @ApiParam({ name: 'id', example: '14', description: 'ID loại đề nghị' })
  async getById(@Param('id') id: string) {
    return this.requestsService.getRequestTypeById(id);
  }

  @Post(['create', ''])
  @RequirePermissions('request_type:manage')
  @ApiOperation({
    summary:
      'Tạo mới một Loại đề nghị trực tiếp vào một Phòng ban kèm cấu hình trường dữ liệu (`form_schema`)',
    description:
      'Tự động khởi tạo quy trình phê duyệt (`approval_workflows`) mặc định cho loại đề nghị mới với Trưởng phòng của phòng ban được chọn.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['requestTypeName', 'despartmentName'],
      properties: {
        requestTypeName: {
          type: 'string',
          example: 'Đề nghị cấp thiết bị CNTT',
        },
        despartmentName: {
          type: 'string',
          example: 'HC',
          description: 'Tên/Mã phòng ban tiếp nhận và quản lý loại đề nghị',
        },
        description: {
          type: 'string',
          example: 'Biểu mẫu đề xuất trang bị máy tính, linh kiện và thiết bị làm việc',
        },
        isActive: { type: 'boolean', example: true },
        form_schema: {
          type: 'array',
          description:
            'Danh sách cấu hình các trường nhập liệu và danh sách lựa chọn động (`options`) của biểu mẫu',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', example: 'payment_type' },
              label: { type: 'string', example: 'Loại thanh toán' },
              type: {
                type: 'string',
                example: 'select',
                enum: ['text', 'textarea', 'number', 'date', 'datetime', 'select', 'file'],
              },
              required: { type: 'boolean', example: true },
              options: {
                type: 'array',
                items: { type: 'string' },
                example: ['Có hóa đơn', 'Không hóa đơn', 'Xăng dầu'],
              },
            },
          },
        },
      },
    },
  })
  async create(@Body() body: any) {
    return this.requestsService.createRequestType(body);
  }

  @Put(['updateschema/:id', ':id/schema'])
  @RequirePermissions('request_type:manage')
  @ApiOperation({
    summary:
      'Cập nhật cấu hình Biểu mẫu động (`form_schema` & Dropdown Options / Lý do / Ngân hàng) cho một Loại đề nghị',
    description:
      'Cho phép thêm/sửa/xóa trường dữ liệu hoặc chỉnh sửa danh sách các lựa chọn (`options`) của mọi trường chọn (`reason`, `payment_type`, `currency`, `bank_name`, `leave_type`, `repair_type`, v.v.) trong 28+ biểu mẫu.',
  })
  @ApiParam({ name: 'id', example: '14', description: 'ID loại đề nghị' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        form_schema: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', example: 'bank_name' },
              label: { type: 'string', example: 'Ngân hàng' },
              type: { type: 'string', example: 'select' },
              required: { type: 'boolean', example: false },
              options: {
                type: 'array',
                items: { type: 'string' },
                example: ['Vietcombank (VCB)', 'BIDV', 'VietinBank', 'Techcombank', 'Ngân hàng số Timo'],
              },
            },
          },
        },
      },
    },
  })
  async updateSchema(@Param('id') id: string, @Body() body: any) {
    return this.requestsService.updateRequestTypeSchema(id, body);
  }

  @Put([':id', 'update/:id'])
  @RequirePermissions('request_type:manage')
  @ApiOperation({
    summary:
      'Cập nhật thông tin Loại đề nghị (Tên, Phòng ban phụ trách, Trạng thái hoạt động và `form_schema`)',
    description:
      'Khi thay đổi `despartmentName`, hệ thống tự động đồng bộ phòng ban mới sang `approval_workflows` của loại đề nghị đó.',
  })
  @ApiParam({ name: 'id', example: '14', description: 'ID loại đề nghị' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        requestTypeName: { type: 'string', example: 'Đề nghị thanh toán' },
        despartmentName: { type: 'string', example: 'TCKT' },
        description: { type: 'string' },
        isActive: { type: 'boolean', example: true },
        form_schema: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  async update(@Param('id') id: string, @Body() body: any) {
    return this.requestsService.updateRequestType(id, body);
  }

  @Delete([':id', 'delete/:id'])
  @RequirePermissions('request_type:manage')
  @ApiOperation({
    summary: 'Xóa một Loại đề nghị theo ID (Chỉ xóa được khi chưa có phiếu đề nghị phát sinh)',
  })
  @ApiParam({ name: 'id', example: '29', description: 'ID loại đề nghị cần xóa' })
  async delete(@Param('id') id: string) {
    return this.requestsService.deleteRequestType(id);
  }
}

@ApiTags('Approvers & Status')
@ApiBearerAuth('JWT-auth')
@Controller(['requestapprover', 'requestapprovers'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class RequestApproverController {
  constructor(private readonly approversService: ApproversService) {}

  @Get('getbytype/:requesttype/:userid')
  @ApiOperation({
    summary:
      'Lấy danh sách các bước người phê duyệt mặc định cho một Loại đề nghị theo nhân sự tạo phiếu',
    description:
      'Tự động nội suy người duyệt thực tế từ cấu hình `approval_workflows` (VD: tự động tìm Trưởng bộ phận của người tạo phiếu cho bước `DEPARTMENT_LEADER`).',
  })
  @ApiParam({
    name: 'requesttype',
    type: Number,
    example: 14,
    description: 'ID loại đề nghị',
  })
  @ApiParam({
    name: 'userid',
    type: String,
    example: '10',
    description: 'ID nhân sự tạo phiếu đề nghị',
  })
  async getByType(
    @Param('requesttype', ParseIntPipe) requestType: number,
    @Param('userid') userId: string,
  ) {
    return this.approversService.getRequestApprovers(requestType, userId);
  }
}

@ApiTags('Approvers & Status')
@ApiBearerAuth('JWT-auth')
@Controller(['requestfollower', 'requestfollowers'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class RequestFollowerController {
  constructor(private readonly approversService: ApproversService) {}

  @Get('getbytype/:requesttype/:userid')
  @ApiOperation({
    summary:
      'Lấy danh sách người theo dõi (Followers) mặc định cho một Loại đề nghị theo nhân sự tạo phiếu',
  })
  @ApiParam({
    name: 'requesttype',
    type: Number,
    example: 14,
    description: 'ID loại đề nghị',
  })
  @ApiParam({
    name: 'userid',
    type: String,
    example: '10',
    description: 'ID nhân sự tạo phiếu đề nghị',
  })
  async getByType(
    @Param('requesttype', ParseIntPipe) requestType: number,
    @Param('userid') userId: string,
  ) {
    return this.approversService.getRequestFollowers(requestType, userId);
  }
}

@ApiTags('Approvers & Status')
@ApiBearerAuth('JWT-auth')
@Controller(['approver', 'approvers'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class ApproverController {
  constructor(private readonly approversService: ApproversService) {}

  @Put('updatestatus')
  @ApiOperation({
    summary: 'Phê duyệt (Approved) hoặc Từ chối (Rejected) một bước duyệt của phiếu đề nghị',
    description:
      'Kiểm tra tuần tự các bước duyệt, cập nhật trạng thái phiếu và đẩy thông báo thời gian thực qua WebSocket tới người tạo và người duyệt bước kế tiếp.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['id', 'request_id', 'status'],
      properties: {
        id: {
          type: 'number',
          example: 250,
          description: 'ID bản ghi bước phê duyệt (approvers.id)',
        },
        request_id: {
          type: 'number',
          example: 105,
          description: 'ID phiếu đề nghị',
        },
        status: {
          type: 'string',
          enum: ['Approved', 'Rejected'],
          example: 'Approved',
        },
        comment: {
          type: 'string',
          example: 'Đồng ý phê duyệt chi phí',
          description: 'Ghi chú / Lý do phê duyệt hoặc từ chối',
        },
      },
    },
  })
  async updateStatus(@Body() body: UpdateApprovalStatusDto, @Req() req: any) {
    return this.approversService.updateStatus(body, req.user);
  }

  @Put('forward')
  @ApiOperation({
    summary: 'Chuyển tiếp (Forward) quyền phê duyệt bước hiện tại cho một nhân sự khác',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['id', 'request_id', 'newApproverId'],
      properties: {
        id: {
          type: 'number',
          example: 250,
          description: 'ID bản ghi bước phê duyệt hiện tại',
        },
        request_id: {
          type: 'number',
          example: 105,
          description: 'ID phiếu đề nghị',
        },
        newApproverId: {
          type: 'number',
          example: 12,
          description: 'ID nhân sự nhận chuyển tiếp phê duyệt',
        },
        comment: {
          type: 'string',
          example: 'Chuyển anh/chị phụ trách kiểm tra giúp',
        },
      },
    },
  })
  async forward(@Body() body: ForwardApprovalDto, @Req() req: any) {
    return this.approversService.forward(body, req.user);
  }
}

@ApiTags('Approvers & Status')
@ApiBearerAuth('JWT-auth')
@Controller('updatestatus')
@UseGuards(JwtAuthGuard, RbacGuard)
export class UpdateStatusController {
  constructor(private readonly approversService: ApproversService) {}

  @Put('cancel')
  @ApiOperation({
    summary: 'Người tạo hủy bỏ (Cancel) phiếu đề nghị khi phiếu chưa hoàn tất',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'number', example: 105, description: 'ID phiếu đề nghị cần hủy' },
        reason: { type: 'string', example: 'Thay đổi kế hoạch công tác' },
      },
    },
  })
  async cancel(@Body() body: any, @Req() req: any) {
    return this.approversService.cancelRequest(body, req.user);
  }

  @Put('block')
  @ApiOperation({
    summary: 'Khóa / Tạm dừng (Block) phiếu đề nghị',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'number', example: 105, description: 'ID phiếu đề nghị cần khóa' },
        reason: { type: 'string', example: 'Chờ bổ sung chứng từ gốc' },
      },
    },
  })
  async block(@Body() body: any, @Req() req: any) {
    return this.approversService.blockRequest(body, req.user);
  }
}
