import { Module } from '@nestjs/common';
import { AttendanceModule } from '../attendance/attendance.module';
import { MealController } from './controllers/meal.controller';
import { MealService } from './services/meal.service';

@Module({
  imports: [AttendanceModule],
  controllers: [MealController],
  providers: [MealService],
  exports: [MealService],
})
export class MealModule {}
