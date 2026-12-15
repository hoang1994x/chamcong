import { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, RefreshCw, Wifi, WifiOff, type LucideIcon } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { apiGet, apiPost } from '../api';
import useToast from '../hooks/useToast';
import { useAuth } from '../context/AuthContext';
import { isReadOnly } from '../config/roles';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface Props {
  embedded?: boolean;
}

interface DeviceInfo {
  name?: string;
  ip?: string;
  port?: number;
  timeout?: number;
}

interface DeviceStatus {
  online?: boolean;
  message?: string;
  driver?: string;
  device?: DeviceInfo;
}

interface RealtimeStatus {
  connected?: boolean;
  enabled?: boolean;
  received?: number;
  inserted?: number;
  lastEventAt?: string | number | null;
  lastError?: string | null;
}

interface DailySyncStatus {
  syncTime?: string;
  enabled?: boolean;
}

interface SyncResponse {
  fetched?: number;
  inserted?: number;
  skipped?: number;
}

interface KpiItem {
  key: string;
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  borderToneClass: string;
}

interface DetailRow {
  label: string;
  value: string | number;
  valueClassName?: string;
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function DetailList({ rows }: { rows: DetailRow[] }) {
  return (
    <dl className="flex flex-col gap-2.5 text-sm">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-border pb-2 last:border-b-0 last:pb-0"
        >
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className={cn('text-right font-semibold break-words text-foreground', row.valueClassName)}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function DeviceManagerPage({ embedded = false }: Props) {
  const { user, rolesMap, hasPermission } = useAuth();
  const readOnly =
    isReadOnly(user?.role, '/may-cham-cong', rolesMap) &&
    !hasPermission('settings.devices', 'edit') &&
    !hasPermission('devices', 'edit');
  const { showToast } = useToast();

  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus | null>(null);
  const [dailyStatus, setDailyStatus] = useState<DailySyncStatus | null>(null);
  const [_autoStatus, setAutoStatus] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const loadAll = useCallback(async () => {
    try {
      const [dev, rt, daily, auto] = await Promise.all([
        apiGet<DeviceStatus>('/api/v1/devices/status').catch((e: unknown): DeviceStatus => ({
          online: false,
          message: getErrorMessage(e),
        })),
        apiGet<RealtimeStatus | null>('/api/v1/devices/realtime-sync/status').catch(() => null),
        apiGet<DailySyncStatus | null>('/api/v1/devices/daily-full-sync/status').catch(() => null),
        apiGet<Record<string, unknown> | null>('/api/v1/devices/auto-sync/status').catch(() => null),
      ]);
      setDeviceStatus(dev);
      setRealtimeStatus(rt);
      setDailyStatus(daily);
      setAutoStatus(auto);
    } catch (err: unknown) {
      showToast(`Lỗi kiểm tra thiết bị: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSyncNow = async () => {
    if (readOnly) return;
    try {
      setLoading(true);
      showToast('Đang kết nối máy chấm công để kéo bản ghi mới nhất...', 'info');
      const res = await apiPost<SyncResponse | null>('/api/v1/devices/sync', {});
      showToast(
        `Đồng bộ thành công! Nhận ${res?.fetched || 0} bản ghi (Ghi mới: ${res?.inserted || 0}, Bỏ qua: ${res?.skipped || 0})`,
        'success',
      );
      await loadAll();
    } catch (err: unknown) {
      showToast(`Lỗi đồng bộ: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReconnectRealtime = async () => {
    if (readOnly) return;
    try {
      setLoading(true);
      showToast('Đang kết nối lại luồng Realtime TCP...', 'info');
      await apiPost('/api/v1/devices/realtime-sync/reconnect', {});
      showToast('Đã gửi yêu cầu kết nối lại luồng Realtime', 'success');
      await loadAll();
    } catch (err: unknown) {
      showToast(`Lỗi kết nối lại: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const isOnline = Boolean(deviceStatus?.online);

  const kpiItems: KpiItem[] = [
    {
      key: 'device-status',
      label: 'Trạng thái máy',
      value: isOnline ? 'ONLINE' : 'OFFLINE',
      hint: `${deviceStatus?.device?.ip || '192.168.100.201'}:${deviceStatus?.device?.port || 5005} (Driver: ${deviceStatus?.driver || 'Timmy'})`,
      icon: isOnline ? Wifi : WifiOff,
      borderToneClass: isOnline ? 'border-l-success' : 'border-l-destructive',
    },
    {
      key: 'realtime-status',
      label: 'Luồng Realtime',
      value: realtimeStatus?.connected ? 'Đang chạy' : 'Mất kết nối',
      hint: `Đã nhận: ${realtimeStatus?.received || 0} bản ghi quẹt`,
      icon: Activity,
      borderToneClass: realtimeStatus?.connected ? 'border-l-success' : 'border-l-warning',
    },
    {
      key: 'daily-sync',
      label: 'Đồng bộ Full hàng ngày',
      value: dailyStatus?.syncTime || '02:00',
      hint: `Trạng thái: ${dailyStatus?.enabled ? 'Đã bật' : 'Tắt'}`,
      icon: CheckCircle2,
      borderToneClass: 'border-l-info',
    },
  ];

  const deviceDetailRows: DetailRow[] = [
    {
      label: 'Tên thiết bị',
      value: deviceStatus?.device?.name || 'Ronald Jack 9300 Pro Wifi',
    },
    {
      label: 'Địa chỉ IP',
      value: deviceStatus?.device?.ip || '192.168.100.201',
    },
    {
      label: 'Cổng kết nối (Port)',
      value: deviceStatus?.device?.port || 5005,
    },
    {
      label: 'Driver kết nối',
      value: deviceStatus?.driver || 'timmy',
    },
    {
      label: 'Thời gian phản hồi (Timeout)',
      value: `${deviceStatus?.device?.timeout || 8000} ms`,
    },
    {
      label: 'Trạng thái ping TCP',
      value: deviceStatus?.message || (isOnline ? 'Sẵn sàng' : 'Không có phản hồi'),
      valueClassName: isOnline ? 'text-success' : 'text-destructive',
    },
  ];

  const realtimeDetailRows: DetailRow[] = [
    {
      label: 'Bật/Tắt tự động',
      value: realtimeStatus?.enabled ? 'Đang bật' : 'Tắt',
    },
    {
      label: 'Trạng thái socket',
      value: realtimeStatus?.connected ? 'Connected' : 'Disconnected',
      valueClassName: realtimeStatus?.connected ? 'text-success' : 'text-warning',
    },
    {
      label: 'Lần nhận log gần nhất',
      value: realtimeStatus?.lastEventAt
        ? new Date(realtimeStatus.lastEventAt).toLocaleString('vi-VN')
        : '--',
    },
    {
      label: 'Số bản ghi ghi mới',
      value: realtimeStatus?.inserted || 0,
    },
    {
      label: 'Lỗi gần nhất',
      value: realtimeStatus?.lastError || 'Không có lỗi',
      valueClassName: 'text-destructive',
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {!embedded && (
        <PageHeader
          title="Quản lý máy chấm công"
          subtitle={
            readOnly
              ? 'Theo dõi trạng thái kết nối mạng & dịch vụ đồng bộ máy Ronald Jack 9300 Pro Wifi'
              : 'Giám sát kết nối TCP/IP, cấu hình đồng bộ thời gian thực và kéo bản ghi thủ công'
          }
          actions={
            !readOnly ? (
              <Button type="button" onClick={handleSyncNow} disabled={loading}>
                <RefreshCw
                  className={cn('size-4', loading && 'animate-spin')}
                  aria-hidden="true"
                />
                Đồng bộ ngay
              </Button>
            ) : undefined
          }
        />
      )}

      {embedded && !readOnly && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={loadAll} disabled={loading}>
            Làm mới trạng thái
          </Button>
          <Button type="button" size="sm" onClick={handleSyncNow} disabled={loading}>
            <RefreshCw
              className={cn('size-3.5', loading && 'animate-spin')}
              aria-hidden="true"
            />
            Đồng bộ ngay
          </Button>
        </div>
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        {kpiItems.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.key} className={cn('gap-2.5 border-l-4 py-4.5', item.borderToneClass)}>
              <CardContent className="flex flex-col gap-2.5 px-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">{item.label}</div>
                    <div className="mt-1.5 text-2xl font-bold leading-tight text-foreground">
                      {item.value}
                    </div>
                  </div>
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">{item.hint}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Thông tin thiết bị kết nối</CardTitle>
          </CardHeader>
          <CardContent>
            <DetailList rows={deviceDetailRows} />
          </CardContent>
        </Card>

        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              Chi tiết luồng đồng bộ thời gian thực (Realtime)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <DetailList rows={realtimeDetailRows} />
            {!readOnly && (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReconnectRealtime}
                  disabled={loading}
                >
                  <RefreshCw
                    className={cn('size-3.5', loading && 'animate-spin')}
                    aria-hidden="true"
                  />
                  Khởi động lại socket Realtime
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
