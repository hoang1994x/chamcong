import { Controller, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Request, Response } from 'express';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiBody,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RbacGuard } from '../rbac/rbac.guard';
import { RequirePermissions } from '../rbac/rbac.decorators';
import { ReportsService } from './reports.service';

@ApiTags('Reports & Excel Export')
@ApiBearerAuth('JWT-auth')
@Controller(['exportreport', 'reports'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post(['', '/'])
  @RequirePermissions('report:export')
  @ApiOperation({
    summary:
      'Kết xuất báo cáo thống kê phiếu đề nghị ra file Excel (.xlsx) theo bộ lọc',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        requestType_id: {
          type: 'number',
          example: 14,
          description: 'ID loại đề nghị cần xuất báo cáo',
        },
        startDate: {
          type: 'string',
          example: '2026-01-01',
          description: 'Từ ngày (YYYY-MM-DD)',
        },
        endDate: {
          type: 'string',
          example: '2026-12-31',
          description: 'Đến ngày (YYYY-MM-DD)',
        },
        status: {
          type: 'string',
          example: 'Approved',
          description: 'Trạng thái phiếu lọc',
        },
      },
    },
  })
  async exportReport(@Req() req: Request, @Res() res: Response) {
    return this.reportsService.exportReport(req, res);
  }
}
