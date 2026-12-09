import { CheckCircle2, Clock, ShieldCheck, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { SalaryGradeStats, StatusCounts } from './types';

interface Props {
  stats: SalaryGradeStats;
  statusCounts: StatusCounts;
  departmentsCount: number;
  onFilterStatus: (status: string) => void;
}

export function SalaryGradeKpiCards({
  stats,
  statusCounts,
  departmentsCount,
  onFilterStatus,
}: Props) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
      <Card className="gap-1.5 border-l-4 border-l-primary py-4 shadow-xs">
        <CardContent className="px-5">
          <div className="flex items-center justify-between text-[0.82rem] font-semibold text-muted-foreground">
            <span>TỔNG NHÂN SỰ</span>
            <Users className="size-[18px] text-primary" aria-hidden="true" />
          </div>
          <div className="mt-1.5 mb-0.5 text-[1.8rem] leading-tight font-extrabold text-foreground tabular-nums">
            {stats.totalEmp}
          </div>
          <div className="text-xs text-muted-foreground">
            {departmentsCount} phòng ban chức năng
          </div>
        </CardContent>
      </Card>

      <Card
        role="button"
        tabIndex={0}
        onClick={() => onFilterStatus('PENDING_REVIEW')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onFilterStatus('PENDING_REVIEW');
          }
        }}
        title="Bấm để lọc các hồ sơ chưa kiểm tra"
        className="cursor-pointer gap-1.5 border-l-4 border-l-orange-600 py-4 shadow-xs transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CardContent className="px-5">
          <div className="flex items-center justify-between text-[0.82rem] font-semibold text-orange-600">
            <span>CHƯA ĐƯỢC KIỂM TRA</span>
            <Clock className="size-[18px] text-orange-600" aria-hidden="true" />
          </div>
          <div className="mt-1.5 mb-0.5 text-[1.8rem] leading-tight font-extrabold text-orange-600 tabular-nums">
            {stats.pendingReviewEmp}
          </div>
          <div className="text-xs text-orange-600">Chờ Quản lý xác nhận rà soát minh chứng</div>
        </CardContent>
      </Card>

      <Card
        role="button"
        tabIndex={0}
        onClick={() => onFilterStatus('MANAGER_CONFIRMED')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onFilterStatus('MANAGER_CONFIRMED');
          }
        }}
        title="Bấm để lọc các hồ sơ đã kiểm tra"
        className="cursor-pointer gap-1.5 border-l-4 border-l-blue-600 py-4 shadow-xs transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CardContent className="px-5">
          <div className="flex items-center justify-between text-[0.82rem] font-semibold text-blue-600">
            <span>ĐÃ KIỂM TRA (CHỜ DUYỆT)</span>
            <CheckCircle2 className="size-[18px] text-blue-600" aria-hidden="true" />
          </div>
          <div className="mt-1.5 mb-0.5 text-[1.8rem] leading-tight font-extrabold text-blue-600 tabular-nums">
            {statusCounts.MANAGER_CONFIRMED}
          </div>
          <div className="text-xs text-blue-600">Quản lý đã ký xác nhận thực tế</div>
        </CardContent>
      </Card>

      <Card
        role="button"
        tabIndex={0}
        onClick={() => onFilterStatus('HR_APPROVED')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onFilterStatus('HR_APPROVED');
          }
        }}
        title="Bấm để lọc các hồ sơ đã duyệt P2"
        className="cursor-pointer gap-1.5 border-l-4 border-l-success py-4 shadow-xs transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CardContent className="px-5">
          <div className="flex items-center justify-between text-[0.82rem] font-semibold text-success">
            <span>ĐÃ DUYỆT ÁP DỤNG P2</span>
            <ShieldCheck className="size-[18px] text-success" aria-hidden="true" />
          </div>
          <div className="mt-1.5 mb-0.5 text-[1.8rem] leading-tight font-extrabold text-success tabular-nums">
            {stats.approvedEmp}
          </div>
          <div className="text-xs text-success">Đã đồng bộ sang bảng lương BHXH</div>
        </CardContent>
      </Card>
    </div>
  );
}
