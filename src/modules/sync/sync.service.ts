import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import axios from 'axios';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);
  private lastHrmSyncTime: Date | null = null;
  private lastHrmSyncResult: any = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private normalizeDate(value: any): string | null {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  /**
   * Đồng bộ danh sách người dùng từ HRM vào cơ sở dữ liệu
   * Hỗ trợ cả Push từ HRM (webhook/batch) và Pull tự động
   */
  async syncUsers(body: any) {
    const rawUsers = Array.isArray(body)
      ? body
      : body?.users || body?.data || body?.employees || [];

    if (!Array.isArray(rawUsers)) {
      throw new BadRequestException(
        'Dữ liệu nhân viên phải là một mảng (Array)',
      );
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: Array<{ email?: string; id?: any; message: string }> = [];

    for (const raw of rawUsers) {
      if (
        !raw ||
        (!raw.id && !raw.email && !raw.username && !raw.employee_code)
      ) {
        skipped++;
        continue;
      }

      try {
        const defaultDomain =
          this.configService.get<string>('defaultEmailDomain') ||
          'dkpharma.io.vn';
        const defaultDept =
          this.configService.get<string>('defaultDepartment') || 'Tổ chức ';
        const empCode =
          raw.employee_code ||
          raw.username ||
          raw.code ||
          raw.user_code ||
          null;
        const email =
          raw.email ||
          raw.mail ||
          (empCode ? `${empCode}@${defaultDomain}` : null);
        const name =
          raw.name ||
          raw.fullName ||
          raw.fullname ||
          raw.displayName ||
          'Nhân viên HRM';
        const departmentName =
          raw.department || raw.department_name || raw.team || defaultDept;
        const position = raw.position || raw.title || raw.job_title || 'NV';
        const avatar = raw.avatar || raw.picture || raw.photo || null;
        const phone = raw.phoneNumber || raw.phone || raw.mobile || null;
        const sex = raw.sex || raw.gender || null;
        const isDeleted =
          raw.deleted_at ||
          raw.deleteAt ||
          raw.status === 'inactive' ||
          raw.status === 'disabled';
        const deleteAt = isDeleted
          ? raw.deleted_at || raw.deleteAt || new Date()
          : null;

        if (!email) {
          skipped++;
          continue;
        }

        // Đảm bảo phòng ban đã tồn tại trước khi tạo/cập nhật user để tránh lỗi Foreign Key
        if (departmentName) {
          try {
            await this.prisma.teams.upsert({
              where: { name: departmentName },
              update: {},
              create: {
                name: departmentName,
                description: `Phòng ban ${departmentName} (Đồng bộ từ HRM)`,
                created_at: new Date(),
              },
            });
          } catch (depErr: any) {
            this.logger.warn(
              `Không thể tạo phòng ban ${departmentName}: ${depErr.message}`,
            );
          }
        }

        // Tìm kiếm user theo id, email hoặc mã nhân viên
        let localUser: any = null;
        if (raw.id && typeof raw.id === 'number') {
          localUser = await this.prisma.users.findUnique({
            where: { id: raw.id },
          });
        }
        if (!localUser && email) {
          localUser = await this.prisma.users.findUnique({
            where: { email },
          });
        }
        if (!localUser && empCode) {
          localUser = await this.prisma.users.findUnique({
            where: { employee_code: empCode },
          });
        }

        const syncData: any = {
          employee_code: empCode,
          name,
          department: departmentName,
          position,
          email,
          avatar,
          phoneNumber: phone,
          sex,
          deleted_at: deleteAt,
          updateAt: new Date(),
        };

        if (localUser) {
          // Cập nhật người dùng hiện có
          const hasChanges =
            localUser.name !== syncData.name ||
            localUser.department !== syncData.department ||
            localUser.position !== syncData.position ||
            localUser.avatar !== syncData.avatar ||
            localUser.employee_code !== syncData.employee_code ||
            localUser.phoneNumber !== syncData.phoneNumber ||
            this.normalizeDate(localUser.deleted_at) !==
              this.normalizeDate(syncData.deleted_at);

          if (hasChanges) {
            await this.prisma.users.update({
              where: { id: localUser.id },
              data: syncData,
            });
            updated++;
          } else {
            skipped++;
          }
        } else {
          // Tạo mới người dùng từ HRM (kể cả không có mật khẩu gửi kèm, dùng mật khẩu mặc định cho SSO)
          const newPassword =
            raw.password || process.env.DEFAULT_USER_PASSWORD || 'HRM_SSO_USER';
          await this.prisma.users.create({
            data: {
              id: typeof raw.id === 'number' ? raw.id : undefined,
              ...syncData,
              password: newPassword,
              createAt: new Date(),
            },
          });
          created++;
        }
      } catch (err: any) {
        this.logger.error(
          `Lỗi đồng bộ nhân viên ${raw?.email || raw?.id}: ${err.message}`,
        );
        errors.push({
          id: raw?.id,
          email: raw?.email,
          message: err.message,
        });
      }
    }

    const summary = {
      total: rawUsers.length,
      created,
      updated,
      skipped,
      errorCount: errors.length,
      errors: errors.slice(0, 10), // Giới hạn 10 lỗi đầu tiên trong response
    };

    this.logger.log(
      `[HRM Sync] Hoàn thành đồng bộ: Tạo mới ${created}, Cập nhật ${updated}, Bỏ qua ${skipped}, Lỗi ${errors.length}`,
    );
    return {
      success: true,
      message: 'Đồng bộ danh sách người dùng từ HRM thành công',
      summary,
    };
  }

  /**
   * Đồng bộ danh sách phòng ban từ HRM
   */
  async syncDepartments(body: any) {
    const rawDepartments = Array.isArray(body)
      ? body
      : body?.teams || body?.departments || body?.data || [];

    if (!Array.isArray(rawDepartments)) {
      throw new BadRequestException(
        'Dữ liệu phòng ban phải là một mảng (Array)',
      );
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const item of rawDepartments) {
      if (!item || !item.name) {
        skipped++;
        continue;
      }

      try {
        const teamLeaderId = item.team_lead ?? item.team_leader ?? null;
        let validLeaderId: number | null = null;

        if (teamLeaderId) {
          const leader = await this.prisma.users.findUnique({
            where: { id: Number(teamLeaderId) },
            select: { id: true },
          });
          if (leader) {
            validLeaderId = Number(teamLeaderId);
          }
        }

        const syncData = {
          name: item.name.trim(),
          description: item.description ?? null,
          team_leader: validLeaderId,
        };

        const existingDep = await this.prisma.teams.findUnique({
          where: { name: syncData.name },
        });

        if (!existingDep) {
          await this.prisma.teams.create({
            data: {
              ...syncData,
              created_at: new Date(),
            },
          });
          created++;
        } else {
          const hasChanges =
            existingDep.description !== syncData.description ||
            existingDep.team_leader !== syncData.team_leader;

          if (hasChanges) {
            await this.prisma.teams.update({
              where: { name: syncData.name },
              data: syncData,
            });
            updated++;
          } else {
            skipped++;
          }
        }
      } catch (err: any) {
        this.logger.warn(`Lỗi đồng bộ phòng ban ${item?.name}: ${err.message}`);
        skipped++;
      }
    }

    return {
      success: true,
      message: 'Đồng bộ danh sách phòng ban từ HRM thành công',
      summary: {
        total: rawDepartments.length,
        created,
        updated,
        skipped,
      },
    };
  }

  /**
   * Chủ động kéo (pull) toàn bộ dữ liệu phòng ban và nhân viên từ HRM API
   */
  async pullFromHrm() {
    const baseUrl = this.configService.get<string>('hrm.baseUrl');
    if (!baseUrl) {
      throw new BadRequestException(
        'Chưa cấu hình HRM_BASE_URL trong biến môi trường',
      );
    }

    const apiKey = this.configService.get<string>('hrm.apiKey');
    const usersEndpoint =
      this.configService.get<string>('hrm.usersEndpoint') || '/api/users';
    const departmentsEndpoint =
      this.configService.get<string>('hrm.departmentsEndpoint') ||
      '/api/departments';

    const headers: Record<string, string> = {};
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
      headers['x-api-key'] = apiKey;
    }

    const result: any = {
      startedAt: new Date().toISOString(),
      departments: null,
      users: null,
    };

    try {
      // 1. Kéo danh sách phòng ban từ HRM
      this.logger.log(
        `[HRM Pull] Đang lấy danh sách phòng ban từ ${baseUrl}${departmentsEndpoint}...`,
      );
      try {
        const depRes = await axios.get(`${baseUrl}${departmentsEndpoint}`, {
          headers,
          timeout: 20000,
        });
        const depData =
          depRes.data?.data || depRes.data?.departments || depRes.data;
        if (Array.isArray(depData)) {
          result.departments = await this.syncDepartments(depData);
        }
      } catch (depErr: any) {
        this.logger.warn(
          `[HRM Pull] Không thể lấy phòng ban từ HRM: ${depErr.message}`,
        );
        result.departments = { error: depErr.message };
      }

      // 2. Kéo danh sách nhân viên từ HRM
      this.logger.log(
        `[HRM Pull] Đang lấy danh sách nhân viên từ ${baseUrl}${usersEndpoint}...`,
      );
      const userRes = await axios.get(`${baseUrl}${usersEndpoint}`, {
        headers,
        timeout: 30000,
      });
      const userData =
        userRes.data?.data ||
        userRes.data?.users ||
        userRes.data?.employees ||
        userRes.data;
      if (Array.isArray(userData)) {
        result.users = await this.syncUsers(userData);
      } else {
        result.users = {
          error: 'HRM không trả về mảng dữ liệu nhân viên hợp lệ',
        };
      }

      this.lastHrmSyncTime = new Date();
      this.lastHrmSyncResult = result;
      result.completedAt = this.lastHrmSyncTime.toISOString();
      return result;
    } catch (err: any) {
      this.logger.error(
        `[HRM Pull] Thất bại khi đồng bộ từ HRM: ${err.message}`,
      );
      throw new BadRequestException(`Đồng bộ từ HRM thất bại: ${err.message}`);
    }
  }

  /**
   * Xem trạng thái đồng bộ HRM
   */
  getHrmSyncStatus() {
    const baseUrl = this.configService.get<string>('hrm.baseUrl');
    const enableCron = this.configService.get<boolean>('hrm.enableCron');
    const cronSchedule = this.configService.get<string>('hrm.cronSchedule');

    return {
      configured: Boolean(baseUrl),
      hrmBaseUrl: baseUrl || null,
      enableCron: Boolean(enableCron),
      cronSchedule: cronSchedule || '0 2 * * *',
      lastSyncTime: this.lastHrmSyncTime,
      lastSyncResult: this.lastHrmSyncResult,
    };
  }

  /**
   * Cron định kỳ tự động đồng bộ từ HRM nếu cấu hình ENABLE_HRM_CRON=true
   */
  @Cron('0 2 * * *') // Mặc định chạy lúc 02:00 sáng mỗi ngày
  async handleHrmSyncCron() {
    const enableCron = this.configService.get<boolean>('hrm.enableCron');
    const baseUrl = this.configService.get<string>('hrm.baseUrl');
    if (!enableCron || !baseUrl) {
      return;
    }

    this.logger.log(
      '[Cron] Bắt đầu tự động đồng bộ dữ liệu nhân sự định kỳ từ HRM...',
    );
    try {
      await this.pullFromHrm();
    } catch (err: any) {
      this.logger.error(`[Cron] Lỗi khi tự động đồng bộ HRM: ${err.message}`);
    }
  }

  // --- SAP B1 Integration Crons ---
  @Cron('*/100 * * * *')
  async handleBusinessPartnersCron() {
    const enableCron = this.configService.get<boolean>('sap.enableCron');
    if (!enableCron) return;
    await this.syncBusinessPartners();
  }

  @Cron('*/135 * * * *')
  async handleSapItemsCron() {
    const enableCron = this.configService.get<boolean>('sap.enableCron');
    if (!enableCron) return;
    await this.syncSapItems();
  }

  async syncBusinessPartners() {
    const baseUrl = this.configService.get<string>('sap.syncUrl');
    try {
      const response = await axios.get(`${baseUrl}/business-partners`, {
        timeout: 15000,
      });
      const partners = response.data?.data;
      if (!Array.isArray(partners)) return [];
      for (const partner of partners) {
        if (!partner.CardName || !partner.CardCode) continue;
        await this.prisma.business_partners.upsert({
          where: { CardCode: partner.CardCode },
          update: partner,
          create: partner,
        });
      }
      this.logger.log(`Synced ${partners.length} business partners from SAP.`);
      return partners;
    } catch (err: any) {
      this.logger.warn(
        `Could not sync business partners from SAP: ${err.message}`,
      );
      return [];
    }
  }

  async syncSapItems() {
    const baseUrl = this.configService.get<string>('sap.syncUrl');
    try {
      const response = await axios.get(`${baseUrl}/items`, { timeout: 15000 });
      const items = response.data?.data;
      if (!Array.isArray(items)) return [];
      for (const item of items) {
        if (!item.ItemName || !item.ItemCode) continue;
        await this.prisma.sapitems.upsert({
          where: { ItemCode: item.ItemCode },
          update: item,
          create: item,
        });
      }
      this.logger.log(`Synced ${items.length} sap items from SAP.`);
      return items;
    } catch (err: any) {
      this.logger.warn(`Could not sync sap items from SAP: ${err.message}`);
      return [];
    }
  }
}
