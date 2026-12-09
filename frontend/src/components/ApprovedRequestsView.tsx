import { useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar,
  Clock,
  DownloadCloud,
  FileCheck,
  Link,
  Palmtree,
  RefreshCw,
  Settings,
  ShieldCheck,
  Star,
  UserCheck,
  UtensilsCrossed,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  getLeaveTypeLabel,
  getWorkConfirmLabel,
} from '../constants/attendanceSymbols';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

export type RequestType =
  | 'LEAVE'
  | 'OT'
  | 'ATTENDANCE_CONFIRM'
  | 'WORK_CONFIRM'
  | 'BUSINESS_TRIP'
  | 'MEAL_CUT';

export interface ApprovedRequest {
  id?: number;
  requestId: string;
  requestType: RequestType | string;
  employeeCode: string;
  machineUserId: number;
  requestDate: string;
  leaveType?: string | null;
  timeRange?: string | null;
  approvedOtHours?: number;
  otRate?: number;
  confirmedCheckIn?: string | null;
  confirmedCheckOut?: string | null;
  approvedBy?: string | null;
  note?: string | null;
  approvedAt?: string | null;
  createdAt?: string;
  employeeName?: string;
  departmentName?: string;
}

export interface PullRequestsParams {
  customUrl?: string;
  customToken?: string;
}

export interface ApprovedRequestsViewProps {
  requests?: ApprovedRequest[];
  isLoading?: boolean;
  month: string;
  onRefresh?: () => void;
  onPullRequests?: (params: PullRequestsParams) => void;
  isPulling?: boolean;
}

type TypeFilterValue =
  | 'ALL'
  | 'WORK_CONFIRM'
  | 'LEAVE'
  | 'OT'
  | 'ATTENDANCE_CONFIRM'
  | 'MEAL_CUT';

interface TypeBadgeConfig {
  label: string;
  icon: LucideIcon;
  className: string;
}

const WORK_CONFIRM_BADGE: TypeBadgeConfig = {
  label: 'Công Tác / CV',
  icon: Briefcase,
  className: 'border-blue-200 bg-blue-100 text-blue-700',
};

const REQUEST_TYPE_BADGE_MAP: Record<string, TypeBadgeConfig> = {
  WORK_CONFIRM: WORK_CONFIRM_BADGE,
  BUSINESS_TRIP: WORK_CONFIRM_BADGE,
  LEAVE: {
    label: 'Nghỉ Phép',
    icon: Palmtree,
    className: 'border-amber-200 bg-warning-soft text-warning',
  },
  OT: {
    label: 'Làm Thêm OT',
    icon: Zap,
    className: 'border-violet-200 bg-violet-100 text-violet-700',
  },
  ATTENDANCE_CONFIRM: {
    label: 'Bù Chấm Công',
    icon: Star,
    className: 'border-sky-200 bg-info-soft text-info',
  },
  MEAL_CUT: {
    label: 'Cắt cơm',
    icon: UtensilsCrossed,
    className: 'border-amber-300 bg-amber-100 text-amber-800',
  },
};

