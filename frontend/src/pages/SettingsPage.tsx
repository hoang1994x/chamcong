import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Calculator,
  Calendar,
  Clock,
  MapPin,
  Settings2,
  Users,
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { apiDelete, apiGet, apiPost, apiPut } from '../api';
import PageHeader from '../components/PageHeader';
import { isReadOnly } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import useToast from '../hooks/useToast';
import AssignmentsTab from './settings/AssignmentsTab';
import EmployeeSalariesTab from './settings/EmployeeSalariesTab';
import EmployeeSalaryDialog from './settings/EmployeeSalaryDialog';
import GeneralSettingsTab from './settings/GeneralSettingsTab';
import HolidaysTab from './settings/HolidaysTab';
import LocationsTab from './settings/LocationsTab';
import ShiftsTab from './settings/ShiftsTab';
import TaxPolicyTab from './settings/TaxPolicyTab';
import {
  DEFAULT_GENERAL_SETTINGS,
  DEFAULT_NEW_LOCATION,
  DEFAULT_NEW_SHIFT,
  DEFAULT_PAYROLL_SETTINGS,
  getErrorMessage,
  type EmployeeSalaryRecord,
  type GeneralSettings,
  type HolidayFormState,
  type HolidayItem,
  type LocationFormState,
  type LocationItem,
  type PayrollSettings,
  type SettingsTabId,
  type ShiftAssignmentFormState,
  type ShiftAssignmentItem,
  type ShiftFormState,
  type ShiftItem,
} from './settings/types';

export interface SettingsPageProps {
  embeddedTab?: SettingsTabId | string;
}

interface HrmEmployeeDeptItem {
  departmentName?: string | null;
}

