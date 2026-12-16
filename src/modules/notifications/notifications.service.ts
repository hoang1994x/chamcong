import {
  Injectable,
  Inject,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { MYSQL_POOL } from '../../database/mysql/mysql-pool.module';
import {
  PrismaService,
  prismaClient,
} from '../../database/prisma/prisma.service';
import { FirebasePushService } from './firebase-push.service';
import { NotificationsGateway } from './notifications.gateway';

export interface CreateNotificationPayload {
  user_id: number | string;
  from_user_id?: number | string | null;
  message: string;
  endpoint?: string;
  title?: string;
  category?: string;
  is_read?: boolean;
}

export interface NotifyEmployeesPayload {
  title: string;
  message: string;
  endpoint?: string;
  category?: string;
}

/**
 * Helper tạo thông báo độc lập dùng cho cả NestJS Service và các background callbacks (DK Request)
 */
export async function createNotification({
  user_id,
  from_user_id,
  message,
  endpoint,
  title,
  category = 'request',
  is_read = false,
}: CreateNotificationPayload) {
  const userId = Number(user_id);
  const fromUserId = from_user_id ? Number(from_user_id) : null;

  const notification = await prismaClient.notifications.create({
    data: {
      user_id: userId,
      from_user_id: fromUserId,
      message,
      endpoint: endpoint ?? null,
      is_read,
    },
  });

  const notifications = await prismaClient.notifications.findMany({
    where: { user_id: userId },
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          avatar: true,
        },
      },
    },
    orderBy: { created_at: 'desc' },
    take: 100,
  });
  NotificationsGateway.emitToUser(userId, notifications);

  // Đồng thời gửi FCM Push tới thiết bị di động Android/iOS nếu có
  if (FirebasePushService.activeInstance) {
    void FirebasePushService.activeInstance
      .sendToUserIds([userId], {
        title: title || 'Thông báo mới • DKPharma',
        body: message,
        route: endpoint || '/don-tu',
        category,
      })
      .catch(() => {});
  }

  return notification;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsGateway: NotificationsGateway,
    private readonly firebasePush: FirebasePushService,
    @Inject(MYSQL_POOL) private readonly pool: Pool,
  ) {}

  private async resolveIdentity(authUser: any): Promise<{
    userId: number | null;
    employeeCode: string | null;
  }> {
    const rawCode = String(
      authUser?.employeeCode || authUser?.employee_code || authUser?.username || '',
    ).trim();
    const rawId = authUser?.id ? Number(authUser.id) : null;

    let userId: number | null = rawId && Number.isFinite(rawId) ? rawId : null;
    let employeeCode: string | null = rawCode || null;

    if (!userId && employeeCode) {
      try {
        const [rows] = await this.pool.query<RowDataPacket[]>(
          `SELECT id, MaNhanVien AS employee_code FROM nhanvien
           WHERE MaNhanVien COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci
           LIMIT 1`,
          [employeeCode],
        );
        if (rows[0]) {
          userId = Number(rows[0].id);
          if (!employeeCode && rows[0].employee_code) {
            employeeCode = String(rows[0].employee_code);
          }
        }
      } catch {
        // Bỏ qua nếu bảng users chưa có bản ghi tương ứng
      }
    } else if (userId && !employeeCode) {
      try {
        const [rows] = await this.pool.query<RowDataPacket[]>(
          'SELECT MaNhanVien AS employee_code FROM nhanvien WHERE id = ? LIMIT 1',
          [userId],
        );
        if (rows[0]?.employee_code) {
          employeeCode = String(rows[0].employee_code);
        }
      } catch {
        // ignore
      }
    }

    return { userId, employeeCode };
  }

  async getAllByUserId(authUser: any) {
    try {
      const { userId, employeeCode } = await this.resolveIdentity(authUser);
      if (!userId && !employeeCode) {
        return { result: [], unreadCount: 0 };
      }

      const conds: string[] = [];
      const params: any[] = [];
      if (userId) {
        conds.push('n.user_id = ?');
        params.push(userId);
      }
      if (employeeCode) {
        conds.push('n.employee_code COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci');
        params.push(employeeCode);
      }

      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT
           n.id,
           n.user_id,
           n.employee_code,
           n.from_user_id,
           n.title,
           n.category,
           n.message,
           n.endpoint,
           n.is_read,
           n.created_at,
           nv.TenNhanVien AS sender_name,
           nv.avatar AS sender_avatar
         FROM notifications n
         LEFT JOIN nhanvien nv ON nv.id = n.from_user_id
         WHERE ${conds.join(' OR ')}
         ORDER BY n.created_at DESC, n.id DESC
         LIMIT 100`,
        params,
      );

      const result = rows.map((r) => ({
        id: Number(r.id),
        user_id: r.user_id != null ? Number(r.user_id) : null,
        employee_code: r.employee_code ? String(r.employee_code) : null,
        from_user_id: r.from_user_id != null ? Number(r.from_user_id) : null,
        title: r.title ? String(r.title) : null,
        category: r.category ? String(r.category) : 'general',
        message: String(r.message || ''),
        endpoint: r.endpoint ? String(r.endpoint) : null,
        is_read: Boolean(r.is_read),
        created_at: r.created_at,
        sender: r.sender_name
          ? {
              id: r.from_user_id != null ? Number(r.from_user_id) : null,
              name: String(r.sender_name),
              avatar: r.sender_avatar ? String(r.sender_avatar) : null,
            }
          : null,
      }));

      const unreadCount = result.filter((item) => !item.is_read).length;
      return { result, unreadCount };
    } catch (error: any) {
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException('Error fetching notifications');
    }
  }

  async markAsRead(notificationId: string | number) {
    if (!notificationId) {
      throw new BadRequestException('Notification ID is required');
    }
    try {
      await this.pool.query('UPDATE notifications SET is_read = 1 WHERE id = ?', [
        Number(notificationId),
      ]);
      return { success: true, id: Number(notificationId) };
    } catch {
      throw new InternalServerErrorException('Error marking notification as read');
    }
  }

  async markAsReadAllByUserId(authUser: any) {
    try {
      const { userId, employeeCode } = await this.resolveIdentity(authUser);
      if (!userId && !employeeCode) {
        return { message: 'All notifications marked as read' };
      }

      const conds: string[] = [];
      const params: any[] = [];
      if (userId) {
        conds.push('user_id = ?');
        params.push(userId);
      }
      if (employeeCode) {
        conds.push('employee_code COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci');
        params.push(employeeCode);
      }

      await this.pool.query(
        `UPDATE notifications SET is_read = 1 WHERE is_read = 0 AND (${conds.join(' OR ')})`,
        params,
      );
      return { message: 'All notifications marked as read' };
    } catch {
      throw new InternalServerErrorException('Error marking all notifications as read');
    }
  }

  /**
   * Gửi thông báo hợp nhất (lưu DB + Socket.IO + FCM Push Android/iOS) tới danh sách mã nhân viên.
   */
  async notifyEmployees(
    employeeCodes: string[],
    payload: NotifyEmployeesPayload,
  ): Promise<{ saved: number; pushSent: number; pushSkipped: boolean }> {
    const cleanCodes = Array.from(
      new Set(employeeCodes.map((c) => String(c || '').trim()).filter(Boolean)),
    );
    if (cleanCodes.length === 0) {
      return { saved: 0, pushSent: 0, pushSkipped: true };
    }

    const userIdByCode = new Map<string, number>();
    try {
      const [uRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT id, MaNhanVien AS employee_code FROM nhanvien WHERE MaNhanVien IN (?)`,
        [cleanCodes],
      );
      for (const r of uRows) {
        if (r.employee_code) {
          userIdByCode.set(String(r.employee_code).trim().toUpperCase(), Number(r.id));
        }
      }
    } catch {
      // ignore if users table doesn't match
    }

    let saved = 0;
    for (const code of cleanCodes) {
      const uid = userIdByCode.get(code.toUpperCase()) ?? null;
      try {
        await this.pool.query(
          `INSERT INTO notifications (user_id, employee_code, title, category, message, endpoint, is_read, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, NOW())`,
          [
            uid,
            code,
            payload.title.slice(0, 200),
            payload.category || 'general',
            payload.message,
            payload.endpoint || null,
          ],
        );
        saved++;
        if (uid) {
          NotificationsGateway.emitToUser(uid, {
            title: payload.title,
            message: payload.message,
            endpoint: payload.endpoint || null,
            category: payload.category || 'general',
          });
        }
      } catch {
        // continue notifying remaining employees
      }
    }

    const pushRes = await this.firebasePush.sendToEmployeeCodes(cleanCodes, {
      title: payload.title,
      body: payload.message,
      route: payload.endpoint || '/cong-cua-toi',
      category: payload.category || 'general',
    });

    return { saved, pushSent: pushRes.sent, pushSkipped: pushRes.skipped };
  }

  async registerDeviceToken(
    authUser: any,
    dto: {
      token: string;
      platform?: 'android' | 'ios' | 'web';
      deviceName?: string;
      appVersion?: string;
    },
  ) {
    const token = String(dto?.token || '').trim();
    if (!token) {
      throw new BadRequestException('Device push token là bắt buộc.');
    }
    const { userId, employeeCode } = await this.resolveIdentity(authUser);
    if (!employeeCode) {
      throw new BadRequestException('Không xác định được mã nhân viên.');
    }

    const platform = ['android', 'ios', 'web'].includes(String(dto.platform || '').toLowerCase())
      ? (String(dto.platform).toLowerCase() as 'android' | 'ios' | 'web')
      : 'android';

    await this.pool.query(
      `INSERT INTO user_device_tokens
         (employee_code, user_id, platform, token, device_name, app_version, is_active, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, NOW())
       ON DUPLICATE KEY UPDATE
         employee_code = VALUES(employee_code),
         user_id = COALESCE(VALUES(user_id), user_id),
         platform = VALUES(platform),
         device_name = COALESCE(VALUES(device_name), device_name),
         app_version = COALESCE(VALUES(app_version), app_version),
         is_active = 1,
         last_seen_at = NOW()`,
      [
        employeeCode,
        userId,
        platform,
        token,
        dto.deviceName?.slice(0, 150) || null,
        dto.appVersion?.slice(0, 32) || null,
      ],
    );

    return { ok: true, platform, employeeCode, fcmConfigured: this.firebasePush.isEnabled() };
  }

  async unregisterDeviceToken(token: string) {
    const clean = String(token || '').trim();
    if (!clean) return { ok: true };
    await this.pool.query('UPDATE user_device_tokens SET is_active = 0 WHERE token = ?', [clean]);
    return { ok: true };
  }

  async getNotificationStatus(authUser: any) {
    const { employeeCode } = await this.resolveIdentity(authUser);
    let devices: Array<{ platform: string; deviceName: string | null; lastSeenAt: any }> = [];
    if (employeeCode) {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT platform, device_name, last_seen_at
         FROM user_device_tokens
         WHERE employee_code = ? AND is_active = 1
         ORDER BY last_seen_at DESC`,
        [employeeCode],
      );
      devices = rows.map((r) => ({
        platform: String(r.platform),
        deviceName: r.device_name ? String(r.device_name) : null,
        lastSeenAt: r.last_seen_at,
      }));
    }
    return {
      fcmConfigured: this.firebasePush.isEnabled(),
      registeredDeviceCount: devices.length,
      devices,
    };
  }

  async sendTestPush(authUser: any) {
    const { employeeCode } = await this.resolveIdentity(authUser);
    if (!employeeCode) {
      throw new BadRequestException('Không xác định được mã nhân viên hiện tại.');
    }
    const res = await this.notifyEmployees([employeeCode], {
      title: 'Kiểm tra thông báo • DKPharma',
      message: 'Hệ thống thông báo Web & Mobile (Android/iOS) đang hoạt động bình thường!',
      endpoint: '/cong-cua-toi',
      category: 'test',
    });
    return {
      ok: true,
      fcmConfigured: this.firebasePush.isEnabled(),
      ...res,
    };
  }
}
