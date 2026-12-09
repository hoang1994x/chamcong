import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Info, Lock, Unlock } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import useToast from '../hooks/useToast';
import { apiGet, apiPost, thisMonthStr } from '../api';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Props {
  embedded?: boolean;
}

interface PeriodLockRow {
  monthPeriod: string;
  isLocked: boolean;
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export default function PeriodLockPage({ embedded = false }: Props) {
  const { showToast } = useToast();
  const [selectedMonth, setSelectedMonth] = useState<string>(() => thisMonthStr());
  const [lockedMonths, setLockedMonths] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadLocks = useCallback(async () => {
    try {
      const rows = await apiGet<PeriodLockRow[] | null>('/api/v1/settings/period-locks');
      const locked = (rows || []).filter((r) => r.isLocked).map((r) => r.monthPeriod);
      setLockedMonths(locked);
    } catch (err: unknown) {
      showToast(`Lỗi tải trạng thái chốt công: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    void loadLocks();
  }, [loadLocks]);

  const isLocked = lockedMonths.includes(selectedMonth);

  const handleToggleLock = async () => {
    if (isLocked) {
      if (
        !window.confirm(
          `Bạn có chắc muốn MỞ KHÓA công tháng ${selectedMonth}? Dữ liệu có thể bị tính toán lại khi có lượt quẹt mới.`,
        )
      ) {
        return;
      }
    } else if (
      !window.confirm(
        `Xác nhận KHÓA CÔNG tháng ${selectedMonth}? Sau khi khóa, dữ liệu công tháng này sẽ cố định để chuyển cho kế toán tính lương.`,
      )
    ) {
      return;
    }

    try {
      setLoading(true);
      await apiPost('/api/v1/settings/period-locks', {
        monthPeriod: selectedMonth,
        isLocked: !isLocked,
      });
      showToast(
        isLocked
          ? `Đã mở khóa dữ liệu công tháng ${selectedMonth}`
          : `Đã chốt và khóa công tháng ${selectedMonth} thành công!`,
        isLocked ? 'info' : 'success',
      );
      await loadLocks();
    } catch (err: unknown) {
      showToast(`Lỗi cập nhật chốt công: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {!embedded && (
        <PageHeader
          title="Chốt công tháng"
          subtitle="Khóa dữ liệu chấm công sau khi kiểm tra xong để chuyển bộ phận kế toán tính lương"
        />
      )}

      <Card className="max-w-[650px] gap-4">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Chọn kỳ công cần chốt</CardTitle>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="period-lock-month">Tháng công:</Label>
              <Input
                id="period-lock-month"
                type="month"
                className="w-44"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
              />
            </div>

            <Badge
              variant="outline"
              className={cn(
                'gap-1.5 px-3.5 py-1.5 text-sm font-semibold [&>svg]:size-3.5',
                isLocked
                  ? 'border-success/30 bg-success-soft text-success'
                  : 'border-warning/30 bg-warning-soft text-warning',
              )}
            >
              {isLocked ? <Lock aria-hidden="true" /> : <Unlock aria-hidden="true" />}
              {isLocked ? 'ĐÃ KHÓA CÔNG' : 'ĐANG MỞ (CHO PHÉP TÍNH LẠI)'}
            </Badge>
          </div>

          {isLocked ? (
            <Alert className="border-info/30 border-l-4 border-l-info bg-info-soft text-foreground">
              <Info className="text-info" aria-hidden="true" />
              <AlertTitle className="line-clamp-none font-semibold text-foreground">
                Kỳ công đã được chốt và lưu trữ.
              </AlertTitle>
              <AlertDescription className="text-foreground/90">
                Dữ liệu đã an toàn và sẵn sàng xuất báo cáo Excel cho bảng lương.
              </AlertDescription>
            </Alert>
          ) : (
            <Alert className="border-warning/30 border-l-4 border-l-warning bg-warning-soft text-foreground">
              <AlertTriangle className="text-warning" aria-hidden="true" />
              <AlertTitle className="line-clamp-none font-semibold text-foreground">
                Kỳ công chưa khóa.
              </AlertTitle>
              <AlertDescription className="text-foreground/90">
                Các lượt chấm công mới hoặc đơn từ được duyệt thêm từ App Request sẽ tiếp tục tự động cập nhật vào bảng công tháng này.
              </AlertDescription>
            </Alert>
          )}

          <div>
            <Button
              type="button"
              variant={isLocked ? 'outline' : 'default'}
              onClick={handleToggleLock}
              disabled={loading}
            >
              {isLocked ? (
                <Unlock className="size-4" aria-hidden="true" />
              ) : (
                <Lock className="size-4" aria-hidden="true" />
              )}
              <span>{isLocked ? 'Mở khóa kỳ công' : 'Chốt & Khóa công tháng'}</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
