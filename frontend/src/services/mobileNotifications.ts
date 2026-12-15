import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { toast } from 'sonner';
import { apiDelete, apiGet, apiPost, apiPut, todayStr } from '../api';

export interface NotificationItem {
  id: number;
  user_id: number | null;
  employee_code: string | null;
  title: string | null;
  category: string;
  message: string;
  endpoint: string | null;
  is_read: boolean;
  created_at: string;
  sender?: { id: number | null; name: string; avatar: string | null } | null;
}

export interface NotificationsListResponse {
  result: NotificationItem[];
  unreadCount: number;
}

export interface NotificationStatusResponse {
  fcmConfigured: boolean;
  registeredDeviceCount: number;
  devices: Array<{ platform: string; deviceName: string | null; lastSeenAt: string }>;
}

const TOKEN_STORAGE_KEY = 'dk_mobile_push_token';
const SHIFT_REMINDER_KEY = 'dk_shift_reminders_enabled';
const SHIFT_REMINDER_ID_BASE = 900000;

let listenersBound = false;
let activeNavigate: ((path: string) => void) | null = null;
let onNotificationReceivedCallback: (() => void) | null = null;

export function isShiftRemindersEnabled(): boolean {
  try {
    return localStorage.getItem(SHIFT_REMINDER_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setShiftRemindersEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SHIFT_REMINDER_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage error
  }
}

export function isNativeMobile(): boolean {
  return Capacitor.isNativePlatform();
}

export async function fetchNotifications(): Promise<NotificationsListResponse> {
  const res = await apiGet<NotificationsListResponse>('/api/v1/notifications');
  const list = Array.isArray(res?.result) ? res.result : [];
  const unreadCount =
    typeof res?.unreadCount === 'number'
      ? res.unreadCount
      : list.filter((item) => !item.is_read).length;
  return { result: list, unreadCount };
}

export async function markNotificationRead(id: number): Promise<void> {
  await apiPut(`/api/v1/notifications/markread/${id}`, {});
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiPut('/api/v1/notifications/markreadall', {});
}

export async function getNotificationStatus(): Promise<NotificationStatusResponse> {
  return apiGet<NotificationStatusResponse>('/api/v1/notifications/status');
}

export async function sendTestNotification(): Promise<{
  ok: boolean;
  fcmConfigured: boolean;
  saved: number;
  pushSent: number;
  pushSkipped: boolean;
}> {
  return apiPost('/api/v1/notifications/test-push', {});
}

/**
 * Khởi tạo Push Notification (FCM / APNs) trên Android & iOS.
 * An toàn 100% trên trình duyệt web (tự bỏ qua).
 */
export async function initMobileNotifications(
  navigate?: (path: string) => void,
  onNewNotification?: () => void,
): Promise<void> {
  if (navigate) activeNavigate = navigate;
  if (onNewNotification) onNotificationReceivedCallback = onNewNotification;

  if (!Capacitor.isNativePlatform()) return;

  const platform = Capacitor.getPlatform() as 'android' | 'ios';

  try {
    // Tạo Notification Channel ưu tiên cao cho Android 8+
    if (platform === 'android') {
      await PushNotifications.createChannel({
        id: 'dkpharma_default',
        name: 'Thông báo DKPharma',
        description: 'Lịch phân ca, đơn từ, phiếu lương và thông báo nhân sự',
        importance: 5,
        visibility: 1,
        vibration: true,
        sound: 'default',
      }).catch(() => {});
    }

    if (!listenersBound) {
      listenersBound = true;

      await PushNotifications.addListener('registration', async (token) => {
        const value = String(token?.value || '').trim();
        if (!value) return;
        try {
          localStorage.setItem(TOKEN_STORAGE_KEY, value);
          await apiPost('/api/v1/notifications/register-device', {
            token: value,
            platform,
            deviceName: navigator.userAgent?.slice(0, 120) || platform,
            appVersion: '1.0.0',
          });
        } catch {
          // Sẽ tự đăng ký lại ở lần mở app tiếp theo
        }
      });

      await PushNotifications.addListener('registrationError', () => {
        // Thường xảy ra nếu chưa cấu hình google-services.json / APNs -> bỏ qua êm
      });

      await PushNotifications.addListener('pushNotificationReceived', (notification) => {
        const title = notification.title || 'Thông báo mới';
        const body = notification.body || '';
        toast.info(title, { description: body });
        onNotificationReceivedCallback?.();
      });

      await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const route = String(action.notification?.data?.route || '/cong-cua-toi');
        if (activeNavigate && route.startsWith('/')) {
          activeNavigate(route);
        }
        onNotificationReceivedCallback?.();
      });

      await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        const route = String(action.notification?.extra?.route || '/cong-cua-toi');
        if (activeNavigate && route.startsWith('/')) {
          activeNavigate(route);
        }
      });
    }

    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === 'prompt') {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive === 'granted') {
      await PushNotifications.register();
    }
  } catch {
    // Không làm gián đoạn trải nghiệm nếu thiết bị chưa hỗ trợ push
  }
}

