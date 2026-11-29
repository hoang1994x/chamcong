import { Inject, Injectable } from '@nestjs/common';
import { ATTENDANCE_RECORD_REPOSITORY } from '../attendance.constants';
import { ListAttendanceRecordsQueryDto } from '../dto/list-attendance-records-query.dto';
import { AttendanceRecordRepository } from '../repositories/attendance-record.repository';

@Injectable()
export class AttendanceQueryService {
  constructor(
    @Inject(ATTENDANCE_RECORD_REPOSITORY)
    private readonly attendanceRecordRepository: AttendanceRecordRepository,
  ) {}

  async list(query: ListAttendanceRecordsQueryDto) {
    return this.attendanceRecordRepository.findMany(query);
  }
}
