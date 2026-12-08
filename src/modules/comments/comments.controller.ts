import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiConsumes,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CommentsService } from './comments.service';
import { commentUploadMulterOptions } from '../../utils/multer.options';

@ApiTags('Comments')
@ApiBearerAuth('JWT-auth')
@Controller(['comment', 'comments'])
@UseGuards(JwtAuthGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get('getbyrequestid/:requestid')
  @ApiOperation({
    summary: 'Lấy danh sách toàn bộ bình luận và tệp đính kèm của một phiếu đề nghị',
  })
  @ApiParam({
    name: 'requestid',
    example: '105',
    description: 'ID phiếu đề nghị',
  })
  async getByRequestId(@Param('requestid') requestId: string) {
    return this.commentsService.getAllByRequestId(requestId);
  }

  @Post('create')
  @ApiOperation({
    summary: 'Gửi bình luận mới (kèm tệp đính kèm nếu có) vào phiếu đề nghị',
  })
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['request_id', 'user_id', 'content'],
      properties: {
        request_id: { type: 'number', example: 105 },
        user_id: { type: 'number', example: 1 },
        content: {
          type: 'string',
          example: 'Đã bổ sung hóa đơn đỏ đính kèm',
        },
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  @UseInterceptors(AnyFilesInterceptor(commentUploadMulterOptions))
  async createOne(
    @Body() body: any,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.commentsService.createOne(body, files);
  }
}
