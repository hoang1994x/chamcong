import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ClaimMilestoneDto,
  CustomizePetDto,
  HatchEggDto,
  OpenChestDto,
  PetActionDto,
  SyncMonthDto,
} from './gamification.dto';
import { GamificationService } from './gamification.service';

@ApiTags('Gamification - DKPharma Pet')
@Controller('gamification')
export class GamificationController {
  constructor(private readonly gamificationService: GamificationService) {}

  @Get('me')
  @ApiOperation({ summary: 'Lấy toàn bộ trạng thái Vườn Thú, Sổ Tay 15 loài & Mùa Chuyên Cần Tháng của nhân viên' })
  getMyGarden(
    @Query('machineUserId') machineUserId: string,
    @Query('month') month?: string,
    @Query('forceSync') forceSync?: string,
  ) {
    return this.gamificationService.getMyGarden(
      Number(machineUserId),
      month || undefined,
      forceSync === '1' || forceSync === 'true',
    );
  }

  @Get('leaderboard')
  @ApiOperation({ summary: 'Bảng xếp hạng Phòng Ban / Xưởng (Cây Cổ Thụ) & Top Cá Nhân theo tháng' })
  getLeaderboard(
    @Query('month') month?: string,
    @Query('department') department?: string,
  ) {
    return this.gamificationService.getLeaderboard(month || undefined, department || undefined);
  }

  @Post('sync')
  @ApiOperation({ summary: 'Đồng bộ lại dữ liệu chấm công (Máy Ronald Jack + GPS) vào hệ thống Vườn Thú' })
  syncMonth(@Body() body?: SyncMonthDto) {
    return this.gamificationService.syncMonth(body?.month, true);
  }

  @Post('open-chest')
  @ApiOperation({ summary: 'Mở Rương Sáng Sớm nhận Xu thưởng ngẫu nhiên' })
  openChest(@Body() body: OpenChestDto) {
    return this.gamificationService.openEarlyChest(body.machineUserId, body.workDate);
  }

  @Post('claim-milestone')
  @ApiOperation({ summary: 'Nhận thưởng Mốc Mùa Chuyên Cần Tháng (1..5)' })
  claimMilestone(@Body() body: ClaimMilestoneDto) {
    return this.gamificationService.claimMonthlyMilestone(
      body.machineUserId,
      body.monthPeriod,
      body.milestoneIndex,
    );
  }

  @Post('hatch-egg')
  @ApiOperation({ summary: 'Ấp nở Trứng Thường / Trứng Bạc / Trứng Vàng để sưu tầm 15 loài Linh Thú' })
  hatchEgg(@Body() body: HatchEggDto) {
    return this.gamificationService.hatchEgg(
      body.machineUserId,
      body.eggType,
      Boolean(body.useCoins),
    );
  }

  @Post('pets/:id/activate')
  @ApiOperation({ summary: 'Chọn Linh Thú hiển thị chính trên Nhà Cây' })
  activatePet(@Param('id') id: string, @Body() body: PetActionDto) {
    return this.gamificationService.setActivePet(body.machineUserId, Number(id));
  }

  @Patch('pets/:id')
  @ApiOperation({ summary: 'Đổi tên hoặc đổi biến thể màu của Linh Thú' })
  customizePet(@Param('id') id: string, @Body() body: CustomizePetDto) {
    return this.gamificationService.customizePet(body.machineUserId, Number(id), {
      customName: body.customName,
      colorVariant: body.colorVariant,
    });
  }

  @Post('pets/:id/feed-or-revive')
  @ApiOperation({ summary: 'Cho thú ăn vặt hoặc đánh thức thú đang Ngủ Đông' })
  feedOrRevive(@Param('id') id: string, @Body() body: PetActionDto) {
    return this.gamificationService.feedOrRevivePet(body.machineUserId, Number(id));
  }
}
