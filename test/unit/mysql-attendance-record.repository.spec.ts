import { MySqlAttendanceRecordRepository } from '../../src/attendance/repositories/mysql-attendance-record.repository';
import { ListAttendanceRecordsQueryDto } from '../../src/attendance/dto/list-attendance-records-query.dto';

describe('MySqlAttendanceRecordRepository', () => {
  let repo: MySqlAttendanceRecordRepository;

  beforeEach(() => {
    // createPool is lazy (no real connection), safe to instantiate for unit tests
    repo = new MySqlAttendanceRecordRepository({
      host: '127.0.0.1',
      port: 3306,
      user: 'root',
      password: '123456',
      database: 'mitacosql',
    });
  });

  describe('resolveLimit', () => {
    it('should return default 100 for undefined limit', () => {
      expect((repo as any).resolveLimit(undefined)).toBe(100);
    });

    it('should return default 100 for invalid limit (< 1)', () => {
      expect((repo as any).resolveLimit(0)).toBe(100);
      expect((repo as any).resolveLimit(-1)).toBe(100);
    });

    it('should return default 100 for non-integer limit', () => {
      expect((repo as any).resolveLimit('abc' as any)).toBe(100);
    });

    it('should return valid limit when within range', () => {
      expect((repo as any).resolveLimit(50)).toBe(50);
      expect((repo as any).resolveLimit(1000)).toBe(1000);
    });
  });

  describe('resolveOffset', () => {
    it('should return default 0 for undefined offset', () => {
      expect((repo as any).resolveOffset(undefined)).toBe(0);
    });

    it('should return default 0 for invalid offset (< 0)', () => {
      expect((repo as any).resolveOffset(-1)).toBe(0);
    });

    it('should return valid offset when non-negative', () => {
      expect((repo as any).resolveOffset(10)).toBe(10);
      expect((repo as any).resolveOffset(0)).toBe(0);
    });
  });

  describe('buildWhereClause', () => {
    it('should return empty whereSql when no filters provided', () => {
      const result = (repo as any).buildWhereClause({});

      expect(result.whereSql).toBe('');
      expect(result.params).toEqual([]);
    });

    it('should build where clause with employeeCode filter', () => {
      const result = (repo as any).buildWhereClause({
        employeeCode: '1001',
      } as ListAttendanceRecordsQueryDto);

      expect(result.whereSql).toContain('WHERE');
      expect(result.whereSql).toContain('nv.employee_code = ?');
      expect(result.whereSql).toContain("CAST(cio.machine_user_id AS CHAR) = ?");
      expect(result.params).toEqual(['1001', '1001']);
    });

    it('should build where clause with deviceIp filter', () => {
      const result = (repo as any).buildWhereClause({
        deviceIp: '192.168.100.201',
      } as ListAttendanceRecordsQueryDto);

      expect(result.whereSql).toContain('m.ip_address = ?');
      expect(result.params).toEqual(['192.168.100.201']);
    });

    it('should build where clause with date range', () => {
      const result = (repo as any).buildWhereClause({
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-01-31T23:59:59.999Z',
      } as ListAttendanceRecordsQueryDto);

      expect(result.whereSql).toContain('cio.punch_time >= ?');
      expect(result.whereSql).toContain('cio.punch_time <= ?');
      expect(result.params.length).toBe(2);
    });

    it('should combine multiple filters with AND', () => {
      const result = (repo as any).buildWhereClause({
        employeeCode: '1001',
        deviceIp: '192.168.100.201',
      } as ListAttendanceRecordsQueryDto);

      expect(result.whereSql).toContain('AND');
      expect(result.params.length).toBe(3);
    });
  });

  describe('chunk', () => {
    it('should split array into chunks of given size', () => {
      const chunks = (repo as any).chunk([1, 2, 3, 4, 5], 2);

      expect(chunks).toEqual([[1, 2], [3, 4], [5]]);
    });

    it('should return array with single chunk when size >= length', () => {
      const chunks = (repo as any).chunk([1, 2, 3], 10);

      expect(chunks).toEqual([[1, 2, 3]]);
    });

    it('should return empty array for empty input', () => {
      expect((repo as any).chunk([], 2)).toEqual([]);
    });

    it('should return empty array when size is invalid', () => {
      expect((repo as any).chunk([1, 2, 3], 0)).toEqual([]);
    });
  });
});
