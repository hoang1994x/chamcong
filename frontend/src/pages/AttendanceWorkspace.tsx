import { useCallback, useEffect, useMemo, useState } from 'react';
import Header, { type DeviceStatus } from '../components/Header';
import StatCards, { type DailySummary, type MonthlySummary } from '../components/StatCards';
import NavigationTabs, { type AttendanceTabId } from '../components/NavigationTabs';
import Toolbar from '../components/Toolbar';
import DailyTableView, { type DailyAttendanceRecord } from '../components/DailyTableView';
import MonthlyMatrixView, {
  type MonthlyAttendanceRecord,
  type MonthlyDayMeta,
  type MonthlyEmployeeDaySummary,
} from '../components/MonthlyMatrixView';
import MonthlyHoursView, {
  type MonthlyHoursDaySummary,
  type MonthlyHoursRecord,
  type MonthlyHoursSummary,
} from '../components/MonthlyHoursView';
import MonthlyOtView, {
  type MonthlyOtDaySummary,
  type MonthlyOtEmployeeRecord,
  type OtLockInfo,
} from '../components/MonthlyOtView';
import ApprovedRequestsView, {
  type ApprovedRequest,
  type PullRequestsParams,
} from '../components/ApprovedRequestsView';
import RawLogsView, { type RawLogItem } from '../components/RawLogsView';
import PunchModal, { type PunchModalData } from '../components/PunchModal';
import useToast from '../hooks/useToast';
import { useAuth } from '../context/AuthContext';

export type WorkspaceTabId = AttendanceTabId | (string & {});

export interface AttendanceWorkspaceProps {
  allowedTabs?: WorkspaceTabId[];
  scopeDepartment?: string | null;
  scopeDepartments?: string[] | null;
  scopeMachineUserId?: number | string | null;
  canManageDevice?: boolean;
  canPullRequests?: boolean;
  canExport?: boolean;
}

interface DailyDataResponse {
  date?: string;
  departments?: string[];
  records: DailyAttendanceRecord[];
  summary?: DailySummary;
  [key: string]: any;
}

type MonthlyWorkspaceDaySummary = MonthlyEmployeeDaySummary &
  MonthlyHoursDaySummary &
  MonthlyOtDaySummary;

interface MonthlyWorkspaceRecord
  extends Omit<MonthlyAttendanceRecord, 'days'>,
    Omit<MonthlyHoursRecord, 'days'>,
    Omit<MonthlyOtEmployeeRecord, 'days' | 'departmentName' | 'totalApprovedOtHours'> {
  days: Record<number, MonthlyWorkspaceDaySummary>;
}

interface MonthlyWorkspaceData {
  month: string;
  daysInMonth: number;
  daysMeta: MonthlyDayMeta[];
  departments?: string[];
  otLocks?: Record<string, OtLockInfo>;
  summary?: MonthlySummary & MonthlyHoursSummary;
  records: MonthlyWorkspaceRecord[];
  [key: string]: any;
}

interface SyncDeviceResponse {
  fetched?: number;
  inserted?: number;
  skipped?: number;
  message?: string;
}

interface PullSyncResponse {
  success?: boolean;
  message?: string;
}

interface RawLogsResponse {
  data?: RawLogItem[];
}

const DEFAULT_ALLOWED_TABS: AttendanceTabId[] = [
  'daily',
  'monthly',
  'monthly-hours',
  'requests',
  'raw-logs',
];

const TAB_PERM_MAP: Record<string, string> = {
  daily: 'attendance_board.daily',
  monthly: 'attendance_board.monthly',
  'monthly-hours': 'attendance_board.monthly_hours',
  'monthly-ot': 'attendance_board.monthly_ot',
};

