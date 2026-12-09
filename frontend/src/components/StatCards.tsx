import type { ComponentType } from 'react';
import { Users, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface DailySummary {
  totalEmployees?: number;
  attendedCount?: number;
  absentCount?: number;
  totalPunches?: number;
  attendanceRate?: number;
  [key: string]: any;
}

export interface MonthlySummary {
  totalEmployees?: number;
  totalCompanyWorkHours?: number;
  totalCompanyWorkDays?: number;
  averageHoursPerEmployee?: number;
  averageWorkDays?: number;
  totalCompanyPunches?: number;
  [key: string]: any;
}

export interface StatCardsProps {
  currentTab: string;
  dailyData?: { summary?: DailySummary } | null;
  monthlyData?: { month?: string; summary?: MonthlySummary } | null;
}

type IconTone = 'blue' | 'green' | 'red' | 'amber';
type ValueTone = 'default' | 'green' | 'red' | 'indigo';

interface StatCardItem {
  key: string;
  label: string;
  value: string | number;
  hint: string;
  icon: ComponentType<{ size?: number | string; className?: string }>;
  iconTone: IconTone;
  valueTone: ValueTone;
}

const ICON_TONE_CLASS: Record<IconTone, string> = {
  blue: 'bg-accent text-primary',
  green: 'bg-success-soft text-success',
  red: 'bg-danger-soft text-destructive',
  amber: 'bg-warning-soft text-warning',
};

const VALUE_TONE_CLASS: Record<ValueTone, string> = {
  default: 'text-foreground',
  green: 'text-success',
  red: 'text-destructive',
  indigo: 'text-primary',
};

export default function StatCards({ currentTab, dailyData, monthlyData }: StatCardsProps) {
  const isMonthly =
    (currentTab === 'monthly' || currentTab === 'monthly-hours' || currentTab === 'monthly-ot') &&
    Boolean(monthlyData);

  const items: StatCardItem[] = isMonthly
    ? (() => {
        const summary = monthlyData?.summary || {};
        const isHoursTab = currentTab === 'monthly-hours';
        return [
          {
            key: 'total-emp',
            label: 'Tổng Nhân Sự',
            value: summary.totalEmployees ?? '--',
            hint: 'Toàn bộ nhân sự',
            icon: Users,
            iconTone: 'blue',
            valueTone: 'default',
          },
          {
            key: 'total-work',
            label: isHoursTab ? 'Tổng Giờ Làm Tháng' : 'Tổng Ngày Công Tháng',
            value: isHoursTab
              ? `${summary.totalCompanyWorkHours ?? '--'}h`
              : (summary.totalCompanyWorkDays ?? '--'),
            hint: `Tháng ${monthlyData?.month ?? ''}`,
            icon: CheckCircle2,
            iconTone: 'green',
            valueTone: 'green',
          },
          {
            key: 'avg-work',
            label: isHoursTab ? 'Giờ TB / Nhân Sự' : 'Công Bình Quân',
            value: isHoursTab
              ? `${summary.averageHoursPerEmployee ?? '--'}h`
              : `${summary.averageWorkDays ?? '--'} ngày`,
            hint: 'Bình quân mỗi nhân sự',
            icon: XCircle,
            iconTone: 'amber',
            valueTone: 'indigo',
          },
          {
            key: 'total-punches',
            label: 'Tổng Lần Quẹt Thẻ',
            value: summary.totalCompanyPunches ?? '--',
            hint: 'Ghi nhận trong tháng',
            icon: Clock,
            iconTone: 'blue',
            valueTone: 'indigo',
          },
        ];
      })()
    : (() => {
        const summary = dailyData?.summary || {};
        return [
          {
            key: 'total-emp',
            label: 'Tổng Nhân Sự',
            value: summary.totalEmployees ?? '--',
            hint: 'Toàn bộ nhân sự',
            icon: Users,
            iconTone: 'blue',
            valueTone: 'default',
          },
          {
            key: 'attended',
            label: 'Đã Chấm Hôm Nay',
            value: summary.attendedCount ?? '--',
            hint: `Tỷ lệ: ${summary.attendanceRate ?? 0}%`,
            icon: CheckCircle2,
            iconTone: 'green',
            valueTone: 'green',
          },
          {
            key: 'absent',
            label: 'Chưa Chấm',
            value: summary.absentCount ?? '--',
            hint: 'Chưa ghi nhận quẹt',
            icon: XCircle,
            iconTone: 'red',
            valueTone: 'red',
          },
          {
            key: 'total-punches',
            label: 'Tổng Lần Quẹt Thẻ',
            value: summary.totalPunches ?? '--',
            hint: 'Lượt ghi nhận trong ngày',
            icon: Clock,
            iconTone: 'amber',
            valueTone: 'indigo',
          },
        ];
      })();

  return (
    <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card
            key={item.key}
            className="gap-0 rounded-2xl border-border bg-card py-0 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <CardContent className="flex items-center gap-[18px] px-6 py-[22px]">
              <div
                className={cn(
                  'flex size-[52px] shrink-0 items-center justify-center rounded-[10px]',
                  ICON_TONE_CLASS[item.iconTone],
                )}
              >
                <Icon size={26} aria-hidden="true" />
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="text-[0.82rem] font-semibold tracking-wider text-muted-foreground uppercase">
                  {item.label}
                </span>
                <span
                  className={cn(
                    'text-[1.85rem] leading-[1.2] font-extrabold tabular-nums',
                    VALUE_TONE_CLASS[item.valueTone],
                  )}
                >
                  {item.value}
                </span>
                <span className="mt-0.5 text-[0.8rem] font-medium text-muted-foreground">
                  {item.hint}
                </span>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}