export default function SettingsPage({ embeddedTab }: SettingsPageProps) {
  const { user } = useAuth();
  const readOnly = Boolean(isReadOnly(user?.role, '/thiet-lap'));
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<string>(embeddedTab || 'general');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (embeddedTab) {
      setActiveTab(embeddedTab);
    }
  }, [embeddedTab]);

  // 1. Cấu hình Chính sách Thuế TNCN, Giảm trừ & Bảo hiểm
  const [payrollSettings, setPayrollSettings] =
    useState<PayrollSettings>(DEFAULT_PAYROLL_SETTINGS);
  const [savingTax, setSavingTax] = useState(false);

  // 2. Danh sách Hồ sơ Lương, Mã số thuế & Người phụ thuộc
  const [salaries, setSalaries] = useState<EmployeeSalaryRecord[]>([]);
  const [loadingSalaries, setLoadingSalaries] = useState(false);
  const [editingEmployeeSalary, setEditingEmployeeSalary] =
    useState<EmployeeSalaryRecord | null>(null);
  const [savingEmployeeSalary, setSavingEmployeeSalary] = useState(false);

  // General settings state
  const [general, setGeneral] = useState<GeneralSettings>(DEFAULT_GENERAL_SETTINGS);

  // Shifts state
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [newShift, setNewShift] = useState<ShiftFormState>(DEFAULT_NEW_SHIFT);

  // Holidays state
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [newHoliday, setNewHoliday] = useState<HolidayFormState>({
    date: '',
    name: '',
    isPaid: true,
  });

  // Locations state
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [editingLocId, setEditingLocId] = useState<number | null>(null);
  const [newLoc, setNewLoc] = useState<LocationFormState>(DEFAULT_NEW_LOCATION);

  // Shift assignments
  const [assignments, setAssignments] = useState<ShiftAssignmentItem[]>([]);
  const [newAssign, setNewAssign] = useState<ShiftAssignmentFormState>({
    targetType: 'DEPARTMENT',
    targetCode: '',
    shiftId: '',
    effectiveFrom: new Date().toISOString().slice(0, 10),
  });
  const [departments, setDepartments] = useState<string[]>([]);

  const loadGeneral = useCallback(async () => {
    try {
      const res = await apiGet<GeneralSettings | null>('/api/v1/settings/general');
      if (res) setGeneral(res);
    } catch (err: unknown) {
      showToast(`Lỗi tải cấu hình: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  const loadShifts = useCallback(async () => {
    try {
      const res = await apiGet<ShiftItem[] | null>('/api/v1/settings/shifts');
      setShifts(res || []);
    } catch (err: unknown) {
      showToast(`Lỗi tải ca làm việc: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  const loadHolidays = useCallback(async () => {
    try {
      const res = await apiGet<HolidayItem[] | null>('/api/v1/settings/holidays');
      setHolidays(res || []);
    } catch (err: unknown) {
      showToast(`Lỗi tải ngày lễ: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  const loadAssignments = useCallback(async () => {
    try {
      const [assigns, hrmEmployees] = await Promise.all([
        apiGet<ShiftAssignmentItem[] | null>('/api/v1/settings/shift-assignments'),
        apiGet<HrmEmployeeDeptItem[] | null>('/api/v1/employees'),
      ]);
      setAssignments(assigns || []);
      const depts = new Set<string>();
      (hrmEmployees || []).forEach((e) => {
        if (e.departmentName) depts.add(e.departmentName);
      });
      setDepartments(Array.from(depts));
    } catch (err: unknown) {
      showToast(`Lỗi tải phân ca: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  const loadLocations = useCallback(async () => {
    try {
      const res = await apiGet<LocationItem[] | null>('/api/v1/locations');
      setLocations(res || []);
    } catch (err: unknown) {
      showToast(`Lỗi tải địa điểm: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  const loadPayrollSettings = useCallback(async () => {
    try {
      const res = await apiGet<PayrollSettings | null>('/api/v1/payroll/settings');
      if (res) setPayrollSettings(res);
    } catch (err: unknown) {
      showToast(`Lỗi tải cấu hình thuế & lương: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  const loadSalaries = useCallback(async () => {
    try {
      setLoadingSalaries(true);
      const res = await apiGet<EmployeeSalaryRecord[] | null>('/api/v1/payroll/salaries');
      setSalaries(res || []);
    } catch (err: unknown) {
      showToast(`Lỗi tải danh sách lương & người phụ thuộc: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoadingSalaries(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadGeneral();
    void loadShifts();
    void loadHolidays();
    void loadAssignments();
    void loadLocations();
    void loadPayrollSettings();
    void loadSalaries();
  }, [
    loadGeneral,
    loadShifts,
    loadHolidays,
    loadAssignments,
    loadLocations,
    loadPayrollSettings,
    loadSalaries,
  ]);

  const confirmAndDelete = async (
    confirmMessage: string,
    endpoint: string,
    successMessage: string,
    onSuccess: () => Promise<void> | void,
  ) => {
    if (readOnly || !window.confirm(confirmMessage)) return;
    try {
      await apiDelete(endpoint);
      showToast(successMessage, 'info');
      await onSuccess();
    } catch (err: unknown) {
      showToast(`Lỗi xóa: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleSaveGeneral = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (readOnly) return;
    try {
      setLoading(true);
      await apiPut('/api/v1/settings/general', general);
      showToast('Cập nhật cấu hình chung thành công!', 'success');
    } catch (err: unknown) {
      showToast(`Lỗi lưu: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleDay = (val: number) => {
    if (readOnly) return;
    setGeneral((prev) => {
      const exists = prev.workingDays.includes(val);
      const nextDays = exists
        ? prev.workingDays.filter((d) => d !== val)
        : [...prev.workingDays, val];
      return { ...prev, workingDays: nextDays };
    });
  };

  const updateGeneralToggle = async (
    patch: Partial<GeneralSettings>,
    successMessage: string,
    errorPrefix: string,
  ) => {
    if (readOnly) return;
    const prevGeneral = general;
    const nextGeneral = { ...general, ...patch };
    setGeneral(nextGeneral);
    try {
      await apiPut('/api/v1/settings/general', nextGeneral);
      showToast(successMessage, 'success');
    } catch (err: unknown) {
      setGeneral(prevGeneral);
      showToast(`${errorPrefix}: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleSaveTaxSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (readOnly) return;
    try {
      setSavingTax(true);
      await apiPut('/api/v1/payroll/settings', payrollSettings);
      showToast('Cập nhật chính sách thuế TNCN & mức giảm trừ thành công!', 'success');
    } catch (err: unknown) {
      showToast(`Lỗi lưu chính sách thuế: ${getErrorMessage(err)}`, 'error');
    } finally {
      setSavingTax(false);
    }
  };

  const handleSaveEmployeeSalary = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingEmployeeSalary || readOnly) return;
    try {
      setSavingEmployeeSalary(true);
      await apiPost('/api/v1/payroll/salaries', {
        employeeCode: editingEmployeeSalary.employeeCode,
        luongCB: Number(editingEmployeeSalary.luongCB) || 0,
        luongBH: Number(editingEmployeeSalary.luongBH) || 0,
        pcChiuThue: Number(editingEmployeeSalary.pcChiuThue) || 0,
        pcKhongThue: Number(editingEmployeeSalary.pcKhongThue) || 0,
        soNPT: Number(editingEmployeeSalary.soNPT) || 0,
        mst: editingEmployeeSalary.mst?.trim() || null,
        cccd: editingEmployeeSalary.cccd?.trim() || null,
        stk: editingEmployeeSalary.stk?.trim() || null,
        nganHang: editingEmployeeSalary.nganHang?.trim() || null,
      });
      showToast(
        `Cập nhật hồ sơ nhân viên ${editingEmployeeSalary.employeeName} thành công!`,
        'success',
      );
      setEditingEmployeeSalary(null);
      void loadSalaries();
    } catch (err: unknown) {
      showToast(`Lỗi cập nhật: ${getErrorMessage(err)}`, 'error');
    } finally {
      setSavingEmployeeSalary(false);
    }
  };

  const handleCreateShift = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (readOnly) return;
    try {
      await apiPost('/api/v1/settings/shifts', newShift);
      showToast('Thêm ca làm việc thành công!', 'success');
      setNewShift(DEFAULT_NEW_SHIFT);
      void loadShifts();
    } catch (err: unknown) {
      showToast(`Lỗi thêm ca: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleDeleteShift = (id: number) =>
    confirmAndDelete(
      'Bạn có chắc muốn xóa ca làm việc này?',
      `/api/v1/settings/shifts/${id}`,
      'Đã xóa ca làm việc',
      loadShifts,
    );

  const handleCreateHoliday = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (readOnly) return;
    try {
      await apiPost('/api/v1/settings/holidays', newHoliday);
      showToast('Thêm ngày lễ thành công!', 'success');
      setNewHoliday({ date: '', name: '', isPaid: true });
      void loadHolidays();
    } catch (err: unknown) {
      showToast(`Lỗi thêm ngày lễ: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleDeleteHoliday = (id: number) =>
    confirmAndDelete(
      'Bạn có chắc muốn xóa ngày lễ này?',
      `/api/v1/settings/holidays/${id}`,
      'Đã xóa ngày lễ',
      loadHolidays,
    );

  const handleCreateAssign = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (readOnly) return;
    if (!newAssign.targetCode || !newAssign.shiftId) {
      showToast('Vui lòng chọn đối tượng và ca áp dụng', 'error');
      return;
    }
    try {
      await apiPost('/api/v1/settings/shift-assignments', {
        ...newAssign,
        shiftId: Number(newAssign.shiftId),
      });
      showToast('Gán ca thành công!', 'success');
      void loadAssignments();
    } catch (err: unknown) {
      showToast(`Lỗi gán ca: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleDeleteAssign = (id: number) =>
    confirmAndDelete(
      'Bạn có chắc muốn xóa phân ca này?',
      `/api/v1/settings/shift-assignments/${id}`,
      'Đã xóa phân ca',
      loadAssignments,
    );

  const handleCancelEditLocation = () => {
    setEditingLocId(null);
    setNewLoc(DEFAULT_NEW_LOCATION);
  };

  const handleEditLocation = (loc: LocationItem) => {
    setEditingLocId(loc.id);
    setNewLoc({
      code: loc.code,
      name: loc.name,
      latitude: loc.latitude,
      longitude: loc.longitude,
      radiusMeters: loc.radiusMeters || 300,
      allowedIps: loc.allowedIps || '',
    });
  };

  const handleCreateOrUpdateLocation = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (readOnly) return;
    try {
      const payload = {
        code: newLoc.code.trim().toUpperCase(),
        name: newLoc.name.trim(),
        latitude: Number(newLoc.latitude),
        longitude: Number(newLoc.longitude),
        radiusMeters: Number(newLoc.radiusMeters),
        allowedIps: newLoc.allowedIps?.trim() || null,
        isActive: true,
      };

      if (editingLocId) {
        await apiPut(`/api/v1/locations/${editingLocId}`, payload);
        showToast('Cập nhật địa điểm thành công!', 'success');
        setEditingLocId(null);
      } else {
        await apiPost('/api/v1/locations', payload);
        showToast('Thêm địa điểm mới thành công!', 'success');
      }

      setNewLoc(DEFAULT_NEW_LOCATION);
      void loadLocations();
    } catch (err: unknown) {
      showToast(`Lỗi: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleDeleteLocation = (id: number) =>
    confirmAndDelete(
      'Bạn có chắc muốn xóa địa điểm này?',
      `/api/v1/locations/${id}`,
      'Đã xóa địa điểm',
      () => {
        if (editingLocId === id) handleCancelEditLocation();
        return loadLocations();
      },
    );

  const handleGetMyCoordsForLocation = () => {
    if (!navigator.geolocation) {
      showToast('Trình duyệt không hỗ trợ GPS', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const acc = Math.round(pos.coords.accuracy || 0);
        setNewLoc((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        }));
        if (acc > 150) {
          showToast(
            `Cảnh báo: Sai số định vị rất lớn (±${acc}m - thường do máy tính lấy theo IP mạng)! Nên lấy tọa độ chính xác từ Google Maps hoặc điện thoại.`,
            'warning',
          );
        } else {
          showToast(
            `Đã điền tọa độ GPS của bạn: ${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)} (±${acc}m)`,
            'success',
          );
        }
      },
      (err) => showToast(`Lỗi GPS: ${err.message}`, 'error'),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 },
    );
  };

  const tabItems = [
    { id: 'general' as const, label: 'Quy tắc chung', icon: Settings2 },
    { id: 'tax-policy' as const, label: 'Chính sách Thuế & Giảm trừ', icon: Calculator },
    {
      id: 'salaries' as const,
      label: `Người phụ thuộc & Lương NV (${salaries.length})`,
      icon: Users,
    },
    { id: 'shifts' as const, label: 'Danh mục Ca làm việc', icon: Clock },
    { id: 'holidays' as const, label: 'Ngày lễ & Nghỉ bù', icon: Calendar },
    { id: 'assignments' as const, label: 'Phân ca Phòng ban', icon: Briefcase },
    { id: 'locations' as const, label: 'Địa điểm GPS & Wi-Fi', icon: MapPin },
  ];

  return (
    <div className={cn('min-w-0', !embeddedTab && 'flex flex-col gap-4')}>
      {!embeddedTab && (
        <>
          <PageHeader
            title="Thiết lập chấm công & Lương"
            subtitle={
              readOnly
                ? 'Xem cấu hình ca làm việc, ngày lễ, biểu thuế TNCN và danh sách người phụ thuộc'
                : 'Thiết lập ca làm việc, địa điểm GPS, mức giảm trừ gia cảnh, biểu thuế TNCN 2026 và hồ sơ người phụ thuộc'
            }
          />

          <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-1 w-full">
            <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1.5 rounded-lg border border-border bg-muted p-1.5 group-data-[orientation=horizontal]/tabs:h-auto">
              {tabItems.map((tab) => {
                const Icon = tab.icon;
                return (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="flex-none gap-1.5 px-3 py-1.5 data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-xs"
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </>
      )}

      {activeTab === 'general' && (
        <GeneralSettingsTab
          general={general}
          setGeneral={setGeneral}
          readOnly={readOnly}
          loading={loading}
          onToggleDay={handleToggleDay}
          onSubmit={handleSaveGeneral}
        />
      )}

      {activeTab === 'tax-policy' && (
        <TaxPolicyTab
          payrollSettings={payrollSettings}
          setPayrollSettings={setPayrollSettings}
          readOnly={readOnly}
          savingTax={savingTax}
          onSubmit={handleSaveTaxSettings}
        />
      )}

      {activeTab === 'salaries' && (
        <EmployeeSalariesTab
          salaries={salaries}
          loadingSalaries={loadingSalaries}
          gtNPT={payrollSettings.gtNPT}
          onEditEmployee={setEditingEmployeeSalary}
        />
      )}

      {activeTab === 'shifts' && (
        <ShiftsTab
          shifts={shifts}
          newShift={newShift}
          setNewShift={setNewShift}
          readOnly={readOnly}
          onCreateShift={handleCreateShift}
          onDeleteShift={handleDeleteShift}
        />
      )}

      {activeTab === 'holidays' && (
        <HolidaysTab
          holidays={holidays}
          newHoliday={newHoliday}
          setNewHoliday={setNewHoliday}
          readOnly={readOnly}
          onCreateHoliday={handleCreateHoliday}
          onDeleteHoliday={handleDeleteHoliday}
        />
      )}

      {activeTab === 'assignments' && (
        <AssignmentsTab
          assignments={assignments}
          departments={departments}
          shifts={shifts}
          newAssign={newAssign}
          setNewAssign={setNewAssign}
          readOnly={readOnly}
          onCreateAssign={handleCreateAssign}
          onDeleteAssign={handleDeleteAssign}
        />
      )}

      {activeTab === 'locations' && (
        <LocationsTab
          general={general}
          loading={loading}
          readOnly={readOnly}
          locations={locations}
          editingLocId={editingLocId}
          newLoc={newLoc}
          setNewLoc={setNewLoc}
          onToggleRequireGps={(nextValue) =>
            void updateGeneralToggle(
              { requireGpsVerification: nextValue },
              nextValue
                ? 'Đã BẬT bắt buộc xác minh vị trí GPS khi chấm công!'
                : 'Đã TẮT bắt buộc xác minh vị trí GPS khi chấm công!',
              'Lỗi lưu cài đặt GPS',
            )
          }
          onToggleRequireNativeApp={(nextValue) =>
            void updateGeneralToggle(
              { requireNativeAppForGps: nextValue },
              nextValue
                ? 'Đã BẬT chế độ chỉ cho phép chấm công GPS trên App Mobile Native!'
                : 'Đã TẮT chế độ chặn chấm công GPS từ Web!',
              'Lỗi lưu cài đặt',
            )
          }
          onEditLocation={handleEditLocation}
          onCancelEditLocation={handleCancelEditLocation}
          onDeleteLocation={handleDeleteLocation}
          onGetMyCoords={handleGetMyCoordsForLocation}
          onSubmitLocation={handleCreateOrUpdateLocation}
        />
      )}

      <EmployeeSalaryDialog
        employee={editingEmployeeSalary}
        setEmployee={setEditingEmployeeSalary}
        gtNPT={payrollSettings.gtNPT}
        saving={savingEmployeeSalary}
        onSubmit={handleSaveEmployeeSalary}
      />
    </div>
  );
}
