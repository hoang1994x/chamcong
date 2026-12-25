import { UnauthorizedException } from '@nestjs/common';
import configuration from '../../src/config/configuration';
import { EquipmentIntegrationService } from '../../src/modules/equipment-integration/equipment-integration.service';

describe('Security configuration & EquipmentIntegrationService', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('configuration fail-fast in production', () => {
    it('throws when NODE_ENV=production and JWT_SECRET is missing', () => {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;
      delete process.env.SECRET_KEY;
      process.env.SYNC_SECRET_KEY = 'strong_sync_secret_value';

      expect(() => configuration()).toThrow(/JWT_SECRET/);
    });

    it('throws when NODE_ENV=production and SYNC_SECRET_KEY is missing', () => {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'a_very_strong_production_jwt_secret_key';
      delete process.env.SYNC_SECRET_KEY;

      expect(() => configuration()).toThrow(/SYNC_SECRET_KEY/);
    });

    it('never falls back to hard-coded default secrets or 123456@', () => {
      process.env.NODE_ENV = 'development';
      delete process.env.JWT_SECRET;
      delete process.env.SECRET_KEY;
      delete process.env.DEFAULT_USER_PASSWORD;

      const cfg = configuration();
      expect(cfg.jwt.secret).not.toBe('default_secret_dkrequest_key');
      expect(cfg.jwt.secret.length).toBeGreaterThanOrEqual(32);
      expect(cfg.defaultUserPassword).toBe('');
    });
  });

  describe('EquipmentIntegrationService', () => {
    it('verifyIntegrationKey rejects when secret is unset or mismatched and accepts exact match', () => {
      const mockPool = { query: jest.fn() } as any;
      const service = new EquipmentIntegrationService(mockPool);

      delete process.env.EQUIPMENT_INTEGRATION_SECRET;
      expect(() => service.verifyIntegrationKey('dkpharma_req_cmms_sync_2026')).toThrow(
        UnauthorizedException,
      );

      process.env.EQUIPMENT_INTEGRATION_SECRET = 'prod_cmms_secret_987654';
      expect(() => service.verifyIntegrationKey('wrong')).toThrow(UnauthorizedException);
      expect(() => service.verifyIntegrationKey('prod_cmms_secret_987654')).not.toThrow();
    });

    it('getOnDutyStaff queries employees using is_inactive/is_enabled instead of non-existent status column', async () => {
      const queryMock = jest.fn().mockResolvedValue([[]]);
      const mockPool = { query: queryMock } as any;
      const service = new EquipmentIntegrationService(mockPool);

      const res = await service.getOnDutyStaff({
        date: '2026-12-25',
        time: '08:00',
        department: 'Kỹ Thuật',
      });

      expect(res.total).toBe(0);
      expect(queryMock).toHaveBeenCalledTimes(1);
      const sql = String(queryMock.mock.calls[0][0]);
      expect(sql).toContain('nv.is_inactive');
      expect(sql).toContain('nv.is_enabled');
      expect(sql).not.toContain('nv.status');
    });

    it('createFinancialRequest inserts payment_request with real schema columns (user_id, payment_type, amount, payment_content)', async () => {
      const executedSql: string[] = [];
      const conn = {
        beginTransaction: jest.fn().mockResolvedValue(undefined),
        commit: jest.fn().mockResolvedValue(undefined),
        rollback: jest.fn().mockResolvedValue(undefined),
        release: jest.fn(),
        query: jest.fn().mockImplementation((sql: string) => {
          executedSql.push(sql);
          if (sql.includes('INSERT INTO requests')) {
            return Promise.resolve([{ insertId: 9999 }]);
          }
          return Promise.resolve([[]]);
        }),
      };
      const mockPool = {
        query: jest.fn().mockImplementation((sql: string) => {
          if (sql.includes('FROM requests WHERE id = ?')) {
            return Promise.resolve([[{ id: 100, requestor_id: 42, requestName: 'Mua bom' }]]);
          }
          if (sql.includes('FROM employees')) {
            return Promise.resolve([[{ id: 42 }]]);
          }
          return Promise.resolve([[]]);
        }),
        getConnection: jest.fn().mockResolvedValue(conn),
      } as any;

      const service = new EquipmentIntegrationService(mockPool);
      jest.spyOn(service as any, 'assignApproversAndNotify').mockResolvedValue([]);

      await service.createFinancialRequestFromCmms({
        parentRequestId: 100,
        type: 'PAYMENT',
        actualAmount: 1500000,
        vendorName: 'NCC A',
        requesterCode: '0042',
      });

      const payInsert = executedSql.find((s) => s.includes('INSERT INTO payment_request'));
      expect(payInsert).toBeDefined();
      expect(payInsert).toContain('user_id');
      expect(payInsert).toContain('payment_type');
      expect(payInsert).toContain('amount');
      expect(payInsert).toContain('payment_content');
      expect(payInsert).not.toContain('total_amount');
    });
  });
});
