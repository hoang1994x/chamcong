import { Module } from '@nestjs/common';
import { AttendanceModule } from '../attendance/attendance.module';
import { PayrollController } from './controllers/payroll.controller';
import { PayrollService } from './services/payroll.service';

@Module({
  imports: [AttendanceModule],
  controllers: [PayrollController],
  providers: [PayrollService],
  exports: [PayrollService],
})
export class PayrollModule {}
