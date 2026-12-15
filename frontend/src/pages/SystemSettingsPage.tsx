import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronRight, Plus, RefreshCw, Settings } from 'lucide-react';
import SalaryModeTab from '../components/SalaryModeTab';
import { ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import useToast from '../hooks/useToast';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import DailyShiftPlanPage from './DailyShiftPlanPage';
import DeviceManagerPage from './DeviceManagerPage';
import PeriodLockPage from './PeriodLockPage';
import SalaryGradeP2Page from './SalaryGradeP2Page';
import SettingsPage from './SettingsPage';
import AccountsTab from './system-settings/AccountsTab';
import { useAccountsManager } from './system-settings/useAccountsManager';
import { SETTING_GROUPS } from './system-settings/config';
import PayslipAccessTab from './system-settings/PayslipAccessTab';
import PermissionsTab from './system-settings/PermissionsTab';
import type { SettingItem, SettingTabId } from './system-settings/types';

export default function SystemSettingsPage() {
  const { user, rolesMap, roleList, rbacModules, refreshRoles, hasPermission } = useAuth();
  const role = user?.role;
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // Tab ban đầu lấy từ query param ?tab=... hoặc mặc định là 'shifts'
  const currentTab = searchParams.get('tab') || 'shifts';

  const getSettingModuleKey = useCallback((id: SettingTabId): string => {
    if (id === 'permissions') return 'settings.permissions';
    if (id === 'accounts') return 'settings.accounts';
    return `settings.${id.replace(/-/g, '_')}`;
  }, []);

  const canViewSettingTab = useCallback(
    (item: SettingItem): boolean => {
      if (!role || role === 'admin') return true;
      const subKey = getSettingModuleKey(item.id);
      if (rolesMap?.[role]?.permissions?.[subKey]) {
        return hasPermission(subKey, 'view');
      }
      return item.roles.includes(role);
    },
    [role, rolesMap, hasPermission, getSettingModuleKey],
  );

  // Tìm tab hiện tại hợp lệ với quyền của user
  const activeItem = useMemo<SettingItem>(() => {
    const allowedItems: SettingItem[] = [];
    for (const group of SETTING_GROUPS) {
      for (const item of group.items) {
        if (canViewSettingTab(item)) {
          allowedItems.push(item);
        }
      }
    }
    const found = allowedItems.find((i) => i.id === currentTab);
    return found || allowedItems[0] || SETTING_GROUPS[0].items[0];
  }, [currentTab, canViewSettingTab]);

  const effectiveTab: SettingTabId = activeItem.id;
  const activeSubKey = getSettingModuleKey(effectiveTab);
  const canEditActiveTab =
    role === 'admin' ||
    hasPermission(activeSubKey, 'edit') ||
    hasPermission(activeSubKey, 'create') ||
    hasPermission(activeSubKey, 'approve');
  const canCreateAccounts = role === 'admin' || hasPermission('settings.accounts', 'create');

  const handleSelectTab = (tabId: SettingTabId) => {
    setSearchParams({ tab: tabId });
  };

  const accountsManager = useAccountsManager({
    active: effectiveTab === 'accounts',
    rolesMap,
    showToast,
  });

  const IconActive = activeItem.icon;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {/* Header trang Cài đặt & Cấu hình hệ thống */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground shadow-xs">
            <Settings className="size-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="font-heading text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
              Cài đặt &amp; Cấu hình hệ thống
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Trung tâm quản trị tập trung: Ca làm việc, Lương khoán SP, Ngạch lương P1, Từ điển năng lực, Thiết bị &amp; Phân quyền
            </p>
          </div>
        </div>

        {/* Quick Role Pill */}
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold',
              role === 'admin'
                ? 'border-warning/30 bg-warning-soft text-warning'
                : 'border-success/30 bg-success-soft text-success',
            )}
          >
            Đang quản trị:{' '}
            {(role && (rolesMap?.[role]?.label || ROLES[role]?.label || role)) || '—'}
          </Badge>
        </div>
      </div>

      {/* Main 2-Column Split Layout */}
      <div className="flex flex-col items-start gap-5 lg:flex-row">
        {/* CỘT TRÁI: Vertical Sub-Navigation Menu */}
        <Card className="w-full shrink-0 gap-0 py-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-110px)] lg:w-[280px] lg:overflow-y-auto">
          <CardContent className="flex flex-col gap-4 px-2.5">
            {SETTING_GROUPS.map((group) => {
              const permittedItems = group.items.filter((item) => canViewSettingTab(item));
              if (permittedItems.length === 0) return null;

              return (
                <div key={group.id}>
                  <div className="px-3 py-1.5 text-[11px] font-extrabold tracking-wider text-muted-foreground uppercase">
                    {group.title}
                  </div>

                  <div className="flex flex-col gap-0.5">
                    {permittedItems.map((item) => {
                      const Icon = item.icon;
                      const isCurrent = effectiveTab === item.id;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectTab(item.id)}
                          className={cn(
                            'flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                            isCurrent
                              ? 'bg-accent font-bold text-accent-foreground'
                              : 'font-medium text-foreground/80 hover:bg-muted hover:text-foreground',
                          )}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon
                              className={cn(
                                'size-4 shrink-0',
                                isCurrent ? 'text-accent-foreground' : 'text-muted-foreground',
                              )}
                              aria-hidden="true"
                            />
                            <span>{item.label}</span>
                          </span>
                          {isCurrent && (
                            <ChevronRight
                              className="size-4 shrink-0 text-accent-foreground"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* CỘT PHẢI: Main Content Work Area */}
        <Card className="min-h-[calc(100vh-110px)] w-full min-w-0 flex-1 gap-0 overflow-x-hidden py-5 sm:py-6">
          <CardContent className="flex flex-col gap-5 px-5 sm:px-6">
            {/* Header của Tab đang chọn */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="flex size-9.5 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <IconActive className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-foreground">{activeItem.label}</h2>
                    {!canEditActiveTab && (
                      <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 text-[11px]">
                        Chế độ Chỉ xem (Read-only)
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                    {activeItem.desc}
                  </p>
                </div>
              </div>

              {/* Quick action buttons per tab */}
              {effectiveTab === 'accounts' && canCreateAccounts && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={accountsManager.handleSyncAccountsFromEmployees}
                    disabled={accountsManager.isSyncingAccs}
                  >
                    <RefreshCw
                      className={cn(
                        'size-4',
                        accountsManager.isSyncingAccs && 'animate-spin',
                      )}
                      aria-hidden="true"
                    />
                    {accountsManager.isSyncingAccs
                      ? 'Đang đồng bộ...'
                      : 'Tạo TK từ DS Nhân viên'}
                  </Button>
                  <Button type="button" size="sm" onClick={accountsManager.openCreateModal}>
                    <Plus className="size-4" aria-hidden="true" /> Thêm tài khoản
                  </Button>
                </div>
              )}
            </div>

            {/* NỘI DUNG TỪNG TAB */}

            {/* 0. Tab Phân ca & Điều động bộ phận */}
            {effectiveTab === 'assignments' && <DailyShiftPlanPage embedded={true} />}

            {/* 1. Nhóm Chấm công & Ca & Thuế (Tích hợp từ SettingsPage) */}
            {(effectiveTab === 'shifts' ||
              effectiveTab === 'general' ||
              effectiveTab === 'holidays' ||
              effectiveTab === 'locations' ||
              effectiveTab === 'tax-policy' ||
              effectiveTab === 'salaries') && <SettingsPage embeddedTab={effectiveTab} />}

            {/* 2. Nhóm Lương Khoán & Năng Lực (Tích hợp từ SalaryGradeP2Page) */}
            {effectiveTab === 'salary-mode' && <SalaryModeTab />}

            {(effectiveTab === 'piecework' ||
              effectiveTab === 'grades' ||
              effectiveTab === 'positions' ||
              effectiveTab === 'dictionary') && (
              <SalaryGradeP2Page embeddedTab={effectiveTab} />
            )}

            {/* 2.5. Tab Mở/Khóa xem Phiếu Lương (Chỉ Admin) */}
            {effectiveTab === 'payslip-access' && (
              <PayslipAccessTab role={role} showToast={showToast} />
            )}

            {/* 3. Tab Thiết bị Máy Chấm Công */}
            {effectiveTab === 'devices' && <DeviceManagerPage embedded={true} />}

            {/* 4. Tab Chốt kỳ công */}
            {effectiveTab === 'period-lock' && <PeriodLockPage embedded={true} />}

            {/* 5. Tab Người dùng & Tài khoản */}
            {effectiveTab === 'accounts' && (
              <AccountsTab
                manager={accountsManager}
                currentUserRole={role}
                rolesMap={rolesMap}
                roleList={roleList}
              />
            )}

            {/* 6. Tab Quản lý Vai trò & Ma trận Phân quyền chi tiết */}
            {effectiveTab === 'permissions' && (
              <PermissionsTab
                currentUserRole={role}
                roleList={roleList}
                rbacModules={rbacModules}
                refreshRoles={refreshRoles}
                hasPermission={hasPermission}
                showToast={showToast}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
