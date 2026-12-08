import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RbacGuard } from '../rbac/rbac.guard';
import { RequirePermissions } from '../rbac/rbac.decorators';
import { FilesService } from './files.service';

@ApiTags('Files & Word Export')
@ApiBearerAuth('JWT-auth')
@Controller(['file', 'files'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Get(['get', 'get/'])
  @RequirePermissions('file:download')
  @ApiOperation({
    summary: 'Tải tệp đính kèm về máy (Attachment Download)',
  })
  @ApiQuery({
    name: 'filepath',
    required: true,
    example: 'uploads/requests/hoa_don.pdf',
    description: 'Đường dẫn tương đối của tệp đính kèm trên server',
  })
  async getFile(@Query('filepath') filepath: string, @Res() res: Response) {
    return this.filesService.sendFile(filepath, res, false);
  }

  @Get(['getinline', 'getinline/'])
  @RequirePermissions('file:view')
  @ApiOperation({
    summary: 'Xem trực tiếp tệp đính kèm trên trình duyệt (Inline PDF / Image Preview)',
  })
  @ApiQuery({
    name: 'filepath',
    required: true,
    example: 'uploads/requests/hoa_don.pdf',
    description: 'Đường dẫn tương đối của tệp đính kèm trên server',
  })
  async getFileInline(
    @Query('filepath') filepath: string,
    @Res() res: Response,
  ) {
    return this.filesService.sendFile(filepath, res, true);
  }

  @Post(['exportdoc', 'exportdoc/'])
  @RequirePermissions('file:export_doc')
  @ApiOperation({
    summary: 'Kết xuất dữ liệu phiếu đề nghị ra biểu mẫu Word chuẩn (.docx)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      description: 'Dữ liệu chi tiết phiếu đề nghị cần kết xuất ra file Word',
      properties: {
        id: { type: 'number', example: 105 },
        requestType_id: { type: 'number', example: 14 },
        requestName: { type: 'string', example: 'Đề nghị thanh toán' },
      },
    },
  })
  async exportDoc(@Body() body: any, @Res() res: Response) {
    return this.filesService.exportDocx(body, res);
  }
}