function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getThisMonthStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Không gian làm việc chấm công, dùng lại cho nhiều vai trò.
 * - allowedTabs: các tab được phép hiển thị
 * - scopeDepartment: khóa dữ liệu theo 1 phòng ban (Quản lý)
 * - scopeMachineUserId: khóa dữ liệu theo 1 nhân viên (Nhân viên xem đơn của mình)
 * - canManageDevice: hiện các nút đồng bộ máy / HRM
 * - canPullRequests: hiện nút kéo đơn từ App Request
 * - canExport: hiện nút xuất Excel
 *
 * ⚠️ Lọc phạm vi hiện đang làm ở phía giao diện; khi có đăng nhập chung sẽ chuyển xuống backend.
 */
export default function AttendanceWorkspace({
  allowedTabs = DEFAULT_ALLOWED_TABS,
  scopeDepartment = null,
  scopeDepartments = null,
  scopeMachineUserId = null,
  canManageDevice = false,
  canPullRequests = false,
  canExport = true,
}: AttendanceWorkspaceProps) {
  const { user, hasPermission } = useAuth();
  const { showToast } = useToast();
  const role = user?.role;

  const effectiveAllowedTabs = useMemo<WorkspaceTabId[]>(() => {
    const filtered = allowedTabs.filter((t) => {
      const modKey = TAB_PERM_MAP[t];
      return modKey ? hasPermission(modKey, 'view') : true;
    });
    return filtered.length > 0 ? filtered : allowedTabs;
  }, [allowedTabs, hasPermission]);

  const canEditOt =
    hasPermission('attendance_board.monthly_ot', 'edit') ||
    Boolean(role && ['admin', 'director', 'manager'].includes(role));
  const canLockOt =
    hasPermission('attendance_board.monthly_ot', 'approve') ||
    Boolean(role && ['admin', 'director', 'manager'].includes(role));
  const canUnlockOt = Boolean(role && ['admin', 'director'].includes(role));

  // State
  const [currentTab, setCurrentTab] = useState<string>(effectiveAllowedTabs[0] ?? 'daily');
  useEffect(() => {
    if (!effectiveAllowedTabs.includes(currentTab) && effectiveAllowedTabs.length > 0) {
      setCurrentTab(effectiveAllowedTabs[0]);
    }
  }, [effectiveAllowedTabs, currentTab]);

  const [selectedDate, setSelectedDate] = useState<string>(getTodayStr);
  const [selectedMonth, setSelectedMonth] = useState<string>(getThisMonthStr);

  const effectiveScopeDepts = useMemo<string[] | null>(() => {
    if (Array.isArray(scopeDepartments) && scopeDepartments.length > 0) return scopeDepartments;
    if (scopeDepartment) return [scopeDepartment];
    return null;
  }, [scopeDepartments, scopeDepartment]);

  const singleScopeDept = effectiveScopeDepts?.length === 1 ? effectiveScopeDepts[0] : null;
  const scopeDeptSet = useMemo<Set<string> | null>(
    () =>
      effectiveScopeDepts
        ? new Set(effectiveScopeDepts.map((d) => String(d || '').trim().toLowerCase()))
        : null,
    [effectiveScopeDepts],
  );

  const [selectedDept, setSelectedDept] = useState<string>(singleScopeDept || '');
  useEffect(() => {
    if (singleScopeDept) {
      setSelectedDept(singleScopeDept);
    } else if (scopeDeptSet && selectedDept && !scopeDeptSet.has(selectedDept.trim().toLowerCase())) {
      setSelectedDept('');
    }
  }, [singleScopeDept, scopeDeptSet, selectedDept]);

  const [searchQuery, setSearchQuery] = useState<string>('');

  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isPullingRequests, setIsPullingRequests] = useState<boolean>(false);
  const [isPullingHrm, setIsPullingHrm] = useState<boolean>(false);

  const [dailyData, setDailyData] = useState<DailyDataResponse | null>(null);
  const [monthlyData, setMonthlyData] = useState<MonthlyWorkspaceData | null>(null);
  const [rawLogs, setRawLogs] = useState<RawLogItem[]>([]);
  const [approvedRequests, setApprovedRequests] = useState<ApprovedRequest[]>([]);

  const [isLoadingDaily, setIsLoadingDaily] = useState<boolean>(false);
  const [isLoadingMonthly, setIsLoadingMonthly] = useState<boolean>(false);
  const [isLoadingRaw, setIsLoadingRaw] = useState<boolean>(false);
  const [isLoadingRequests, setIsLoadingRequests] = useState<boolean>(false);

  const [modalData, setModalData] = useState<PunchModalData | null>(null);

  // Fetch device status
  const checkDeviceStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/devices/status');
      const data = (await res.json()) as DeviceStatus;
      setDeviceStatus(data);
    } catch {
      setDeviceStatus({ online: false, message: 'Lỗi kiểm tra' });
    }
  }, []);

  // Fetch daily data
  const loadDailyData = useCallback(
    async (date: string) => {
      try {
        setIsLoadingDaily(true);
        const res = await fetch(`/api/v1/attendance-records/daily-summary?date=${date}`);
        if (!res.ok) throw new Error('Không thể tải dữ liệu ngày');
        const data = (await res.json()) as DailyDataResponse;
        setDailyData(data);
      } catch (err: unknown) {
        showToast(`Lỗi tải dữ liệu ngày: ${getErrorMessage(err)}`, 'error');
      } finally {
        setIsLoadingDaily(false);
      }
    },
    [showToast],
  );

  // Fetch monthly data
  const loadMonthlyData = useCallback(
    async (month: string) => {
      try {
        setIsLoadingMonthly(true);
        const res = await fetch(`/api/v1/attendance-records/monthly-summary?month=${month}`);
        if (!res.ok) throw new Error('Không thể tải dữ liệu tháng');
        const data = (await res.json()) as MonthlyWorkspaceData;
        setMonthlyData(data);
      } catch (err: unknown) {
        showToast(`Lỗi tải dữ liệu tháng: ${getErrorMessage(err)}`, 'error');
      } finally {
        setIsLoadingMonthly(false);
      }
    },
    [showToast],
  );

  // Fetch approved requests
  const loadApprovedRequests = useCallback(
    async (month: string) => {
      try {
        setIsLoadingRequests(true);
        const res = await fetch(`/api/v1/attendance-requests/approved?month=${month}`);
        if (!res.ok) throw new Error('Không thể tải danh sách đơn từ');
        const data = (await res.json()) as ApprovedRequest[] | null;
        setApprovedRequests(data || []);
      } catch (err: unknown) {
        showToast(`Lỗi tải đơn từ: ${getErrorMessage(err)}`, 'error');
      } finally {
        setIsLoadingRequests(false);
      }
    },
    [showToast],
  );

  // Fetch raw logs
  const loadRawLogs = useCallback(
    async (date: string) => {
      try {
        setIsLoadingRaw(true);
        let url = '/api/v1/attendance-records?limit=500';
        if (date) {
          url += `&from=${date} 00:00:00&to=${date} 23:59:59`;
        }
        const res = await fetch(url);
        if (!res.ok) throw new Error('Không thể tải nhật ký');
        const result = (await res.json()) as RawLogsResponse;
        setRawLogs(result.data || []);
      } catch (err: unknown) {
        showToast(`Lỗi tải nhật ký: ${getErrorMessage(err)}`, 'error');
      } finally {
        setIsLoadingRaw(false);
      }
    },
    [showToast],
  );

  // Initial load
  useEffect(() => {
    if (canManageDevice) void checkDeviceStatus();
    const initialTab = allowedTabs[0];
    if (initialTab === 'daily') void loadDailyData(selectedDate);
    else if (
      initialTab === 'monthly' ||
      initialTab === 'monthly-hours' ||
      initialTab === 'monthly-ot'
    ) {
      void loadMonthlyData(selectedMonth);
    } else if (initialTab === 'requests') void loadApprovedRequests(selectedMonth);
    else if (initialTab === 'raw-logs') void loadRawLogs(selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tab switch effect
  const handleTabChange = (tab: string) => {
    setCurrentTab(tab);
    if (tab === 'daily' && !dailyData) {
      void loadDailyData(selectedDate);
    } else if (
      (tab === 'monthly' || tab === 'monthly-hours' || tab === 'monthly-ot') &&
      !monthlyData
    ) {
      void loadMonthlyData(selectedMonth);
    } else if (tab === 'requests') {
      void loadApprovedRequests(selectedMonth);
    } else if (tab === 'raw-logs') {
      void loadRawLogs(selectedDate);
    }
  };

  // Date/Month change handlers
  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    if (currentTab === 'daily') {
      void loadDailyData(date);
    } else if (currentTab === 'raw-logs') {
      void loadRawLogs(date);
    }
  };

  const handleMonthChange = (month: string) => {
    setSelectedMonth(month);
    void loadMonthlyData(month);
    if (currentTab === 'requests') {
      void loadApprovedRequests(month);
    }
  };

  // Sync action
  const handleSyncNow = async () => {
    if (isSyncing) return;
    try {
      setIsSyncing(true);
      showToast('Đang kết nối Ronald Jack 9300 Pro và kéo dữ liệu...', 'info');

      const res = await fetch('/api/v1/devices/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const result = (await res.json()) as SyncDeviceResponse;

      if (res.ok) {
        showToast(
          `Đồng bộ thành công! Lấy ${result.fetched || 0} bản ghi (Ghi mới: ${result.inserted || 0}, Bỏ qua: ${result.skipped || 0})`,
          'success',
        );
        void checkDeviceStatus();
        if (currentTab === 'daily') void loadDailyData(selectedDate);
        if (currentTab === 'monthly' || currentTab === 'monthly-hours') {
          void loadMonthlyData(selectedMonth);
        }
        if (currentTab === 'requests') void loadApprovedRequests(selectedMonth);
        if (currentTab === 'raw-logs') void loadRawLogs(selectedDate);
      } else {
        throw new Error(result.message || 'Lỗi đồng bộ');
      }
    } catch (err: unknown) {
      showToast(`Đồng bộ thất bại: ${getErrorMessage(err)}`, 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Kéo đơn từ App Request
  const handlePullRequests = async (params?: PullRequestsParams) => {
    if (isPullingRequests) return;
    try {
      setIsPullingRequests(true);
      showToast(
        `Đang gọi API sang App Request để kéo danh sách đơn đã duyệt (Tháng ${selectedMonth})...`,
        'info',
      );

      const res = await fetch(`/api/v1/attendance-requests/pull-sync?month=${selectedMonth}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params || {}),
      });
      const result = (await res.json()) as PullSyncResponse;

      if (result.success) {
        showToast(result.message || 'Kéo đơn từ App Request thành công!', 'success');
        void loadApprovedRequests(selectedMonth);
        void loadMonthlyData(selectedMonth);
        if (currentTab === 'daily') void loadDailyData(selectedDate);
      } else {
        showToast(result.message || 'Lỗi kéo đơn từ App Request', 'error');
      }
    } catch (err: unknown) {
      showToast(`Lỗi gọi API sang App Request: ${getErrorMessage(err)}`, 'error');
    } finally {
      setIsPullingRequests(false);
    }
  };

  // Kéo nhân sự từ App HRM
  const handlePullHrm = async (params?: Record<string, unknown>) => {
    if (isPullingHrm) return;
    try {
      setIsPullingHrm(true);
      showToast('Đang gọi API sang App HRM để kéo danh sách nhân sự mới...', 'info');

      const res = await fetch('/api/v1/hrm/pull-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params || {}),
      });
      const result = (await res.json()) as PullSyncResponse;

      if (result.success) {
        showToast(result.message || 'Đồng bộ nhân sự từ HRM thành công!', 'success');
        void loadDailyData(selectedDate);
        void loadMonthlyData(selectedMonth);
      } else {
        showToast(result.message || 'Lỗi đồng bộ từ HRM', 'error');
      }
    } catch (err: unknown) {
      showToast(`Lỗi gọi API sang App HRM: ${getErrorMessage(err)}`, 'error');
    } finally {
      setIsPullingHrm(false);
    }
  };

  // Export Excel (kèm bộ lọc phòng ban và từ khóa tìm kiếm đang chọn)
  const handleExportExcel = () => {
    const effectiveDept = scopeDepartment || selectedDept;
    const params = new URLSearchParams();
    if (effectiveDept) params.set('department', effectiveDept);
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    const deptNote = effectiveDept ? ` (Phòng: ${effectiveDept})` : '';

    if (currentTab === 'monthly-ot') {
      params.set('month', selectedMonth);
      const url = `/api/v1/attendance-records/export/monthly-ot?${params.toString()}`;
      showToast(`Đang tải file Excel báo cáo tăng ca tháng ${selectedMonth}${deptNote}...`, 'info');
      window.location.href = url;
    } else if (currentTab === 'monthly-hours') {
      params.set('month', selectedMonth);
      const url = `/api/v1/attendance-records/export/monthly-hours?${params.toString()}`;
      showToast(
        `Đang tải file Excel bảng số giờ làm việc tháng ${selectedMonth}${deptNote}...`,
        'info',
      );
      window.location.href = url;
    } else if (currentTab === 'monthly') {
      params.set('month', selectedMonth);
      const url = `/api/v1/attendance-records/export/monthly?${params.toString()}`;
      showToast(`Đang tải file Excel bảng công tháng ${selectedMonth}${deptNote}...`, 'info');
      window.location.href = url;
    } else {
      params.set('date', selectedDate);
      const url = `/api/v1/attendance-records/export/daily?${params.toString()}`;
      showToast(`Đang tải file Excel chấm công ngày ${selectedDate}${deptNote}...`, 'info');
      window.location.href = url;
    }
  };

  // Open detail modal
  const handleOpenModal = (
    empName: string,
    empCode: string,
    date: string,
    punchTimes: string[],
  ) => {
    setModalData({ empName, empCode, date, punchTimes });
  };

  const handleCloseModal = () => {
    setModalData(null);
  };

  // Departments list across all available data
  const departments = useMemo<string[]>(() => {
    if (effectiveScopeDepts) return effectiveScopeDepts;
    if (dailyData?.departments?.length) return dailyData.departments;
    if (monthlyData?.departments?.length) return monthlyData.departments;
    const depts = new Set<string>();
    rawLogs.forEach((l) => {
      if (l.departmentName && l.departmentName.trim() !== '') {
        depts.add(l.departmentName);
      }
    });
    return Array.from(depts).sort();
  }, [dailyData, monthlyData, rawLogs, effectiveScopeDepts]);

  // Phạm vi theo nhân viên & phòng ban (bao gồm kiêm nhiệm)
  const matchUser = useCallback(
    (item: { machineUserId?: number | string | null }) =>
      !scopeMachineUserId || Number(item.machineUserId) === Number(scopeMachineUserId),
    [scopeMachineUserId],
  );
  const matchScopeDept = useCallback(
    (item: { departmentName?: string | null }) =>
      !scopeDeptSet ||
      scopeDeptSet.has(String(item?.departmentName || '').trim().toLowerCase()),
    [scopeDeptSet],
  );

  // Filtered lists
  const filteredDailyRecords = useMemo<DailyAttendanceRecord[]>(() => {
    if (!dailyData?.records) return [];
    return dailyData.records.filter((item) => {
      if (!selectedDept && item.isSupport) return false;
      const matchDept =
        matchScopeDept(item) && (!selectedDept || item.departmentName === selectedDept);
      const matchSearch =
        !searchQuery ||
        item.employeeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.employeeCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(item.machineUserId).includes(searchQuery);
      return matchDept && matchSearch && matchUser(item);
    });
  }, [dailyData, selectedDept, searchQuery, matchUser, matchScopeDept]);

  const filteredMonthlyRecords = useMemo<MonthlyWorkspaceRecord[]>(() => {
    if (!monthlyData?.records) return [];
    return monthlyData.records.filter((item) => {
      if (!selectedDept && item.isSupportRow) return false;
      const matchDept =
        matchScopeDept(item) && (!selectedDept || item.departmentName === selectedDept);
      const matchSearch =
        !searchQuery ||
        item.employeeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.employeeCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(item.machineUserId).includes(searchQuery);
      return matchDept && matchSearch && matchUser(item);
    });
  }, [monthlyData, selectedDept, searchQuery, matchUser, matchScopeDept]);

  const filteredApprovedRequests = useMemo<ApprovedRequest[]>(() => {
    if (!approvedRequests) return [];
    return approvedRequests.filter((item) => {
      const matchDept =
        matchScopeDept(item) && (!selectedDept || item.departmentName === selectedDept);
      const matchSearch =
        !searchQuery ||
        (item.employeeName &&
          item.employeeName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.employeeCode &&
          item.employeeCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
        String(item.machineUserId).includes(searchQuery) ||
        item.requestId.toLowerCase().includes(searchQuery.toLowerCase());
      return matchDept && matchSearch && matchUser(item);
    });
  }, [approvedRequests, selectedDept, searchQuery, matchUser, matchScopeDept]);

  const filteredRawLogs = useMemo<RawLogItem[]>(() => {
    if (!rawLogs) return [];
    return rawLogs.filter((item) => {
      const matchDept =
        matchScopeDept(item) && (!selectedDept || item.departmentName === selectedDept);
      const matchSearch =
        !searchQuery ||
        (item.employeeName &&
          item.employeeName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.employeeCode &&
          item.employeeCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
        String(item.machineUserId).includes(searchQuery);
      return matchDept && matchSearch && matchUser(item);
    });
  }, [rawLogs, selectedDept, searchQuery, matchUser, matchScopeDept]);

  // Thống kê theo phạm vi (Quản lý chỉ thấy số liệu phòng mình + kiêm nhiệm)
  const scopedDailyData = useMemo<DailyDataResponse | null>(() => {
    if (!dailyData || !scopeDeptSet) return dailyData;
    const recs = dailyData.records.filter((r) => !r.isSupport && matchScopeDept(r));
    const attended = recs.filter((r) =>
      ['present', 'confirmed', 'work_confirm'].includes(r.status),
    ).length;
    const leave = recs.filter((r) => r.status === 'leave').length;
    return {
      ...dailyData,
      summary: {
        totalEmployees: recs.length,
        attendedCount: attended,
        leaveCount: leave,
        absentCount: Math.max(0, recs.length - attended - leave),
        totalPunches: recs.reduce((s, r) => s + (r.punchCount || 0), 0),
        attendanceRate: recs.length ? Math.round((attended / recs.length) * 100) : 0,
      },
    };
  }, [dailyData, scopeDeptSet, matchScopeDept]);

  const scopedMonthlyData = useMemo<MonthlyWorkspaceData | null>(() => {
    if (!monthlyData || !scopeDeptSet) return monthlyData;
    const recs = monthlyData.records.filter((r) => !r.isSupportRow && matchScopeDept(r));
    const totalHours = recs.reduce((s, r) => s + (r.totalWorkHours || 0), 0);
    const totalDays = recs.reduce((s, r) => s + (r.totalDaysWorked || 0), 0);
    const round1 = (v: number): number => Math.round(v * 10) / 10;
    return {
      ...monthlyData,
      summary: {
        ...monthlyData.summary,
        totalEmployees: recs.length,
        totalCompanyWorkHours: round1(totalHours),
        totalCompanyWorkDays: round1(totalDays),
        averageHoursPerEmployee: recs.length ? round1(totalHours / recs.length) : 0,
        averageWorkDays: recs.length ? round1(totalDays / recs.length) : 0,
        totalCompanyPunches: recs.reduce((s, r) => s + (r.totalPunches || 0), 0),
      },
    };
  }, [monthlyData, scopeDeptSet, matchScopeDept]);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {canManageDevice && (
        <Header
          deviceStatus={deviceStatus}
          isSyncing={isSyncing}
          onSyncNow={handleSyncNow}
          onPullHrm={() => {
            void handlePullHrm();
          }}
          isPullingHrm={isPullingHrm}
        />
      )}

      {!scopeMachineUserId && currentTab !== 'requests' && (
        <StatCards
          currentTab={currentTab}
          dailyData={scopedDailyData}
          monthlyData={scopedMonthlyData}
        />
      )}

      <NavigationTabs
        currentTab={currentTab}
        onTabChange={handleTabChange}
        allowedTabs={effectiveAllowedTabs}
      />

      <Toolbar
        currentTab={currentTab}
        selectedDate={selectedDate}
        onDateChange={handleDateChange}
        onTodayClick={() => handleDateChange(getTodayStr())}
        selectedMonth={selectedMonth}
        onMonthChange={handleMonthChange}
        onThisMonthClick={() => handleMonthChange(getThisMonthStr())}
        departments={departments}
        selectedDept={selectedDept}
        onDeptChange={singleScopeDept ? () => {} : setSelectedDept}
        lockDept={Boolean(singleScopeDept)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onExportExcel={canExport && currentTab !== 'requests' ? handleExportExcel : undefined}
      />

      <div className="flex min-w-0 flex-col gap-4">
        {currentTab === 'daily' && (
          <DailyTableView
            date={selectedDate}
            records={filteredDailyRecords}
            isLoading={isLoadingDaily}
            onOpenModal={handleOpenModal}
          />
        )}

        {currentTab === 'monthly' && (
          <MonthlyMatrixView
            monthlyData={monthlyData}
            records={filteredMonthlyRecords}
            isLoading={isLoadingMonthly}
            onOpenModal={handleOpenModal}
          />
        )}

        {currentTab === 'monthly-hours' && (
          <MonthlyHoursView
            monthlyData={monthlyData}
            records={filteredMonthlyRecords}
            isLoading={isLoadingMonthly}
            onOpenModal={handleOpenModal}
          />
        )}

        {currentTab === 'monthly-ot' && (
          <MonthlyOtView
            monthlyData={monthlyData}
            records={filteredMonthlyRecords}
            isLoading={isLoadingMonthly}
            onOpenModal={handleOpenModal}
            canEditOt={canEditOt}
            canLockOt={canLockOt}
            canUnlockOt={canUnlockOt}
            activeDepartment={singleScopeDept || selectedDept}
            onRefreshMonthly={() => loadMonthlyData(selectedMonth)}
            onNotify={showToast}
          />
        )}

        {currentTab === 'requests' && (
          <ApprovedRequestsView
            requests={filteredApprovedRequests}
            isLoading={isLoadingRequests}
            month={selectedMonth}
            onRefresh={() => loadApprovedRequests(selectedMonth)}
            onPullRequests={canPullRequests ? handlePullRequests : undefined}
            isPulling={isPullingRequests}
          />
        )}

        {currentTab === 'raw-logs' && (
          <RawLogsView logs={filteredRawLogs} isLoading={isLoadingRaw} />
        )}
      </div>

      <PunchModal data={modalData} onClose={handleCloseModal} />
    </div>
  );
}
