import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { DepartmentsService } from './departments.service';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiBody,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RbacGuard } from '../rbac/rbac.guard';
import { RequirePermissions } from '../rbac/rbac.decorators';

@ApiTags('Departments')
@ApiBearerAuth('JWT-auth')
@Controller(['department', 'departments'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Get(['getall', '', '/'])
  @ApiOperation({
    summary: 'Lấy danh sách tất cả phòng ban kèm thông tin Trưởng phòng',
  })
  async getAll() {
    return this.departmentsService.getAll();
  }

  @Get(['getallinclude', 'getallinclude/'])
  @ApiOperation({
    summary:
      'Lấy danh sách phòng ban kèm theo danh sách các Loại đề nghị (requestTypes) thuộc từng phòng ban',
    description:
      'Dữ liệu dùng để dựng thanh Sidebar (ẩn các phòng ban chưa có nghiệp vụ đề nghị) và Tab Phòng Ban & Phân Bổ Nghiệp Vụ trong Cài đặt.',
  })
  async getAllInclude() {
    return this.departmentsService.getAllIncludeRequestType();
  }

  @Get(['getbyid/:id', ':id'])
  @ApiOperation({ summary: 'Xem thông tin chi tiết phòng ban theo mã/tên phòng ban' })
  @ApiParam({ name: 'id', example: 'HC', description: 'Mã hoặc tên phòng ban' })
  async getById(@Param('id') id: string) {
    return this.departmentsService.getById(id);
  }

  @Post(['create', '', '/'])
  @RequirePermissions('department:manage')
  @ApiOperation({
    summary: 'Tạo mới một phòng ban và gán Trưởng bộ phận',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name'],
      properties: {
        name: {
          type: 'string',
          example: 'Kinh doanh Quốc tế',
          description: 'Tên / Mã định danh phòng ban',
        },
        leaderId: {
          type: 'number',
          example: 5,
          nullable: true,
          description: 'ID nhân sự làm Trưởng phòng ban',
        },
      },
    },
  })
  async createOne(@Body() body: any) {
    return this.departmentsService.createOne(body);
  }

  @Put('transfer-request-types')
  @RequirePermissions('request_type:manage')
  @ApiOperation({
    summary:
      'Chuyển giao 1 hoặc nhiều Loại đề nghị sang một Phòng ban khác (Transaction)',
    description:
      'Tự động cập nhật `requesttypes.despartmentName`, đồng bộ `approval_workflows.department_name` và cập nhật người duyệt mặc định ở các bước `DEPARTMENT_LEADER` theo Trưởng phòng mới.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['targetDepartment', 'requestTypeIds'],
      properties: {
        targetDepartment: {
          type: 'string',
          example: 'HC',
          description: 'Tên phòng ban đích tiếp nhận các nghiệp vụ đề nghị',
        },
        requestTypeIds: {
          type: 'array',
          items: { type: 'number' },
          example: [1, 4, 12],
          description: 'Danh sách ID các loại đề nghị cần chuyển sang phòng ban đích',
        },
      },
    },
  })
  async transferRequestTypes(@Body() body: any) {
    return this.departmentsService.transferRequestTypes(body);
  }

  @Put(['update', 'update/:id', ':id'])
  @RequirePermissions('department:manage')
  @ApiOperation({
    summary:
      'Cập nhật thông tin Phòng ban (Đổi tên phòng ban và/hoặc thay đổi Trưởng bộ phận)',
    description:
      'Khi đổi tên phòng ban hoặc đổi Trưởng phòng, hệ thống tự động đồng bộ tên phòng ban cho nhân sự, loại đề nghị và cập nhật người duyệt `DEPARTMENT_LEADER` trong các quy trình duyệt.',
  })
  @ApiParam({
    name: 'id',
    required: false,
    example: 'HC',
    description: 'Tên/mã phòng ban hiện tại cần cập nhật',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        oldName: { type: 'string', example: 'HC' },
        newName: { type: 'string', example: 'Hành chính - Nhân sự' },
        leaderId: { type: 'number', example: 8, nullable: true },
      },
    },
  })
  async updateOne(@Param('id') paramId: string, @Body() body: any) {
    const name = paramId || body.name || body.oldName;
    return this.departmentsService.updateOne(name, body);
  }

  @Delete(['delete', 'delete/:id', ':id'])
  @RequirePermissions('department:manage')
  @ApiOperation({
    summary:
      'Xóa phòng ban (Hỗ trợ chọn phòng ban tiếp nhận thay thế `fallbackDepartment` nếu phòng ban đang có nghiệp vụ đề nghị)',
  })
  @ApiParam({
    name: 'id',
    required: false,
    example: 'Kinh doanh Quốc tế',
    description: 'Tên phòng ban cần xóa',
  })
  @ApiBody({
    required: false,
    schema: {
      type: 'object',
      properties: {
        fallbackDepartment: {
          type: 'string',
          example: 'HC',
          description:
            'Tên phòng ban tiếp nhận toàn bộ loại đề nghị và nhân sự từ phòng ban bị xóa',
        },
      },
    },
  })
  async deleteOne(@Param('id') paramId: string, @Body() body: any) {
    const name = paramId || body.name || body.id;
    return this.departmentsService.deleteOne(name, body?.fallbackDepartment);
  }
}
