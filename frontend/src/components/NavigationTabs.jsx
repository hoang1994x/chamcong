import React from 'react';
import { Calendar, LayoutGrid, Clock, Activity, FileCheck, Zap } from 'lucide-react';

export default function NavigationTabs({ currentTab, onTabChange, allowedTabs }) {
  const allTabs = [
    { id: 'daily', label: 'Bảng Chấm Công Theo Ngày', icon: Calendar },
    { id: 'monthly', label: 'Bảng Ký Hiệu Công Tháng (1 - 31)', icon: LayoutGrid },
    { id: 'monthly-hours', label: 'Bảng Số Giờ Làm Việc Tháng (1 - 31)', icon: Clock },
    { id: 'monthly-ot', label: 'Báo Cáo Tăng Ca Theo Giờ (1 - 31)', icon: Zap },
    { id: 'requests', label: 'Đơn Phê Duyệt (App Request)', icon: FileCheck },
    { id: 'raw-logs', label: 'Nhật Ký Quẹt Thẻ Chi Tiết', icon: Activity },
  ];
  const tabs = allowedTabs ? allTabs.filter((t) => allowedTabs.includes(t.id)) : allTabs;

  if (tabs.length <= 1) return null;

  return (
    <div className="nav-tabs">
      {tabs.map((tab) => {
        const IconComponent = tab.icon;
        return (
          <button
            key={tab.id}
            className={`tab-btn ${currentTab === tab.id ? 'active' : ''}`}
            onClick={() => onTabChange(tab.id)}
          >
            <IconComponent size={18} />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