/**
 * Đặt lịch Local Notification nhắc chấm công vào ca (trước 10p) & ra ca (sau 5p)
 * dựa trên lịch đi ca 7 ngày tới (/api/v1/settings/my-schedule).
 * Hoạt động độc lập trên Android & iOS, không phụ thuộc Firebase.
 */
export async function syncShiftReminderNotifications(): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;

  try {
    // Hủy toàn bộ lịch nhắc cũ trong dải ID của hệ thống
    const pending = await LocalNotifications.getPending();
    const oldShiftIds = (pending.notifications || [])
      .filter((n) => n.id >= SHIFT_REMINDER_ID_BASE && n.id < SHIFT_REMINDER_ID_BASE + 100)
      .map((n) => ({ id: n.id }));
    if (oldShiftIds.length > 0) {
      await LocalNotifications.cancel({ notifications: oldShiftIds });
    }

    if (!isShiftRemindersEnabled()) return 0;

    let perm = await LocalNotifications.checkPermissions();
    if (perm.display === 'prompt') {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== 'granted') return 0;

    const start = todayStr();
    const endDateObj = new Date(`${start}T00:00:00`);
    endDateObj.setDate(endDateObj.getDate() + 6);
    const end = endDateObj.toISOString().slice(0, 10);

    const schedule = await apiGet<{
      days?: Array<{
        date: string;
        shiftType: string;
        shiftName: string | null;
        startTime: string | null;
        endTime: string | null;
        supportDepartment?: string | null;
      }>;
    }>(`/api/v1/settings/my-schedule?startDate=${start}&endDate=${end}`);

    const now = Date.now();
    const toSchedule: Array<{
      id: number;
      title: string;
      body: string;
      schedule: { at: Date };
      channelId?: string;
      extra?: Record<string, string>;
    }> = [];

    let seq = 1;
    for (const day of schedule?.days || []) {
      if (
        day.shiftType === 'OFF' ||
        day.shiftType === 'WEEKEND' ||
        day.shiftType === 'HOLIDAY' ||
        !day.startTime
      ) {
        continue;
      }

      const [sh, sm] = day.startTime.slice(0, 5).split(':').map(Number);
      if (Number.isFinite(sh) && Number.isFinite(sm)) {
        const startAt = new Date(`${day.date}T00:00:00`);
        startAt.setHours(sh, sm - 10, 0, 0);
        if (startAt.getTime() > now + 30_000) {
          toSchedule.push({
            id: SHIFT_REMINDER_ID_BASE + seq++,
            title: `Sắp vào ${day.shiftName || 'ca làm việc'} (${day.startTime.slice(0, 5)})`,
            body: day.supportDepartment
              ? `Nhắc chấm công vào ca • Hôm nay hỗ trợ: ${day.supportDepartment}.`
              : 'Còn 10 phút nữa vào ca — nhớ chấm công đúng giờ nhé!',
            schedule: { at: startAt },
            channelId: 'dkpharma_default',
            extra: { route: '/cham-cong-gps' },
          });
        }
      }

      if (day.endTime) {
        const [eh, em] = day.endTime.slice(0, 5).split(':').map(Number);
        if (Number.isFinite(eh) && Number.isFinite(em)) {
          const endAt = new Date(`${day.date}T00:00:00`);
          endAt.setHours(eh, em + 5, 0, 0);
          // Ca đêm qua ngày hôm sau
          if (eh < sh) endAt.setDate(endAt.getDate() + 1);
          if (endAt.getTime() > now + 30_000) {
            toSchedule.push({
              id: SHIFT_REMINDER_ID_BASE + seq++,
              title: `Kết thúc ${day.shiftName || 'ca làm việc'} (${day.endTime.slice(0, 5)})`,
              body: 'Đừng quên chấm công ra ca trước khi rời khỏi công ty!',
              schedule: { at: endAt },
              channelId: 'dkpharma_default',
              extra: { route: '/cham-cong-gps' },
            });
          }
        }
      }
    }

    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
    return toSchedule.length;
  } catch {
    return 0;
  }
}

export async function unregisterMobileNotifications(): Promise<void> {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      await apiDelete(`/api/v1/notifications/unregister-device?token=${encodeURIComponent(token)}`).catch(() => {});
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}
