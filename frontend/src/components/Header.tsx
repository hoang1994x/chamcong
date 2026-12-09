import { Fingerprint, RefreshCw, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface DeviceStatus {
  online?: boolean;
  message?: string;
  device?: {
    name?: string;
    ip?: string;
    port?: number | string;
  };
}

export interface HeaderProps {
  deviceStatus?: DeviceStatus | null;
  isSyncing?: boolean;
  onSyncNow: () => void;
  onPullHrm?: () => void;
  isPullingHrm?: boolean;
}

export default function Header({
  deviceStatus,
  isSyncing = false,
  onSyncNow,
  onPullHrm,
  isPullingHrm = false,
}: HeaderProps) {
  const isOnline = deviceStatus?.online;

  const badgeToneClass = isOnline
    ? 'border-emerald-500/30 bg-success-soft text-success'
    : deviceStatus
      ? 'border-destructive/30 bg-danger-soft text-destructive'
      : 'border-amber-500/30 bg-warning-soft text-warning';

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-7 py-5 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="flex size-[52px] shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-primary to-blue-500 text-primary-foreground shadow-md shadow-primary/30">
          <Fingerprint size={28} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="font-heading text-[1.35rem] font-extrabold tracking-tight text-foreground">
            Máy chấm công &amp; đồng bộ dữ liệu
          </h1>
          <p className="text-[0.85rem] font-medium text-muted-foreground">
            {deviceStatus?.device?.name || 'Ronald Jack 9300 Pro Wifi'} &bull; TCP/IP{' '}
            {deviceStatus?.device?.ip || '192.168.100.201'}:{deviceStatus?.device?.port || 5005}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        <Badge
          variant="outline"
          className={cn(
            'gap-2 rounded-full px-4 py-2 text-[0.85rem] font-semibold',
            badgeToneClass,
          )}
        >
          <span className="size-2 animate-pulse rounded-full bg-current" aria-hidden="true" />
          <span>
            {isOnline
              ? `Máy Hoạt Động (Port ${deviceStatus?.device?.port || 5005})`
              : deviceStatus
                ? `Mất Kết Nối (${deviceStatus?.message || 'Offline'})`
                : 'Đang kiểm tra máy...'}
          </span>
        </Badge>

        {onPullHrm && (
          <Button
            type="button"
            variant="outline"
            onClick={onPullHrm}
            disabled={isPullingHrm}
            title="Gọi API sang App HRM để cập nhật danh sách nhân viên mới nhất"
          >
            <Users
              size={16}
              className={isPullingHrm ? 'animate-spin' : undefined}
              aria-hidden="true"
            />
            <span>{isPullingHrm ? 'Đang kéo HRM...' : 'Đồng Bộ HRM'}</span>
          </Button>
        )}

        <Button
          type="button"
          onClick={onSyncNow}
          disabled={isSyncing}
          title="Kéo dữ liệu quẹt thẻ mới nhất từ máy Ronald Jack 9300 Pro Wifi"
        >
          <RefreshCw
            size={18}
            className={isSyncing ? 'animate-spin' : undefined}
            aria-hidden="true"
          />
          <span>{isSyncing ? 'Đang Đồng Bộ...' : 'Đồng Bộ Ngay'}</span>
        </Button>
      </div>
    </header>
  );
}
