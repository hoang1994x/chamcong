import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  UseGuards,
  Body,
  Query,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiParam,
  ApiBody,
  ApiConsumes,
} from '@nestjs/swagger';
import { JwtAuthGuard, CurrentUser } from '../auth/jwt-auth.guard';
import { RbacGuard } from '../rbac/rbac.guard';
import { RequirePermissions } from '../rbac/rbac.decorators';
import { RequestsService } from './requests.service';
import { requestUploadMulterOptions } from '../../utils/multer.options';

@ApiTags('Requests')
@ApiBearerAuth('JWT-auth')
@Controller(['request', 'requests'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Get(['getall', 'getall/', ''])
  @ApiOperation({
    summary: 'Lấy danh sách phiếu đề nghị (có phân quyền RBAC và bộ lọc đa chiều)',
    description:
      'Tự động lọc theo quyền hạn người dùng (người tạo, người duyệt, người theo dõi, trưởng bộ phận tiếp nhận hoặc Admin/RBAC `request:view_all`). Hỗ trợ lọc theo loại đề nghị, phòng ban, trạng thái và từ khóa tìm kiếm.',
  })
  @ApiQuery({
    name: 'requestType',
    required: false,
    description: 'Lọc theo ID loại đề nghị (VD: 1 = Đề nghị xin nghỉ, 14 = Đề nghị thanh toán)',
  })
  @ApiQuery({
    name: 'department',
    required: false,
    description: 'Lọc theo mã/tên phòng ban (VD: HC, TCKT)',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    description:
      'Lọc theo trạng thái phiếu (Pending, Approved, Rejected, Completed, Canceled, Blocked)',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Từ khóa tìm kiếm theo tên đề xuất, mã phiếu hoặc người tạo',
  })
  async getAll(@Query() query: any, @CurrentUser() user: any) {
    return this.requestsService.getAllRequests(query, user);
  }

  @Get(['getbyid/:id', ':id'])
  @ApiOperation({
    summary: 'Xem chi tiết phiếu đề nghị theo ID',
    description:
      'Trả về thông tin phiếu gốc, dữ liệu chi tiết theo từng loại biểu mẫu (28+ loại đề nghị, bao gồm cả nhãn tùy chỉnh `payment_type_label` / `driver_option_label` từ `form_data`), danh sách các bước phê duyệt, người theo dõi và tệp đính kèm.',
  })
  @ApiParam({ name: 'id', example: '105', description: 'ID phiếu đề nghị' })
  async getById(@Param('id') id: string, @CurrentUser() user: any) {
    return this.requestsService.getRequestById(id, user);
  }

  @Post(['create', 'create/', ''])
  @ApiOperation({
    summary: 'Tạo mới phiếu đề nghị kèm tệp đính kèm (Hỗ trợ cả 28+ biểu mẫu chuẩn và biểu mẫu cấu hình động)',
    description:
      'Nhận `multipart/form-data` gồm thông tin chung của phiếu, danh sách `approvers`, `followers`, dữ liệu đặc thù của từng loại biểu mẫu (hoặc `dynamicFormData`) và các tệp đính kèm `files`. Tự động ánh xạ các tùy chọn tùy chỉnh mới (VD: Loại thanh toán `"Xăng dầu"`) tương thích với cột `ENUM` trong MySQL và lưu nhãn gốc vào `form_data`.',
  })
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['requestType_id', 'requestName'],
      properties: {
        requestType_id: {
          type: 'number',
          example: 14,
          description: 'ID loại đề nghị',
        },
        requestName: {
          type: 'string',
          example: 'Nguyễn Văn A đề nghị thanh toán chi phí công tác',
        },
        user_id: { type: 'number', example: 1 },
        approvers: {
          type: 'string',
          description: 'Chuỗi JSON hoặc mảng danh sách người phê duyệt theo từng bước',
        },
        followers: {
          type: 'string',
          description: 'Chuỗi JSON hoặc mảng danh sách người theo dõi',
        },
        dynamicFormData: {
          type: 'string',
          description: 'Chuỗi JSON chứa dữ liệu các trường biểu mẫu động',
        },
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: 'Danh sách tệp đính kèm',
        },
      },
    },
  })
  @RequirePermissions('request:create')
  @UseInterceptors(AnyFilesInterceptor(requestUploadMulterOptions))
  async createOne(
    @Body() body: any,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.requestsService.createRequest(body, files);
  }

  @Put(['markreceived', 'markreceived/'])
  @ApiOperation({
    summary: 'Bộ phận nghiệp vụ đánh dấu Đã tiếp nhận xử lý phiếu đề nghị',
    description:
      'Dành cho nhân sự thuộc phòng ban phụ trách loại đề nghị (`requestType.despartmentName`) hoặc người có quyền thực thi sau khi phiếu đã được phê duyệt.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'number', example: 105, description: 'ID phiếu đề nghị' },
      },
    },
  })
  async markReceived(@Body() body: any, @CurrentUser() user: any) {
    return this.requestsService.markReceived(body, user);
  }

  @Put(['markcompleted', 'markcompleted/'])
  @ApiOperation({
    summary: 'Đánh dấu Hoàn tất thực hiện phiếu đề nghị',
    description:
      'Cập nhật trạng thái phiếu sang `Completed` sau khi bộ phận phụ trách đã giải quyết xong yêu cầu.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'number', example: 105, description: 'ID phiếu đề nghị' },
      },
    },
  })
  async markCompleted(@Body() body: any, @CurrentUser() user: any) {
    return this.requestsService.markCompleted(body, user);
  }

  @Delete(['delete/:id', ':id'])
  @ApiOperation({
    summary: 'Xóa phiếu đề nghị theo ID (Yêu cầu quyền request:delete)',
  })
  @ApiParam({ name: 'id', example: '105', description: 'ID phiếu đề nghị cần xóa' })
  @RequirePermissions('request:delete')
  async deleteOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.requestsService.deleteRequest(id, user);
  }
}
