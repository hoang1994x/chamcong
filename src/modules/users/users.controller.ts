import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  UseGuards,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UsersService } from './users.service';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiBody,
  ApiParam,
  ApiConsumes,
} from '@nestjs/swagger';
import { JwtAuthGuard, CurrentUser } from '../auth/jwt-auth.guard';
import { RbacGuard } from '../rbac/rbac.guard';
import { RequirePermissions } from '../rbac/rbac.decorators';

@ApiTags('Users')
@ApiBearerAuth('JWT-auth')
@Controller(['user', 'users'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(['getall', '', '/'])
  @ApiOperation({
    summary: 'Lấy danh sách toàn bộ nhân sự trong hệ thống',
    description:
      'Trả về danh sách nhân sự kèm phòng ban, chức danh, trạng thái và vai trò để hiển thị trong Cài đặt & các ô chọn người duyệt / người theo dõi.',
  })
  async getAll() {
    return this.usersService.getAll();
  }

  @Get(['me', 'getme'])
  @ApiOperation({
    summary: 'Lấy thông tin hồ sơ của chính người dùng đang đăng nhập',
  })
  async getMe(@CurrentUser() currentUser: any) {
    return this.usersService.getMe(currentUser);
  }

  @Get(['getbyid/:id', ':id'])
  @ApiOperation({ summary: 'Xem thông tin chi tiết một nhân sự theo ID' })
  @ApiParam({ name: 'id', description: 'ID người dùng', example: '1' })
  async getById(@Param('id') id: string) {
    return this.usersService.getById(id);
  }

  @Post(['create', '', '/'])
  @RequirePermissions('user:create')
  @ApiOperation({
    summary: 'Tạo mới tài khoản nhân sự (Yêu cầu quyền user:create)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['userName', 'email', 'department', 'position'],
      properties: {
        userName: { type: 'string', example: 'Nguyễn Văn A' },
        email: { type: 'string', example: 'nguyenvana@dkpharma.vn' },
        passWord: { type: 'string', example: '123456' },
        department: { type: 'string', example: 'HC' },
        position: { type: 'string', example: 'Chuyên viên' },
        phoneNumber: { type: 'string', example: '0901234567' },
        isAdmin: { type: 'number', example: 0 },
      },
    },
  })
  async createOne(@Body() body: any) {
    return this.usersService.createOne(body);
  }

  @Put(['update', 'update/:id', ':id'])
  @ApiOperation({
    summary: 'Cập nhật thông tin hồ sơ nhân sự (phòng ban, chức vụ, liên hệ...)',
  })
  @ApiParam({ name: 'id', required: false, description: 'ID người dùng' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        id: { type: 'number', example: 1 },
        userName: { type: 'string', example: 'Nguyễn Văn A' },
        email: { type: 'string', example: 'nguyenvana@dkpharma.vn' },
        department: { type: 'string', example: 'TCKT' },
        position: { type: 'string', example: 'Trưởng phòng' },
        phoneNumber: { type: 'string', example: '0901234567' },
        isActive: { type: 'number', example: 1 },
      },
    },
  })
  async updateOne(@Param('id') paramId: string, @Body() body: any) {
    const id = paramId || body.id;
    return this.usersService.updateOne(id, body);
  }

  @Put(['updatepassword', ':id/password'])
  @ApiOperation({ summary: 'Đổi mật khẩu tài khoản người dùng' })
  @ApiParam({ name: 'id', required: false, description: 'ID người dùng' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['oldPassword', 'newPassword'],
      properties: {
        id: { type: 'number', example: 1 },
        oldPassword: { type: 'string', example: '123456' },
        newPassword: { type: 'string', example: 'NewPass@2026' },
      },
    },
  })
  async updatePassword(@Param('id') paramId: string, @Body() body: any) {
    const id = paramId || body.id;
    const oldPassword = body.password || body.oldPassword;
    const newPassword = body.newPassword || body.newPassWord;
    return this.usersService.updatePassword(id, oldPassword, newPassword);
  }

  @Put(['updateavatar', ':id/avatar'])
  @ApiOperation({ summary: 'Tải lên và cập nhật ảnh đại diện (Avatar) của nhân sự' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string', example: '1' },
        avatar: {
          type: 'string',
          format: 'binary',
          description: 'Tệp hình ảnh đại diện (JPG/PNG/WebP)',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('avatar'))
  async updateAvatar(
    @Param('id') paramId: string,
    @Body('id') bodyId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const id = paramId || bodyId;
    const avatarPath = file ? (file as any).path || file.filename : '';
    return this.usersService.updateAvatar(id, avatarPath);
  }
}
