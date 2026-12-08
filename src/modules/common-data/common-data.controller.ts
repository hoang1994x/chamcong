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
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';
import { CommonDataService } from './common-data.service';

@ApiTags('Common Data & Catalogs')
@ApiBearerAuth('JWT-auth')
@Controller(['items', 'item'])
export class ItemsController {
  constructor(private readonly commonDataService: CommonDataService) {}

  @Get(['getall', '', '/'])
  @ApiOperation({
    summary:
      'Lấy toàn bộ Danh mục Văn phòng phẩm (Quản trị tại trang Cài đặt & chọn trong Đề nghị VPP)',
  })
  async getAll() {
    return this.commonDataService.getAllItems();
  }

  @UseGuards(JwtAuthGuard)
  @Post(['create', '', '/'])
  @ApiOperation({
    summary: 'Thêm mới một mặt hàng Văn phòng phẩm vào danh mục hệ thống',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['product_code', 'product_name', 'unit'],
      properties: {
        product_code: {
          type: 'string',
          example: 'VPP00125',
          description: 'Mã văn phòng phẩm (tự động sinh hoặc nhập tay)',
        },
        product_name: {
          type: 'string',
          example: 'Giấy in A4 Double A 80gsm',
          description: 'Tên mặt hàng văn phòng phẩm',
        },
        unit: {
          type: 'string',
          example: 'Ram',
          description: 'Đơn vị tính (Cái, Hộp, Ram, Quyển, Chiếc...)',
        },
        price: {
          type: 'number',
          example: 75000,
          description: 'Đơn giá tham khảo (VNĐ)',
        },
      },
    },
  })
  async create(@Body() body: any) {
    return this.commonDataService.createItem(body);
  }

  @UseGuards(JwtAuthGuard)
  @Put('update/:product_code')
  @ApiOperation({
    summary: 'Cập nhật thông tin mặt hàng Văn phòng phẩm theo mã `product_code`',
  })
  @ApiParam({
    name: 'product_code',
    example: 'VPP00125',
    description: 'Mã văn phòng phẩm cần cập nhật',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        product_name: { type: 'string', example: 'Giấy in A4 Double A 80gsm' },
        unit: { type: 'string', example: 'Ram' },
        price: { type: 'number', example: 78000 },
      },
    },
  })
  async update(@Param('product_code') code: string, @Body() body: any) {
    return this.commonDataService.updateItem(code, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('delete/:product_code')
  @ApiOperation({
    summary: 'Xóa mặt hàng Văn phòng phẩm khỏi danh mục theo mã `product_code`',
  })
  @ApiParam({
    name: 'product_code',
    example: 'VPP00125',
    description: 'Mã văn phòng phẩm cần xóa',
  })
  async delete(@Param('product_code') code: string) {
    return this.commonDataService.deleteItem(code);
  }
}

@ApiTags('Common Data & Catalogs')
@ApiBearerAuth('JWT-auth')
@Controller('supplystationery')
export class SupplyStationeryController {
  constructor(private readonly commonDataService: CommonDataService) {}

  @UseGuards(JwtAuthGuard)
  @Put(['', '/'])
  @ApiOperation({
    summary:
      'Cập nhật danh sách mặt hàng và số lượng thực cấp trong phiếu Đề nghị Văn phòng phẩm',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        request_id: { type: 'number', example: 88 },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'number', example: 12 },
              product_code: { type: 'string', example: 'VPP00010' },
              quantity: { type: 'number', example: 5 },
              price: { type: 'number', example: 25000 },
            },
          },
        },
      },
    },
  })
  async update(@Body() body: any) {
    return this.commonDataService.updateSupplyStationery(body);
  }
}

@ApiTags('Common Data & Catalogs')
@ApiBearerAuth('JWT-auth')
@Controller('sapitems')
export class SapItemsController {
  constructor(private readonly commonDataService: CommonDataService) {}

  @Get(['', '/'])
  @ApiOperation({
    summary:
      'Lấy toàn bộ danh mục Vật tư / Hàng hóa SAP (Đã gỡ bỏ giới hạn lọc cứng mã TP)',
  })
  async getSapItems() {
    return this.commonDataService.getSapItems();
  }
}

@ApiTags('Common Data & Catalogs')
@ApiBearerAuth('JWT-auth')
@Controller('businesspartners')
export class BusinessPartnersController {
  constructor(private readonly commonDataService: CommonDataService) {}

  @Get(['', '/'])
  @ApiOperation({
    summary: 'Lấy danh mục Đối tác / Khách hàng / Nhà cung cấp (Business Partners)',
  })
  async getBusinessPartners() {
    return this.commonDataService.getBusinessPartners();
  }
}

@ApiTags('Common Data & Catalogs')
@ApiBearerAuth('JWT-auth')
@Controller('invoiceitems')
export class InvoiceItemsController {
  constructor(private readonly commonDataService: CommonDataService) {}

  @UseGuards(JwtAuthGuard)
  @Put(['', '/'])
  @ApiOperation({
    summary: 'Cập nhật chi tiết các dòng hàng hóa trong Đề nghị xuất hóa đơn',
  })
  async update(@Body() body: any) {
    return this.commonDataService.updateInvoiceItems(body);
  }
}

@ApiTags('Common Data & Catalogs')
@ApiBearerAuth('JWT-auth')
@Controller('leavehour')
export class LeaveHourController {
  constructor(private readonly commonDataService: CommonDataService) {}

  @UseGuards(JwtAuthGuard)
  @Get('getbyuserid/:userid')
  @ApiOperation({
    summary: 'Tra cứu tổng số giờ nghỉ phép của một nhân sự theo User ID',
  })
  @ApiParam({ name: 'userid', example: '10', description: 'ID nhân sự' })
  async getByUserId(@Param('userid') userId: string) {
    return this.commonDataService.getLeaveHourByUserId(userId);
  }
}

@ApiTags('Common Data & Catalogs')
@ApiBearerAuth('JWT-auth')
@Controller('overtime')
export class OvertimeController {
  constructor(private readonly commonDataService: CommonDataService) {}

  @UseGuards(JwtAuthGuard)
  @Get('getbyuserid/:userid')
  @ApiOperation({
    summary: 'Tra cứu tổng số giờ làm thêm (Overtime) của một nhân sự theo User ID',
  })
  @ApiParam({ name: 'userid', example: '10', description: 'ID nhân sự' })
  async getByUserId(@Param('userid') userId: string) {
    return this.commonDataService.getTotalOverTimeByUserId(userId);
  }
}
