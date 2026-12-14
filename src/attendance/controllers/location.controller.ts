import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import { LocationDto } from '../dto/location.dto';
import { LocationService } from '../services/location.service';

@ApiTags('Locations')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('locations')
export class LocationController {
  constructor(private readonly locationService: LocationService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách địa điểm văn phòng / nhà máy',
    description: 'Lấy danh sách các địa điểm được phép chấm công bằng GPS kèm tọa độ và bán kính',
  })
  @ApiResponse({ status: 200, description: 'Danh sách địa điểm' })
  async listLocations() {
    return this.locationService.listLocations();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Thêm địa điểm chấm công mới',
  })
  @ApiResponse({ status: 201, description: 'Tạo địa điểm thành công' })
  async createLocation(@Body() dto: LocationDto) {
    return this.locationService.createLocation(dto);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Cập nhật địa điểm chấm công',
  })
  @ApiParam({ name: 'id', description: 'ID địa điểm' })
  async updateLocation(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LocationDto,
  ) {
    return this.locationService.updateLocation(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Xóa địa điểm chấm công',
  })
  @ApiParam({ name: 'id', description: 'ID địa điểm' })
  async deleteLocation(@Param('id', ParseIntPipe) id: number) {
    return this.locationService.deleteLocation(id);
  }
}

