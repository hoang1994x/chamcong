import type { ComponentType } from 'react';
import { Calendar, LayoutGrid, Clock, Activity, FileCheck, Zap } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

export type AttendanceTabId =
  | 'daily'
  | 'monthly'
  | 'monthly-hours'
  | 'monthly-ot'
  | 'requests'
  | 'raw-logs';

export interface NavigationTabsProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  allowedTabs?: string[];
}

interface TabDef {
  id: AttendanceTabId;
  label: string;
  icon: ComponentType<{ size?: number | string; className?: string }>;
}

const ALL_TABS: TabDef[] = [
  { id: 'daily', label: 'Bảng Chấm Công Theo Ngày', icon: Calendar },
  { id: 'monthly', label: 'Bảng Ký Hiệu Công Tháng (1 - 31)', icon: LayoutGrid },
  { id: 'monthly-hours', label: 'Bảng Số Giờ Làm Việc Tháng (1 - 31)', icon: Clock },
  { id: 'monthly-ot', label: 'Báo Cáo Tăng Ca Theo Giờ (1 - 31)', icon: Zap },
  { id: 'requests', label: 'Đơn Phê Duyệt (App Request)', icon: FileCheck },
  { id: 'raw-logs', label: 'Nhật Ký Quẹt Thẻ Chi Tiết', icon: Activity },
];

export default function NavigationTabs({
  currentTab,
  onTabChange,
  allowedTabs,
}: NavigationTabsProps) {
  const tabs = allowedTabs ? ALL_TABS.filter((t) => allowedTabs.includes(t.id)) : ALL_TABS;

  if (tabs.length <= 1) return null;

  return (
    <Tabs value={currentTab} onValueChange={onTabChange} className="w-full">
      <TabsList
        variant="line"
        className="h-auto w-full max-w-full justify-start gap-2 overflow-x-auto overflow-y-hidden rounded-none border-b-2 border-border bg-transparent p-0"
      >
        {tabs.map((tab) => {
          const IconComponent = tab.icon;
          return (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className="flex-none gap-2 rounded-t-[10px] rounded-b-none px-5 py-3 text-[0.92rem] font-semibold text-muted-foreground hover:bg-primary/5 hover:text-primary after:bottom-0 after:h-[3px] after:bg-primary group-data-[variant=line]/tabs-list:data-[state=active]:bg-card group-data-[variant=line]/tabs-list:data-[state=active]:text-primary"
            >
              <IconComponent size={18} aria-hidden="true" />
              <span>{tab.label}</span>
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
