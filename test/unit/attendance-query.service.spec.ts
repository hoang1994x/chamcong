import { Test, TestingModule } from '@nestjs/testing';
import { ATTENDANCE_RECORD_REPOSITORY } from '../../src/attendance/attendance.constants';
import { AttendanceQueryService } from '../../src/attendance/services/attendance-query.service';
import { AttendanceRecordRepository } from '../../src/attendance/repositories/attendance-record.repository';
import { ListAttendanceRecordsQueryDto } from '../../src/attendance/dto/list-attendance-records-query.dto';

const mockRepository = {
  findMany: jest.fn(),
  count: jest.fn(),
  saveMany: jest.fn(),
};

describe('AttendanceQueryService', () => {
  let service: AttendanceQueryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceQueryService,
        {
          provide: ATTENDANCE_RECORD_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get(AttendanceQueryService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should call repository.findMany with the given query', async () => {
    const query: ListAttendanceRecordsQueryDto = {
      employeeCode: '1001',
      limit: 10,
      offset: 0,
    };
    const expected = [
      {
        employeeCode: '1001',
        employeeName: 'Nguyen Van A',
        recordedAt: '2026-01-01',
        uniqueKey: 'key1',
      },
    ];
    mockRepository.findMany.mockResolvedValue(expected);

    const result = await service.list(query);

    expect(mockRepository.findMany).toHaveBeenCalledWith(query);
    expect(result).toEqual(expected);
  });

  it('should pass through empty query to repository', async () => {
    const query: ListAttendanceRecordsQueryDto = {};
    mockRepository.findMany.mockResolvedValue([]);

    const result = await service.list(query);

    expect(mockRepository.findMany).toHaveBeenCalledWith(query);
    expect(result).toEqual([]);
  });
});