export default function ApprovedRequestsView({
  requests,
  isLoading,
  month,
  onRefresh,
  onPullRequests,
  isPulling,
}: ApprovedRequestsViewProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilterValue>('ALL');
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [customUrl, setCustomUrl] = useState<string>('');
  const [customToken, setCustomToken] = useState<string>('');

  const filteredRequests = useMemo(() => {
    if (!requests) return [];
    if (typeFilter === 'ALL') return requests;
    if (typeFilter === 'WORK_CONFIRM') {
      return requests.filter(
        (r) =>
          r.requestType === 'WORK_CONFIRM' ||
          r.requestType === 'BUSINESS_TRIP',
      );
    }
    return requests.filter((r) => r.requestType === typeFilter);
  }, [requests, typeFilter]);

  const stats = useMemo(() => {
    if (!requests) {
      return {
        total: 0,
        leave: 0,
        otCount: 0,
        otHours: 0,
        confirm: 0,
        workConfirm: 0,
        mealCut: 0,
      };
    }
    let leave = 0;
    let otCount = 0;
    let otHours = 0;
    let confirm = 0;
    let workConfirm = 0;
    let mealCut = 0;
    requests.forEach((r) => {
      if (r.requestType === 'LEAVE') leave += 1;
      else if (r.requestType === 'OT') {
        otCount += 1;
        otHours += Number(r.approvedOtHours || 0);
      } else if (r.requestType === 'ATTENDANCE_CONFIRM') confirm += 1;
      else if (r.requestType === 'MEAL_CUT') mealCut += 1;
      else if (
        r.requestType === 'WORK_CONFIRM' ||
        r.requestType === 'BUSINESS_TRIP'
      ) {
        workConfirm += 1;
      }
    });
    return {
      total: requests.length,
      leave,
      otCount,
      otHours: Math.round(otHours * 10) / 10,
      confirm,
      workConfirm,
      mealCut,
    };
  }, [requests]);

  const renderTypeBadge = (type: string) => {
    const config = REQUEST_TYPE_BADGE_MAP[type];
    if (!config) {
      return <Badge variant="outline">{type}</Badge>;
    }
    const Icon = config.icon;
    return (
      <Badge variant="outline" className={cn('font-semibold', config.className)}>
        <Icon aria-hidden="true" />
        {config.label}
      </Badge>
    );
  };

  const renderDetails = (r: ApprovedRequest): string => {
    if (r.requestType === 'WORK_CONFIRM' || r.requestType === 'BUSINESS_TRIP') {
      return getWorkConfirmLabel(r.leaveType || 'CT', r.timeRange);
    }
    if (r.requestType === 'LEAVE') {
      return getLeaveTypeLabel(r.leaveType, r.timeRange);
    }
    if (r.requestType === 'OT') {
      return `${r.approvedOtHours || 0} giờ làm thêm (Hệ số x${r.otRate || 1.5})`;
    }
    if (r.requestType === 'ATTENDANCE_CONFIRM') {
      return `Giờ vào: ${r.confirmedCheckIn || '--'} | Giờ ra: ${r.confirmedCheckOut || '--'}`;
    }
    if (r.requestType === 'MEAL_CUT') {
      return 'Đề nghị dừng ăn trưa từ DK Request (tự động cập nhật ký hiệu CC vào Bảng công ăn)';
    }
    return '--';
  };

  const handlePullClick = () => {
    if (onPullRequests) {
      onPullRequests({
        customUrl: customUrl.trim() || undefined,
        customToken: customToken.trim() || undefined,
      });
    }
  };

  const kpiItems: Array<{
    label: string;
    value: string | number;
    icon: LucideIcon;
    iconBoxClass: string;
    valueClass: string;
  }> = [
    {
      label: 'Tổng đơn đã duyệt',
      value: stats.total,
      icon: FileCheck,
      iconBoxClass: 'bg-indigo-100 text-indigo-700',
      valueClass: 'text-foreground',
    },
    {
      label: 'Công tác / CV (CT)',
      value: stats.workConfirm,
      icon: Briefcase,
      iconBoxClass: 'bg-blue-100 text-blue-700',
      valueClass: 'text-blue-700',
    },
    {
      label: 'Đơn nghỉ phép',
      value: stats.leave,
      icon: Calendar,
      iconBoxClass: 'bg-warning-soft text-warning',
      valueClass: 'text-warning',
    },
    {
      label: 'Tổng giờ tăng ca OT',
      value: `${stats.otHours}h`,
      icon: Clock,
      iconBoxClass: 'bg-violet-100 text-violet-700',
      valueClass: 'text-violet-700',
    },
    {
      label: 'Xác nhận bù công',
      value: stats.confirm,
      icon: UserCheck,
      iconBoxClass: 'bg-info-soft text-info',
      valueClass: 'text-info',
    },
  ];

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b px-6 py-4 [.border-b]:pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <CardTitle className="text-lg font-bold text-foreground">
            Đơn Từ Đã Phê Duyệt Đồng Bộ Từ App Request (Tháng {month})
          </CardTitle>
          <Badge
            variant="secondary"
            className="bg-accent font-semibold text-primary"
          >
            {filteredRequests.length} đơn
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Nút Chủ động gọi API sang App Request kéo dữ liệu (chỉ hiện với vai trò được phép) */}
          {onPullRequests && (
            <Button
              size="sm"
              onClick={handlePullClick}
              disabled={isPulling}
              className="bg-linear-to-br from-indigo-500 to-primary font-bold shadow-sm shadow-indigo-500/30 hover:from-indigo-600 hover:to-primary/90"
              title="Chủ động gọi API sang App Request để kéo danh sách đơn đã duyệt về"
            >
              <DownloadCloud
                className={cn('size-4', isPulling && 'animate-spin')}
                aria-hidden="true"
              />
              <span>
                {isPulling ? 'Đang kéo dữ liệu...' : 'Kéo Đơn Từ App Request'}
              </span>
            </Button>
          )}

          {/* Type Filter */}
          <Select
            value={typeFilter}
            onValueChange={(value) => setTypeFilter(value as TypeFilterValue)}
          >
            <SelectTrigger
              size="sm"
              className="min-w-[220px] bg-card text-sm"
              aria-label="Lọc theo loại đơn"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">
                Tất cả loại đơn ({requests?.length || 0})
              </SelectItem>
              <SelectItem value="WORK_CONFIRM">
                Công tác / Xác nhận việc ({stats.workConfirm})
              </SelectItem>
              <SelectItem value="LEAVE">Nghỉ phép ({stats.leave})</SelectItem>
              <SelectItem value="OT">
                Làm thêm OT ({stats.otCount})
              </SelectItem>
              <SelectItem value="ATTENDANCE_CONFIRM">
                Bù chấm công ({stats.confirm})
              </SelectItem>
              <SelectItem value="MEAL_CUT">
                Dừng ăn trưa ({stats.mealCut || 0})
              </SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isLoading}
            title="Tải lại danh sách đơn đã lưu trong cơ sở dữ liệu"
          >
            <RefreshCw
              className={cn('size-3.5', isLoading && 'animate-spin')}
              aria-hidden="true"
            />
            <span>Làm mới</span>
          </Button>

          {onPullRequests && (
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setShowConfigModal(true)}
              title="Cài đặt địa chỉ API App Request"
              aria-label="Cài đặt địa chỉ API App Request"
            >
              <Settings className="size-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </CardHeader>

      {/* Mini KPI row for requests */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3 border-b bg-muted px-6 py-4">
        {kpiItems.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex items-center gap-2.5">
              <div
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-lg',
                  item.iconBoxClass,
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {item.label}
                </div>
                <div
                  className={cn(
                    'text-lg leading-tight font-bold',
                    item.valueClass,
                  )}
                >
                  {item.value}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Table>
        <TableHeader className="bg-muted">
          <TableRow className="hover:bg-muted">
            <TableHead className="w-[50px] px-4 py-3 text-center font-semibold text-muted-foreground">
              STT
            </TableHead>
            <TableHead className="w-[110px] px-4 py-3 font-semibold text-muted-foreground">
              Mã Đơn
            </TableHead>
            <TableHead className="w-[150px] px-4 py-3 font-semibold text-muted-foreground">
              Loại Đề Xuất
            </TableHead>
            <TableHead className="w-[90px] px-4 py-3 font-semibold text-muted-foreground">
              Mã NV
            </TableHead>
            <TableHead className="px-4 py-3 font-semibold text-muted-foreground">
              Họ và Tên
            </TableHead>
            <TableHead className="px-4 py-3 font-semibold text-muted-foreground">
              Phòng Ban
            </TableHead>
            <TableHead className="w-[110px] px-4 py-3 font-semibold text-muted-foreground">
              Ngày Áp Dụng
            </TableHead>
            <TableHead className="min-w-[220px] px-4 py-3 font-semibold text-muted-foreground">
              Nội Dung Chi Tiết Được Duyệt
            </TableHead>
            <TableHead className="w-[120px] px-4 py-3 font-semibold text-muted-foreground">
              Người Duyệt
            </TableHead>
            <TableHead className="w-[140px] px-4 py-3 font-semibold text-muted-foreground">
              Thời Gian Duyệt
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={10}
                className="py-8 text-center text-muted-foreground"
              >
                Đang tải danh sách đơn từ đã duyệt...
              </TableCell>
            </TableRow>
          ) : filteredRequests.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={10}
                className="py-8 text-center text-muted-foreground"
              >
                <div>Chưa có đơn từ nào trong tháng này.</div>
                <div className="mt-2">
                  <Button
                    size="sm"
                    onClick={handlePullClick}
                    disabled={isPulling}
                  >
                    <DownloadCloud className="size-3.5" aria-hidden="true" />
                    <span>Bấm vào đây để Kéo đơn từ App Request</span>
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            filteredRequests.map((r, idx) => (
              <TableRow key={r.requestId || idx}>
                <TableCell className="px-4 py-3.5 text-center font-medium text-muted-foreground">
                  {idx + 1}
                </TableCell>
                <TableCell className="px-4 py-3.5">
                  <code className="font-mono text-xs">{r.requestId}</code>
                </TableCell>
                <TableCell className="px-4 py-3.5">
                  {renderTypeBadge(r.requestType)}
                </TableCell>
                <TableCell className="px-4 py-3.5 font-semibold">
                  {r.employeeCode}
                </TableCell>
                <TableCell className="px-4 py-3.5 font-semibold">
                  {r.employeeName || `Mã máy ${r.machineUserId}`}
                </TableCell>
                <TableCell className="px-4 py-3.5 text-sm text-muted-foreground">
                  {r.departmentName || '--'}
                </TableCell>
                <TableCell className="px-4 py-3.5 font-semibold text-primary">
                  {String(r.requestDate).slice(0, 10)}
                </TableCell>
                <TableCell className="px-4 py-3.5 whitespace-normal">
                  <div className="font-semibold text-foreground">
                    {renderDetails(r)}
                  </div>
                  {r.note && (
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      Lý do: {r.note}
                    </div>
                  )}
                </TableCell>
                <TableCell className="px-4 py-3.5">
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    {r.approvedBy || 'Quản lý'}
                  </span>
                </TableCell>
                <TableCell className="px-4 py-3.5 text-xs text-muted-foreground">
                  {r.approvedAt
                    ? r.approvedAt.slice(0, 16).replace('T', ' ')
                    : String(r.createdAt || '').slice(0, 16)}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {/* Modal Cấu hình kết nối App Request */}
      <Dialog open={showConfigModal} onOpenChange={setShowConfigModal}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link className="size-4.5" aria-hidden="true" />
              <span>Cấu Hình API App Request (Kéo Dữ Liệu)</span>
            </DialogTitle>
            <DialogDescription className="leading-relaxed">
              Hệ thống Chấm Công sẽ chủ động gọi HTTP GET sang App Request để
              kéo các đơn xin nghỉ, tăng ca và xác nhận công tác đã duyệt về đối
              soát tự động.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-1">
            <div className="grid gap-1.5">
              <Label htmlFor="app-request-base-url">
                Địa chỉ API App Request (Base URL):
              </Label>
              <Input
                id="app-request-base-url"
                type="text"
                placeholder="Ví dụ: http://192.168.1.100:5000/api/v1"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Nếu để trống, hệ thống sẽ sử dụng{' '}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
                  REQUEST_APP_API_BASE_URL
                </code>{' '}
                trong file{' '}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
                  .env
                </code>
                .
              </p>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="app-request-token">
                API Token / Khóa xác thực (Nếu có):
              </Label>
              <Input
                id="app-request-token"
                type="password"
                placeholder="Bearer token hoặc API Key"
                value={customToken}
                onChange={(e) => setCustomToken(e.target.value)}
              />
            </div>

            <div className="rounded-md border border-border bg-muted p-3 text-xs text-muted-foreground">
              <strong className="font-semibold text-foreground">
                Quy chuẩn API trả về từ App Request:
              </strong>
              <pre className="mt-1.5 overflow-x-auto rounded border border-border bg-card p-2 font-mono text-xs text-foreground">
                {`GET /requests/approved?month=YYYY-MM
Response: [
  {
    "requestId": "REQ-01",
    "type": "LEAVE" | "OT" | "WORK_CONFIRM",
    "employeeCode": "0493",
    "machineUserId": 171,
    "date": "2026-10-25",
    "details": { ... }
  }
]`}
              </pre>
            </div>
          </div>

          <DialogFooter className="border-t pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowConfigModal(false)}
            >
              Đóng
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setShowConfigModal(false);
                handlePullClick();
              }}
            >
              <DownloadCloud className="size-3.5" aria-hidden="true" />
              <span>Lưu & Kéo Dữ Liệu Ngay</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
