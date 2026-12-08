import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

export interface CreateAuditLogPayload {
  user_id?: number | null;
  user_name?: string | null;
  user_email?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | number | null;
  description?: string | null;
  old_values?: any;
  new_values?: any;
  ip_address?: string | null;
  user_agent?: string | null;
}

export interface QueryAuditLogsDto {
  page?: number | string;
  limit?: number | string;
  entity_type?: string;
  entity_id?: string;
  user_id?: number | string;
  action?: string;
}

@Injectable()
export class AuditService implements OnModuleInit {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS \`audit_logs\` (
          \`id\` INT NOT NULL AUTO_INCREMENT,
          \`user_id\` INT NULL,
          \`user_name\` VARCHAR(255) NULL,
          \`user_email\` VARCHAR(255) NULL,
          \`action\` VARCHAR(100) NOT NULL,
          \`entity_type\` VARCHAR(100) NOT NULL,
          \`entity_id\` VARCHAR(100) NULL,
          \`description\` TEXT NULL,
          \`old_values\` JSON NULL,
          \`new_values\` JSON NULL,
          \`ip_address\` VARCHAR(64) NULL,
          \`user_agent\` VARCHAR(500) NULL,
          \`created_at\` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (\`id\`),
          INDEX \`idx_audit_entity\` (\`entity_type\`, \`entity_id\`),
          INDEX \`idx_audit_user\` (\`user_id\`),
          INDEX \`idx_audit_action\` (\`action\`),
          INDEX \`idx_audit_created_at\` (\`created_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      this.logger.log('Audit Trail table (audit_logs) verified/ready.');
    } catch (error: any) {
      this.logger.warn(
        `Could not verify audit_logs table: ${error.message || error}`,
      );
    }
  }

  /**
   * Ghi nhận một bản ghi kiểm toán (Non-blocking an toàn)
   */
  async log(payload: CreateAuditLogPayload) {
    try {
      return await this.prisma.audit_logs.create({
        data: {
          user_id: payload.user_id ? Number(payload.user_id) : null,
          user_name: payload.user_name || null,
          user_email: payload.user_email || null,
          action: payload.action,
          entity_type: payload.entity_type,
          entity_id:
            payload.entity_id !== undefined && payload.entity_id !== null
              ? String(payload.entity_id)
              : null,
          description: payload.description || null,
          old_values: payload.old_values ?? undefined,
          new_values: payload.new_values ?? undefined,
          ip_address: payload.ip_address
            ? String(payload.ip_address).slice(0, 64)
            : null,
          user_agent: payload.user_agent
            ? String(payload.user_agent).slice(0, 500)
            : null,
          created_at: new Date(),
        },
      });
    } catch (error: any) {
      this.logger.warn(`Failed to write audit log: ${error.message}`);
      return null;
    }
  }

  /**
   * Truy vấn danh sách nhật ký kiểm toán có phân trang & bộ lọc
   */
  async getLogs(query: QueryAuditLogsDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.entity_type) {
      where.entity_type = String(query.entity_type).toUpperCase();
    }
    if (query.entity_id) {
      where.entity_id = String(query.entity_id);
    }
    if (query.user_id) {
      where.user_id = Number(query.user_id);
    }
    if (query.action) {
      where.action = { contains: String(query.action) };
    }

    const [logs, total] = await Promise.all([
      this.prisma.audit_logs.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.audit_logs.count({ where }),
    ]);

    return {
      result: logs,
      data: logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Lấy toàn bộ lịch sử thao tác trên một đối tượng cụ thể (VD: REQUEST #123)
   */
  async getEntityHistory(entityType: string, entityId: string | number) {
    const logs = await this.prisma.audit_logs.findMany({
      where: {
        entity_type: String(entityType).toUpperCase(),
        entity_id: String(entityId),
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    return {
      result: logs,
      data: logs,
    };
  }
}
