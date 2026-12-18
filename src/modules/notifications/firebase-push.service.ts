import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { MYSQL_POOL } from '../../database/mysql/mysql-pool.module';

export interface PushMessagePayload {
  title: string;
  body: string;
  route?: string;
  category?: string;
  data?: Record<string, string>;
}

const INVALID_TOKEN_CODES = new Set([
  'messaging/invalid-registration-token',
  'messaging/registration-token-not-registered',
  'messaging/mismatched-credential',
]);

@Injectable()
export class FirebasePushService implements OnModuleInit {
  private readonly logger = new Logger(FirebasePushService.name);
  private firebaseAdmin: any = null;
  private messaging: any = null;
  private enabled = false;

  static activeInstance: FirebasePushService | null = null;

  constructor(@Inject(MYSQL_POOL) private readonly pool: Pool) {
    FirebasePushService.activeInstance = this;
  }

  onModuleInit() {
    this.initFirebase();
  }

  isEnabled(): boolean {
    return this.enabled && Boolean(this.messaging);
  }

  private loadServiceAccount(): Record<string, any> | null {
    const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (rawJson) {
      try {
        const decoded = rawJson.startsWith('{')
          ? rawJson
          : Buffer.from(rawJson, 'base64').toString('utf8');
        return JSON.parse(decoded);
      } catch (err: any) {
        this.logger.warn(`FIREBASE_SERVICE_ACCOUNT_JSON không hợp lệ: ${err?.message}`);
      }
    }

    const rawPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim();
    if (rawPath) {
      const fullPath = resolve(process.cwd(), rawPath);
      if (existsSync(fullPath)) {
        try {
          return JSON.parse(readFileSync(fullPath, 'utf8'));
        } catch (err: any) {
          this.logger.warn(`Không đọc được file Firebase Service Account tại ${fullPath}: ${err?.message}`);
        }
      } else {
        this.logger.warn(`Không tìm thấy file Firebase Service Account tại ${fullPath}`);
      }
    }
    return null;
  }

  private initFirebase() {
    const serviceAccount = this.loadServiceAccount();
    if (!serviceAccount) {
      this.enabled = false;
      this.logger.log(
        'FCM Push chạy ở chế độ chờ cấu hình (chưa thiết lập FIREBASE_SERVICE_ACCOUNT_PATH / FIREBASE_SERVICE_ACCOUNT_JSON). Thông báo In-app & Local Notification vẫn hoạt động bình thường.',
      );
      return;
    }

    try {
      // Lazy require để không lỗi unit test nếu chưa khởi tạo Firebase
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const admin = require('firebase-admin');
      const app =
        admin.apps && admin.apps.length > 0
          ? admin.apps[0]
          : admin.initializeApp({
              credential: admin.credential.cert(serviceAccount),
            });
      this.firebaseAdmin = admin;
      this.messaging = app.messaging();
      this.enabled = true;
      this.logger.log('Firebase Cloud Messaging (FCM) đã sẵn sàng cho Android & iOS.');
    } catch (err: any) {
      this.enabled = false;
      this.logger.warn(`Không thể khởi tạo Firebase Admin SDK: ${err?.message}`);
    }
  }

  private async deactivateTokens(tokens: string[]) {
    if (tokens.length === 0) return;
    try {
      await this.pool.query(
        'UPDATE user_device_tokens SET is_active = 0 WHERE token IN (?)',
        [tokens],
      );
    } catch {
      // ignore cleanup errors
    }
  }

  async sendToTokens(
    tokens: string[],
    payload: PushMessagePayload,
  ): Promise<{ sent: number; failed: number; skipped: boolean }> {
    const uniqueTokens = Array.from(new Set(tokens.map((t) => String(t || '').trim()).filter(Boolean)));
    if (uniqueTokens.length === 0) {
      return { sent: 0, failed: 0, skipped: true };
    }
    if (!this.isEnabled()) {
      return { sent: 0, failed: 0, skipped: true };
    }

    const stringData: Record<string, string> = {
      route: payload.route || '/cong-cua-toi',
      category: payload.category || 'general',
      ...(payload.data || {}),
    };

    let sent = 0;
    let failed = 0;
    const staleTokens: string[] = [];

    // FCM multicast giới hạn tối đa 500 token mỗi batch
    for (let i = 0; i < uniqueTokens.length; i += 500) {
      const batch = uniqueTokens.slice(i, i + 500);
      try {
        const response = await this.messaging.sendEachForMulticast({
          tokens: batch,
          notification: {
            title: payload.title,
            body: payload.body,
          },
          data: stringData,
          android: {
            priority: 'high',
            notification: {
              channelId: 'dkpharma_default',
              sound: 'default',
              clickAction: 'FCM_PLUGIN_ACTIVITY',
            },
          },
          apns: {
            headers: {
              'apns-priority': '10',
            },
            payload: {
              aps: {
                sound: 'default',
                badge: 1,
                'content-available': 1,
              },
            },
          },
        });

        sent += Number(response.successCount || 0);
        failed += Number(response.failureCount || 0);
        if (Array.isArray(response.responses)) {
          response.responses.forEach((res: any, idx: number) => {
            if (!res.success && INVALID_TOKEN_CODES.has(res.error?.code)) {
              staleTokens.push(batch[idx]);
            }
          });
        }
      } catch (err: any) {
        failed += batch.length;
        this.logger.warn(`Lỗi gửi batch FCM (${batch.length} tokens): ${err?.message}`);
      }
    }

    if (staleTokens.length > 0) {
      await this.deactivateTokens(staleTokens);
    }

    return { sent, failed, skipped: false };
  }

  async sendToEmployeeCodes(employeeCodes: string[], payload: PushMessagePayload) {
    const clean = Array.from(new Set(employeeCodes.map((c) => String(c || '').trim()).filter(Boolean)));
    if (clean.length === 0) return { sent: 0, failed: 0, skipped: true };

    try {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT token FROM user_device_tokens
         WHERE is_active = 1 AND employee_code IN (?)`,
        [clean],
      );
      const tokens = rows.map((r) => String(r.token));
      return this.sendToTokens(tokens, payload);
    } catch (err: any) {
      this.logger.warn(`Lỗi tra cứu device token theo employee_code: ${err?.message}`);
      return { sent: 0, failed: 0, skipped: true };
    }
  }

  async sendToUserIds(userIds: number[], payload: PushMessagePayload) {
    const clean = Array.from(new Set(userIds.map(Number).filter((n) => Number.isFinite(n) && n > 0)));
    if (clean.length === 0) return { sent: 0, failed: 0, skipped: true };

    try {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT DISTINCT udt.token
         FROM user_device_tokens udt
         LEFT JOIN employees nv ON nv.employee_code COLLATE utf8mb4_unicode_ci = udt.employee_code COLLATE utf8mb4_unicode_ci
         WHERE udt.is_active = 1 AND (udt.user_id IN (?) OR nv.id IN (?))`,
        [clean, clean],
      );
      const tokens = rows.map((r) => String(r.token));
      return this.sendToTokens(tokens, payload);
    } catch (err: any) {
      this.logger.warn(`Lỗi tra cứu device token theo user_id: ${err?.message}`);
      return { sent: 0, failed: 0, skipped: true };
    }
  }
}
