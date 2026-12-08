import React, { useEffect, useState, useMemo } from 'react';
import PageHeader from '../components/PageHeader';
import { apiGet, apiPut, apiPost, apiDelete } from '../api';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import {
  Settings2,
  Plus,
  Trash2,
  Calendar,
  Clock,
  Briefcase,
  CheckCircle2,
  MapPin,
  Edit2,
  X,
  Building2,
  Factory,
  Navigation,
  Calculator,
  Users,
  Search,
  Percent,
  Receipt,
  DollarSign,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isReadOnly } from '../config/roles';
import { formatMoney, formatVND } from '../utils/format';

const DAYS_OF_WEEK = [
  { val: 1, label: 'Thứ 2' },
  { val: 2, label: 'Thứ 3' },
  { val: 3, label: 'Thứ 4' },
  { val: 4, label: 'Thứ 5' },
  { val: 5, label: 'Thứ 6' },
  { val: 6, label: 'Thứ 7' },
  { val: 0, label: 'Chủ Nhật' },
];

export default function SettingsPage({ embeddedTab }) {
  const { user } = useAuth();
  const readOnly = isReadOnly(user?.role, '/thiet-lap');
  const { toasts, showToast } = useToast();

  const [activeTab, setActiveTab] = useState(embeddedTab || 'general');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (embeddedTab) {
      setActiveTab(embeddedTab);
    }
  }, [embeddedTab]);

  // 1. Cấu hình Chính sách Thuế TNCN, Giảm trừ & Bảo hiểm
  const [payrollSettings, setPayrollSettings] = useState({
    congChuan: 26,
    gioCong: 8,
    heSoOT: 1.5,
    luongCoSo: 2340000,
    ltVung: 5310000,
    bhxhNLD: 8,
    bhytNLD: 1.5,
    bhtnNLD: 1,
    bhxhDN: 17.5,
    bhytDN: 3,
    bhtnDN: 1,
    kpcdDN: 2,
    gtBanThan: 15500000,
    gtNPT: 6200000,
    bacThue: [
      { den: 10000000, ts: 5 },
      { den: 30000000, ts: 10 },
      { den: 60000000, ts: 20 },
      { den: 100000000, ts: 30 },
      { den: 0, ts: 35 },
    ],
  });
  const [savingTax, setSavingTax] = useState(false);

  // 2. Danh sách Hồ sơ Lương, Mã số thuế & Người phụ thuộc (144 nhân viên)
  const [salaries, setSalaries] = useState([]);
  const [loadingSalaries, setLoadingSalaries] = useState(false);
  const [salarySearch, setSalarySearch] = useState('');
  const [salaryDeptFilter, setSalaryDeptFilter] = useState('');
  const [editingEmployeeSalary, setEditingEmployeeSalary] = useState(null);
  const [savingEmployeeSalary, setSavingEmployeeSalary] = useState(false);

  // General settings state
  const [general, setGeneral] = useState({
    workingDays: [1, 2, 3, 4, 5],
    lateGraceMinutes: 5,
    earlyLeaveGraceMinutes: 5,
    standardHoursPerDay: 8,
    requireGpsVerification: true,
    requireNativeAppForGps: false,
    halfDayMinHours: 3.5,
    fullDayMinHours: 6.5,
    singlePunchCredit: 0.5,
  });

  // Shifts state
  const [shifts, setShifts] = useState([]);
  const [newShift, setNewShift] = useState({
    code: '',
    name: '',
    startTime: '08:00',
    endTime: '17:00',
    breakStart: '12:00',
    breakEnd: '13:00',
    workHours: 8,
  });

  // Holidays state
  const [holidays, setHolidays] = useState([]);
  const [newHoliday, setNewHoliday] = useState({
    date: '',
    name: '',
    isPaid: true,
  });

  // Locations state
  const [locations, setLocations] = useState([]);
  const [editingLocId, setEditingLocId] = useState(null);
  const [newLoc, setNewLoc] = useState({
    code: '',
    name: '',
    latitude: 21.178100,
    longitude: 106.071000,
    radiusMeters: 300,
    allowedIps: '',
  });

  const loadLocations = async () => {
    try {
      const res = await apiGet('/api/v1/locations');
      setLocations(res || []);
    } catch (err) {
      showToast(`Lỗi tải địa điểm: ${err.message}`, 'error');
    }
  };

  const handleCreateOrUpdateLocation = async (e) => {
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

      setNewLoc({
        code: '',
        name: '',
        latitude: 21.178100,
        longitude: 106.071000,
        radiusMeters: 300,
        allowedIps: '',
      });
      loadLocations();
    } catch (err) {
      showToast(`Lỗi: ${err.message}`, 'error');
    }
  };

  const handleEditLocation = (loc) => {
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

  const handleCancelEditLocation = () => {
    setEditingLocId(null);
    setNewLoc({
      code: '',
      name: '',
      latitude: 21.178100,
      longitude: 106.071000,
      radiusMeters: 300,
      allowedIps: '',
    });
  };

  const handleDeleteLocation = async (id) => {
    if (readOnly || !window.confirm('Bạn có chắc muốn xóa địa điểm này?')) return;
    try {
      await apiDelete(`/api/v1/locations/${id}`);
      showToast('Đã xóa địa điểm', 'info');
      if (editingLocId === id) handleCancelEditLocation();
      loadLocations();
    } catch (err) {
      showToast(`Lỗi xóa: ${err.message}`, 'error');
    }
  };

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
            'warn',
          );
        } else {
          showToast(`Đã điền tọa độ GPS của bạn: ${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)} (±${acc}m)`, 'success');
        }
      },
      (err) => showToast(`Lỗi GPS: ${err.message}`, 'error'),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 },
    );
  };

  // Shift assignments
  const [assignments, setAssignments] = useState([]);
  const [newAssign, setNewAssign] = useState({
    targetType: 'DEPARTMENT',
    targetCode: '',
    shiftId: '',
    effectiveFrom: new Date().toISOString().slice(0, 10),
  });
  const [departments, setDepartments] = useState([]);

  const loadGeneral = async () => {
    try {
      const res = await apiGet('/api/v1/settings/general');
      if (res) setGeneral(res);
    } catch (err) {
      showToast(`Lỗi tải cấu hình: ${err.message}`, 'error');
    }
  };

  const loadShifts = async () => {
    try {
      const res = await apiGet('/api/v1/settings/shifts');
      setShifts(res || []);
    } catch (err) {
      showToast(`Lỗi tải ca làm việc: ${err.message}`, 'error');
    }
  };

  const loadHolidays = async () => {
    try {
      const res = await apiGet('/api/v1/settings/holidays');
      setHolidays(res || []);
    } catch (err) {
      showToast(`Lỗi tải ngày lễ: ${err.message}`, 'error');
    }
  };

  const loadAssignments = async () => {
    try {
      const [assigns, hrmEmployees] = await Promise.all([
        apiGet('/api/v1/settings/shift-assignments'),
        apiGet('/api/v1/employees'),
      ]);
      setAssignments(assigns || []);
      const depts = new Set();
      (hrmEmployees || []).forEach((e) => {
        if (e.departmentName) depts.add(e.departmentName);
      });
      setDepartments(Array.from(depts));
    } catch (err) {
      showToast(`Lỗi tải phân ca: ${err.message}`, 'error');
    }
  };

  const loadPayrollSettings = async () => {
    try {
      const res = await apiGet('/api/v1/payroll/settings');
      if (res) setPayrollSettings(res);
    } catch (err) {
      showToast(`Lỗi tải cấu hình thuế & lương: ${err.message}`, 'error');
    }
  };

  const loadSalaries = async () => {
    try {
      setLoadingSalaries(true);
      const res = await apiGet('/api/v1/payroll/salaries');
      setSalaries(res || []);
    } catch (err) {
      showToast(`Lỗi tải danh sách lương & người phụ thuộc: ${err.message}`, 'error');
    } finally {
      setLoadingSalaries(false);
    }
  };

  const handleSaveTaxSettings = async (e) => {
    e.preventDefault();
    if (readOnly) return;
    try {
      setSavingTax(true);
      await apiPut('/api/v1/payroll/settings', payrollSettings);
      showToast('Cập nhật chính sách thuế TNCN & mức giảm trừ thành công!', 'success');
    } catch (err) {
      showToast(`Lỗi lưu chính sách thuế: ${err.message}`, 'error');
    } finally {
      setSavingTax(false);
    }
  };

  const handleSaveEmployeeSalary = async (e) => {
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
      showToast(`Cập nhật hồ sơ nhân viên ${editingEmployeeSalary.employeeName} thành công!`, 'success');
      setEditingEmployeeSalary(null);
      loadSalaries();
    } catch (err) {
      showToast(`Lỗi cập nhật: ${err.message}`, 'error');
    } finally {
      setSavingEmployeeSalary(false);
    }
  };

  const filteredSalaries = useMemo(() => {
    let list = salaries;
    if (salaryDeptFilter) {
      list = list.filter((s) => s.departmentName === salaryDeptFilter);
    }
    if (salarySearch.trim()) {
      const q = salarySearch.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.employeeName?.toLowerCase().includes(q) ||
          s.employeeCode?.toLowerCase().includes(q) ||
          s.mst?.toLowerCase().includes(q) ||
          s.cccd?.toLowerCase().includes(q),
      );
    }
    return list;
  }, [salaries, salaryDeptFilter, salarySearch]);

  useEffect(() => {
    loadGeneral();
    loadShifts();
    loadHolidays();
    loadAssignments();
    loadLocations();
    loadPayrollSettings();
    loadSalaries();
  }, []);

  const handleSaveGeneral = async (e) => {
    e.preventDefault();
    if (readOnly) return;
    try {
      setLoading(true);
      await apiPut('/api/v1/settings/general', general);
      showToast('Cập nhật cấu hình chung thành công!', 'success');
    } catch (err) {
      showToast(`Lỗi lưu: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleDay = (val) => {
    if (readOnly) return;
    setGeneral((prev) => {
      const exists = prev.workingDays.includes(val);
      const nextDays = exists
        ? prev.workingDays.filter((d) => d !== val)
        : [...prev.workingDays, val];
      return { ...prev, workingDays: nextDays };
    });
  };

  const handleCreateShift = async (e) => {
    e.preventDefault();
    if (readOnly) return;
    try {
      await apiPost('/api/v1/settings/shifts', newShift);
      showToast('Thêm ca làm việc thành công!', 'success');
      setNewShift({
        code: '',
        name: '',
        startTime: '08:00',
        endTime: '17:00',
        breakStart: '12:00',
        breakEnd: '13:00',
        workHours: 8,
      });
      loadShifts();
    } catch (err) {
      showToast(`Lỗi thêm ca: ${err.message}`, 'error');
    }
  };

  const handleDeleteShift = async (id) => {
    if (readOnly || !window.confirm('Bạn có chắc muốn xóa ca làm việc này?')) return;
    try {
      await apiDelete(`/api/v1/settings/shifts/${id}`);
      showToast('Đã xóa ca làm việc', 'info');
      loadShifts();
    } catch (err) {
      showToast(`Lỗi xóa: ${err.message}`, 'error');
    }
  };

  const handleCreateHoliday = async (e) => {
    e.preventDefault();
    if (readOnly) return;
    try {
      await apiPost('/api/v1/settings/holidays', newHoliday);
      showToast('Thêm ngày lễ thành công!', 'success');
      setNewHoliday({ date: '', name: '', isPaid: true });
      loadHolidays();
    } catch (err) {
      showToast(`Lỗi thêm ngày lễ: ${err.message}`, 'error');
    }
  };

  const handleDeleteHoliday = async (id) => {
    if (readOnly || !window.confirm('Bạn có chắc muốn xóa ngày lễ này?')) return;
    try {
      await apiDelete(`/api/v1/settings/holidays/${id}`);
      showToast('Đã xóa ngày lễ', 'info');
      loadHolidays();
    } catch (err) {
      showToast(`Lỗi xóa: ${err.message}`, 'error');
    }
  };

  const handleCreateAssign = async (e) => {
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
      loadAssignments();
    } catch (err) {
      showToast(`Lỗi gán ca: ${err.message}`, 'error');
    }
  };

  const handleDeleteAssign = async (id) => {
    if (readOnly || !window.confirm('Bạn có chắc muốn xóa phân ca này?')) return;
    try {
      await apiDelete(`/api/v1/settings/shift-assignments/${id}`);
      showToast('Đã xóa phân ca', 'info');
      loadAssignments();
    } catch (err) {
      showToast(`Lỗi xóa: ${err.message}`, 'error');
    }
  };

  return (
    <div className={embeddedTab ? '' : 'page'}>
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

          <div className="settings-tabs" style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
            <button
              className={`btn ${activeTab === 'general' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('general')}
            >
              <Settings2 size={16} /> Quy tắc chung
            </button>
            <button
              className={`btn ${activeTab === 'tax-policy' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('tax-policy')}
            >
              <Calculator size={16} /> Chính sách Thuế & Giảm trừ
            </button>
            <button
              className={`btn ${activeTab === 'salaries' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('salaries')}
            >
              <Users size={16} /> Người phụ thuộc & Lương NV ({salaries.length})
            </button>
            <button
              className={`btn ${activeTab === 'shifts' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('shifts')}
            >
              <Clock size={16} /> Danh mục Ca làm việc
            </button>
            <button
              className={`btn ${activeTab === 'holidays' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('holidays')}
            >
              <Calendar size={16} /> Ngày lễ & Nghỉ bù
            </button>
            <button
              className={`btn ${activeTab === 'assignments' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('assignments')}
            >
              <Briefcase size={16} /> Phân ca Phòng ban
            </button>
            <button
              className={`btn ${activeTab === 'locations' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('locations')}
            >
              <MapPin size={16} /> Địa điểm GPS & Wi-Fi
            </button>
          </div>
        </>
      )}

      {activeTab === 'general' && (
        <div className="panel" style={{ maxWidth: '800px' }}>
          <div className="panel-title">Quy tắc tính công & Thời gian làm việc</div>
          <form onSubmit={handleSaveGeneral}>
            <div className="form-group" style={{ marginBottom: '16px' }}>
              <label className="form-label" style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                Các ngày làm việc trong tuần (bỏ chọn = tính ngày Nghỉ N)
              </label>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {DAYS_OF_WEEK.map((d) => {
                  const checked = general.workingDays.includes(d.val);
                  return (
                    <button
                      type="button"
                      key={d.val}
                      disabled={readOnly}
                      className={`btn btn-sm ${checked ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => handleToggleDay(d.val)}
                      style={{ minWidth: '80px' }}
                    >
                      {checked && <CheckCircle2 size={14} style={{ marginRight: '4px' }} />}
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <div className="form-group">
                <label className="form-label">Cho phép đi muộn (phút)</label>
                <input
                  type="number"
                  className="form-control"
                  disabled={readOnly}
                  value={general.lateGraceMinutes}
                  onChange={(e) => setGeneral({ ...general, lateGraceMinutes: Number(e.target.value) })}
                  min="0"
                  max="120"
                />
                <small style={{ color: 'var(--text-muted)' }}>Vượt quá số phút này sẽ tính là Đi muộn</small>
              </div>

              <div className="form-group">
                <label className="form-label">Cho phép về sớm (phút)</label>
                <input
                  type="number"
                  className="form-control"
                  disabled={readOnly}
                  value={general.earlyLeaveGraceMinutes}
                  onChange={(e) => setGeneral({ ...general, earlyLeaveGraceMinutes: Number(e.target.value) })}
                  min="0"
                  max="120"
                />
                <small style={{ color: 'var(--text-muted)' }}>Về sớm trước giờ kết thúc ca quá số phút này</small>
              </div>

              <div className="form-group">
                <label className="form-label">Số giờ công chuẩn 1 ngày</label>
                <input
                  type="number"
                  className="form-control"
                  disabled={readOnly}
                  value={general.standardHoursPerDay}
                  onChange={(e) => setGeneral({ ...general, standardHoursPerDay: Number(e.target.value) })}
                  min="1"
                  max="24"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Giờ tối thiểu tính 0.5 công</label>
                <input
                  type="number"
                  step="0.5"
                  className="form-control"
                  disabled={readOnly}
                  value={general.halfDayMinHours ?? 3.5}
                  onChange={(e) => setGeneral({ ...general, halfDayMinHours: Number(e.target.value) })}
                  min="0.5"
                  max="12"
                />
                <small style={{ color: 'var(--text-muted)' }}>Mặc định 3.5h — thấp hơn sẽ tính 0 công</small>
              </div>

              <div className="form-group">
                <label className="form-label">Giờ tối thiểu tính 1.0 công</label>
                <input
                  type="number"
                  step="0.5"
                  className="form-control"
                  disabled={readOnly}
                  value={general.fullDayMinHours ?? 6.5}
                  onChange={(e) => setGeneral({ ...general, fullDayMinHours: Number(e.target.value) })}
                  min="1"
                  max="24"
                />
                <small style={{ color: 'var(--text-muted)' }}>Mặc định 6.5h — từ 0.5 đến dưới mức này tính 0.5 công</small>
              </div>

              <div className="form-group">
                <label className="form-label">Khi chỉ quẹt 1 lần (thiếu 1 đầu)</label>
                <select
                  className="form-control"
                  disabled={readOnly}
                  value={general.singlePunchCredit ?? 0.5}
                  onChange={(e) => setGeneral({ ...general, singlePunchCredit: Number(e.target.value) })}
                >
                  <option value={0.5}>Tính 0.5 công (mặc định 4h)</option>
                  <option value={0}>Không tính công (0 công)</option>
                </select>
                <small style={{ color: 'var(--text-muted)' }}>Áp dụng khi chưa có đơn bù chấm công</small>
              </div>
            </div>

            {!readOnly && (
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            )}
          </form>
        </div>
      )}

      {/* =========================================================================
          TAB: CHÍNH SÁCH THUẾ TNCN & MỨC GIẢM TRỪ GIA CẢNH
          ========================================================================= */}
      {activeTab === 'tax-policy' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="panel" style={{ borderLeft: '4px solid #059669', padding: '16px 20px' }}>
            <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#0f172a', fontWeight: 700 }}>
              ⚖️ Chính sách Thuế TNCN & Mức giảm trừ gia cảnh (Quy định mới 2026)
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#64748b' }}>
              Cấu hình mức giảm trừ bản thân, mức giảm trừ người phụ thuộc, 5 bậc thuế lũy tiến từng phần và tỷ lệ bảo hiểm trích đóng
            </p>
          </div>

          <form onSubmit={handleSaveTaxSettings}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
              {/* Khối 1: Mức giảm trừ gia cảnh */}
              <div className="panel">
                <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Calculator size={18} style={{ color: '#059669' }} />
                  <span>1. Mức giảm trừ gia cảnh thuế TNCN</span>
                </div>

                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>
                    Mức giảm trừ cho bản thân người lao động (VNĐ/tháng)
                  </label>
                  <input
                    type="number"
                    step="100000"
                    disabled={readOnly}
                    className="form-control"
                    value={payrollSettings.gtBanThan}
                    onChange={(e) =>
                      setPayrollSettings({ ...payrollSettings, gtBanThan: Number(e.target.value) })
                    }
                  />
                  <small style={{ color: '#059669', fontWeight: 600, display: 'block', marginTop: '4px' }}>
                    = {formatVND(payrollSettings.gtBanThan)}/tháng (Quy định chuẩn 2026: 15.500.000 đ)
                  </small>
                </div>

                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>
                    Mức giảm trừ cho mỗi Người phụ thuộc (VNĐ/người/tháng)
                  </label>
                  <input
                    type="number"
                    step="100000"
                    disabled={readOnly}
                    className="form-control"
                    value={payrollSettings.gtNPT}
                    onChange={(e) =>
                      setPayrollSettings({ ...payrollSettings, gtNPT: Number(e.target.value) })
                    }
                  />
                  <small style={{ color: '#059669', fontWeight: 600, display: 'block', marginTop: '4px' }}>
                    = {formatVND(payrollSettings.gtNPT)}/người/tháng (Quy định chuẩn 2026: 6.200.000 đ)
                  </small>
                </div>

                <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.85rem' }}>
                  <strong>💡 Nguyên tắc giảm trừ gia cảnh:</strong>
                  <div style={{ marginTop: '4px', color: '#475569', lineHeight: 1.5 }}>
                    Thu nhập tính thuế TNCN = Thu nhập chịu thuế − BH bắt buộc − [<code>{formatVND(payrollSettings.gtBanThan)}</code> + (Số NPT × <code>{formatVND(payrollSettings.gtNPT)}</code>)].
                  </div>
                </div>
              </div>

              {/* Khối 2: Lương cơ sở & Trần đóng Bảo hiểm */}
              <div className="panel">
                <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Briefcase size={18} style={{ color: '#2563eb' }} />
                  <span>2. Mức trần đóng Bảo hiểm & Chuẩn ngày công</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Mức lương cơ sở (VNĐ)</label>
                    <input
                      type="number"
                      disabled={readOnly}
                      className="form-control"
                      value={payrollSettings.luongCoSo}
                      onChange={(e) =>
                        setPayrollSettings({ ...payrollSettings, luongCoSo: Number(e.target.value) })
                      }
                    />
                    <small style={{ color: '#64748b' }}>Trần BHXH/BHYT (20 lần): {formatVND(20 * payrollSettings.luongCoSo)}</small>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Lương tối thiểu vùng (VNĐ)</label>
                    <input
                      type="number"
                      disabled={readOnly}
                      className="form-control"
                      value={payrollSettings.ltVung}
                      onChange={(e) =>
                        setPayrollSettings({ ...payrollSettings, ltVung: Number(e.target.value) })
                      }
                    />
                    <small style={{ color: '#64748b' }}>Trần BHTN (20 lần): {formatVND(20 * payrollSettings.ltVung)}</small>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Công chuẩn/tháng</label>
                    <input
                      type="number"
                      disabled={readOnly}
                      className="form-control"
                      value={payrollSettings.congChuan}
                      onChange={(e) =>
                        setPayrollSettings({ ...payrollSettings, congChuan: Number(e.target.value) })
                      }
                    />
                    <small style={{ color: '#64748b' }}>Mặc định: 26 ngày</small>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Giờ công/ngày</label>
                    <input
                      type="number"
                      disabled={readOnly}
                      className="form-control"
                      value={payrollSettings.gioCong}
                      onChange={(e) =>
                        setPayrollSettings({ ...payrollSettings, gioCong: Number(e.target.value) })
                      }
                    />
                    <small style={{ color: '#64748b' }}>Mặc định: 8h</small>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Hệ số làm thêm OT</label>
                    <input
                      type="number"
                      step="0.1"
                      disabled={readOnly}
                      className="form-control"
                      value={payrollSettings.heSoOT}
                      onChange={(e) =>
                        setPayrollSettings({ ...payrollSettings, heSoOT: Number(e.target.value) })
                      }
                    />
                    <small style={{ color: '#64748b' }}>Mặc định: 1.5</small>
                  </div>
                </div>
              </div>
            </div>

            {/* Bảng Biểu thuế lũy tiến từng phần */}
            <div className="panel" style={{ marginTop: '20px' }}>
              <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Percent size={18} style={{ color: '#ea580c' }} />
                <span>3. Biểu thuế thu nhập cá nhân lũy tiến từng phần (Biểu thuế 5 bậc quy định 2026)</span>
              </div>

              <div className="table-responsive-box">
                <table className="mini-table">
                  <thead>
                    <tr>
                      <th style={{ width: '80px', textAlign: 'center' }}>Bậc thuế</th>
                      <th>Thu nhập tính thuế đến (VNĐ)</th>
                      <th style={{ width: '140px', textAlign: 'center' }}>Thuế suất (%)</th>
                      <th>Phạm vi áp dụng bậc thuế</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payrollSettings.bacThue?.map((b, i) => {
                      const prevDen = i === 0 ? 0 : payrollSettings.bacThue[i - 1].den;
                      return (
                        <tr key={i}>
                          <td style={{ textAlign: 'center', fontWeight: 700 }}>Bậc {i + 1}</td>
                          <td>
                            <input
                              type="number"
                              disabled={readOnly}
                              className="form-control"
                              style={{ width: '100%', maxWidth: '240px' }}
                              value={b.den}
                              onChange={(e) => {
                                const next = [...payrollSettings.bacThue];
                                next[i] = { ...next[i], den: Number(e.target.value) };
                                setPayrollSettings({ ...payrollSettings, bacThue: next });
                              }}
                            />
                            <small style={{ color: '#64748b', display: 'block', marginTop: '2px' }}>
                              {b.den === 0 ? 'Không giới hạn trần trên' : `= ${formatVND(b.den)}`}
                            </small>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <input
                                type="number"
                                step="0.5"
                                disabled={readOnly}
                                className="form-control"
                                style={{ width: '70px', textAlign: 'center', fontWeight: 700 }}
                                value={b.ts}
                                onChange={(e) => {
                                  const next = [...payrollSettings.bacThue];
                                  next[i] = { ...next[i], ts: Number(e.target.value) };
                                  setPayrollSettings({ ...payrollSettings, bacThue: next });
                                }}
                              />
                              <span>%</span>
                            </div>
                          </td>
                          <td style={{ color: '#475569' }}>
                            {b.den === 0
                              ? `Phần thu nhập tính thuế vượt trên ${formatVND(prevDen)}`
                              : `Phần thu nhập từ ${formatVND(prevDen)} đến ${formatVND(b.den)}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Khối Tỷ lệ trích đóng bảo hiểm */}
            <div className="panel" style={{ marginTop: '20px' }}>
              <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Receipt size={18} style={{ color: '#7c3aed' }} />
                <span>4. Tỷ lệ trích nộp các khoản Bảo hiểm bắt buộc & Kinh phí Công đoàn</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0', minWidth: 0 }}>
                  <h4 style={{ margin: '0 0 12px', color: '#0f172a' }}>
                    Người lao động đóng (Tổng: {payrollSettings.bhxhNLD + payrollSettings.bhytNLD + payrollSettings.bhtnNLD}%)
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    <div className="form-group">
                      <label className="form-label">BHXH (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={readOnly}
                        className="form-control"
                        value={payrollSettings.bhxhNLD}
                        onChange={(e) => setPayrollSettings({ ...payrollSettings, bhxhNLD: Number(e.target.value) })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">BHYT (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={readOnly}
                        className="form-control"
                        value={payrollSettings.bhytNLD}
                        onChange={(e) => setPayrollSettings({ ...payrollSettings, bhytNLD: Number(e.target.value) })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">BHTN (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={readOnly}
                        className="form-control"
                        value={payrollSettings.bhtnNLD}
                        onChange={(e) => setPayrollSettings({ ...payrollSettings, bhtnNLD: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0', minWidth: 0 }}>
                  <h4 style={{ margin: '0 0 12px', color: '#0f172a' }}>
                    Doanh nghiệp chi trả (Tổng: {payrollSettings.bhxhDN + payrollSettings.bhytDN + payrollSettings.bhtnDN + payrollSettings.kpcdDN}%)
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
                    <div className="form-group">
                      <label className="form-label">BHXH (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={readOnly}
                        className="form-control"
                        value={payrollSettings.bhxhDN}
                        onChange={(e) => setPayrollSettings({ ...payrollSettings, bhxhDN: Number(e.target.value) })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">BHYT (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={readOnly}
                        className="form-control"
                        value={payrollSettings.bhytDN}
                        onChange={(e) => setPayrollSettings({ ...payrollSettings, bhytDN: Number(e.target.value) })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">BHTN (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={readOnly}
                        className="form-control"
                        value={payrollSettings.bhtnDN}
                        onChange={(e) => setPayrollSettings({ ...payrollSettings, bhtnDN: Number(e.target.value) })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">KPCĐ (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={readOnly}
                        className="form-control"
                        value={payrollSettings.kpcdDN}
                        onChange={(e) => setPayrollSettings({ ...payrollSettings, kpcdDN: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {!readOnly && (
              <div style={{ marginTop: '20px' }}>
                <button type="submit" className="btn btn-primary" disabled={savingTax}>
                  <CheckCircle2 size={16} /> {savingTax ? 'Đang lưu...' : 'Lưu toàn bộ chính sách thuế & bảo hiểm'}
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* =========================================================================
          TAB: QUẢN LÝ NGƯỜI PHỤ THUỘC & HỒ SƠ LƯƠNG NHÂN VIÊN
          ========================================================================= */}
      {activeTab === 'salaries' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="panel" style={{ borderLeft: '4px solid #2563eb', padding: '16px 20px' }}>
            <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#0f172a', fontWeight: 700 }}>
              👨‍👩‍👧‍👦 Quản lý Người phụ thuộc (NPT), Mã số thuế & Lương nhân sự
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#64748b' }}>
              Thiết lập số người phụ thuộc được giảm trừ thuế, mã số thuế TNCN và mức lương cơ bản/phụ cấp của từng nhân viên
            </p>
          </div>

          {/* KPI Tóm tắt Người phụ thuộc */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
            <div className="panel" style={{ padding: '16px' }}>
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>TỔNG NHÂN SỰ</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', margin: '4px 0' }}>
                {salaries.length} người
              </div>
              <small style={{ color: '#059669' }}>Toàn bộ công ty DKPharma</small>
            </div>
            <div className="panel" style={{ padding: '16px' }}>
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>TỔNG NGƯỜI PHỤ THUỘC (NPT)</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#2563eb', margin: '4px 0' }}>
                {salaries.reduce((s, r) => s + (Number(r.soNPT) || 0), 0)} người
              </div>
              <small style={{ color: '#64748b' }}>Đã đăng ký giảm trừ gia cảnh</small>
            </div>
            <div className="panel" style={{ padding: '16px' }}>
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>GIẢM TRỪ NPT MỖI THÁNG</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669', margin: '4px 0' }}>
                {formatVND(salaries.reduce((s, r) => s + (Number(r.soNPT) || 0), 0) * (payrollSettings.gtNPT || 6200000))}
              </div>
              <small style={{ color: '#64748b' }}>Mức {formatVND(payrollSettings.gtNPT || 6200000)}/người</small>
            </div>
            <div className="panel" style={{ padding: '16px' }}>
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>ĐÃ CÓ MÃ SỐ THUẾ (MST)</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#7c3aed', margin: '4px 0' }}>
                {salaries.filter((r) => Boolean(r.mst)).length} / {salaries.length}
              </div>
              <small style={{ color: '#64748b' }}>Đăng ký MST cá nhân</small>
            </div>
          </div>

          {/* Toolbar tìm kiếm & lọc */}
          <div className="panel" style={{ padding: '14px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative' }}>
                  <Search size={15} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
                  <input
                    type="text"
                    className="form-control"
                    style={{ paddingLeft: '32px', width: '260px' }}
                    placeholder="Tìm theo tên, mã NV, MST, CCCD..."
                    value={salarySearch}
                    onChange={(e) => setSalarySearch(e.target.value)}
                  />
                </div>

                <select
                  className="form-control"
                  style={{ width: '180px' }}
                  value={salaryDeptFilter}
                  onChange={(e) => setSalaryDeptFilter(e.target.value)}
                >
                  <option value="">-- Tất cả phòng ban --</option>
                  {Array.from(new Set(salaries.map((s) => s.departmentName).filter(Boolean))).sort().map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Hiển thị <strong>{filteredSalaries.length}</strong> / {salaries.length} nhân sự
              </div>
            </div>
          </div>

          {/* Bảng danh sách nhân viên */}
          <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-responsive-box">
              <table className="mini-table">
                <thead>
                  <tr style={{ background: '#f8fafc' }}>
                    <th style={{ width: '50px', textAlign: 'center' }}>STT</th>
                    <th style={{ width: '80px' }}>Mã NV</th>
                    <th>Họ và tên</th>
                    <th>Phòng ban</th>
                    <th style={{ width: '130px' }}>Mã số thuế (MST)</th>
                    <th style={{ width: '120px', textAlign: 'center' }}>Số NPT</th>
                    <th style={{ textAlign: 'right' }}>Giảm trừ NPT/tháng</th>
                    <th style={{ textAlign: 'right' }}>Lương cơ bản</th>
                    <th style={{ textAlign: 'right' }}>Lương đóng BH</th>
                    <th style={{ width: '90px', textAlign: 'center' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingSalaries ? (
                    <tr>
                      <td colSpan={10} style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                        Đang tải danh sách hồ sơ nhân sự...
                      </td>
                    </tr>
                  ) : filteredSalaries.length === 0 ? (
                    <tr>
                      <td colSpan={10} style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                        Không tìm thấy nhân sự phù hợp
                      </td>
                    </tr>
                  ) : (
                    filteredSalaries.map((s, idx) => {
                      const npt = Number(s.soNPT) || 0;
                      const giamTruNPT = npt * (payrollSettings.gtNPT || 6200000);
                      return (
                        <tr key={s.employeeCode}>
                          <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                          <td><code>{s.employeeCode}</code></td>
                          <td><strong>{s.employeeName}</strong></td>
                          <td>{s.departmentName || 'Chưa phân bổ'}</td>
                          <td>
                            {s.mst ? (
                              <span style={{ fontWeight: 600, color: '#0f172a' }}>{s.mst}</span>
                            ) : (
                              <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>Chưa đăng ký</span>
                            )}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span
                              className="badge"
                              style={{
                                background: npt > 0 ? '#ecfdf5' : '#f1f5f9',
                                color: npt > 0 ? '#047857' : '#64748b',
                                fontWeight: 700,
                                padding: '3px 8px',
                              }}
                            >
                              {npt} người
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600, color: npt > 0 ? '#059669' : '#94a3b8' }}>
                            {formatVND(giamTruNPT)}
                          </td>
                          <td style={{ textAlign: 'right' }}>{formatVND(s.luongCB)}</td>
                          <td style={{ textAlign: 'right' }}>{formatVND(s.luongBH)}</td>
                          <td style={{ textAlign: 'center' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setEditingEmployeeSalary({ ...s })}
                              style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                            >
                              <Edit2 size={13} /> Sửa
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'shifts' && (
        <div style={{ display: 'grid', gridTemplateColumns: readOnly ? '1fr' : 'minmax(0, 1fr) 340px', alignItems: 'start', gap: '20px' }}>
          <div className="panel">
            <div className="panel-title">Danh sách ca làm việc</div>
            <table className="mini-table">
              <thead>
                <tr>
                  <th>Mã ca</th>
                  <th>Tên ca</th>
                  <th>Giờ bắt đầu</th>
                  <th>Giờ kết thúc</th>
                  <th>Nghỉ trưa</th>
                  <th>Số giờ</th>
                  {!readOnly && <th>Thao tác</th>}
                </tr>
              </thead>
              <tbody>
                {shifts.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.code}</strong></td>
                    <td>{s.name}</td>
                    <td>{s.startTime}</td>
                    <td>{s.endTime}</td>
                    <td>{s.breakStart && s.breakEnd ? `${s.breakStart} - ${s.breakEnd}` : '--'}</td>
                    <td>{s.workHours}h</td>
                    {!readOnly && (
                      <td>
                        <button
                          className="btn btn-sm btn-secondary"
                          onClick={() => handleDeleteShift(s.id)}
                          title="Xóa ca"
                        >
                          <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!readOnly && (
            <div className="panel">
              <div className="panel-title">Thêm ca làm việc mới</div>
              <form onSubmit={handleCreateShift}>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label">Mã ca (VD: HC, SANG, TOI)</label>
                  <input
                    type="text"
                    required
                    className="form-control"
                    value={newShift.code}
                    onChange={(e) => setNewShift({ ...newShift, code: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label">Tên ca</label>
                  <input
                    type="text"
                    required
                    className="form-control"
                    value={newShift.name}
                    onChange={(e) => setNewShift({ ...newShift, name: e.target.value })}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Giờ vào (HH:mm)</label>
                    <input
                      type="time"
                      required
                      className="form-control"
                      value={newShift.startTime}
                      onChange={(e) => setNewShift({ ...newShift, startTime: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Giờ ra (HH:mm)</label>
                    <input
                      type="time"
                      required
                      className="form-control"
                      value={newShift.endTime}
                      onChange={(e) => setNewShift({ ...newShift, endTime: e.target.value })}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Nghỉ từ</label>
                    <input
                      type="time"
                      className="form-control"
                      value={newShift.breakStart}
                      onChange={(e) => setNewShift({ ...newShift, breakStart: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nghỉ đến</label>
                    <input
                      type="time"
                      className="form-control"
                      value={newShift.breakEnd}
                      onChange={(e) => setNewShift({ ...newShift, breakEnd: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label className="form-label">Số giờ công tính</label>
                  <input
                    type="number"
                    className="form-control"
                    value={newShift.workHours}
                    onChange={(e) => setNewShift({ ...newShift, workHours: Number(e.target.value) })}
                    step="0.5"
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  <Plus size={16} /> Tạo ca làm việc
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {activeTab === 'holidays' && (
        <div style={{ display: 'grid', gridTemplateColumns: readOnly ? '1fr' : 'minmax(0, 1fr) 340px', alignItems: 'start', gap: '20px' }}>
          <div className="panel">
            <div className="panel-title">Danh sách ngày nghỉ lễ (Ký hiệu: NL)</div>
            <table className="mini-table">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Tên dịp lễ</th>
                  <th>Hưởng lương</th>
                  {!readOnly && <th>Thao tác</th>}
                </tr>
              </thead>
              <tbody>
                {holidays.length === 0 ? (
                  <tr><td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Chưa cấu hình ngày lễ nào</td></tr>
                ) : (
                  holidays.map((h) => (
                    <tr key={h.id}>
                      <td><strong>{h.date}</strong></td>
                      <td>{h.name}</td>
                      <td>{h.isPaid ? 'Có (100%)' : 'Không'}</td>
                      {!readOnly && (
                        <td>
                          <button
                            className="btn btn-sm btn-secondary"
                            onClick={() => handleDeleteHoliday(h.id)}
                          >
                            <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!readOnly && (
            <div className="panel">
              <div className="panel-title">Thêm ngày lễ mới</div>
              <form onSubmit={handleCreateHoliday}>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label">Ngày lễ (YYYY-MM-DD)</label>
                  <input
                    type="date"
                    required
                    className="form-control"
                    value={newHoliday.date}
                    onChange={(e) => setNewHoliday({ ...newHoliday, date: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label">Tên dịp lễ</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Quốc Khánh 2/9, Tết Dương Lịch"
                    className="form-control"
                    value={newHoliday.name}
                    onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="checkbox"
                      checked={newHoliday.isPaid}
                      onChange={(e) => setNewHoliday({ ...newHoliday, isPaid: e.target.checked })}
                    />
                    Tính nguyên lương (Ký hiệu NL)
                  </label>
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  <Plus size={16} /> Thêm ngày lễ
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {activeTab === 'assignments' && (
        <div style={{ display: 'grid', gridTemplateColumns: readOnly ? '1fr' : 'minmax(0, 1fr) 340px', alignItems: 'start', gap: '20px' }}>
          <div className="panel">
            <div className="panel-title">Phân ca làm việc theo Phòng ban</div>
            <table className="mini-table">
              <thead>
                <tr>
                  <th>Đối tượng</th>
                  <th>Phòng ban</th>
                  <th>Ca làm việc</th>
                  <th>Hiệu lực từ</th>
                  {!readOnly && <th>Thao tác</th>}
                </tr>
              </thead>
              <tbody>
                {assignments.length === 0 ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Chưa gán ca riêng (mặc định áp dụng Ca hành chính cho tất cả)</td></tr>
                ) : (
                  assignments.map((a) => (
                    <tr key={a.id}>
                      <td><span className="badge-request-type badge-work-confirm">{a.targetType}</span></td>
                      <td><strong>{a.targetCode}</strong></td>
                      <td>{a.shiftName || `Ca #${a.shiftId}`}</td>
                      <td>{a.effectiveFrom}</td>
                      {!readOnly && (
                        <td>
                          <button
                            className="btn btn-sm btn-secondary"
                            onClick={() => handleDeleteAssign(a.id)}
                          >
                            <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!readOnly && (
            <div className="panel">
              <div className="panel-title">Gán ca cho phòng ban</div>
              <form onSubmit={handleCreateAssign}>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label">Chọn phòng ban</label>
                  <select
                    className="form-control"
                    value={newAssign.targetCode}
                    onChange={(e) => setNewAssign({ ...newAssign, targetCode: e.target.value })}
                    required
                  >
                    <option value="">-- Chọn phòng ban --</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label">Chọn ca áp dụng</label>
                  <select
                    className="form-control"
                    value={newAssign.shiftId}
                    onChange={(e) => setNewAssign({ ...newAssign, shiftId: e.target.value })}
                    required
                  >
                    <option value="">-- Chọn ca --</option>
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.startTime} - {s.endTime})</option>
                    ))}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label className="form-label">Ngày bắt đầu áp dụng</label>
                  <input
                    type="date"
                    required
                    className="form-control"
                    value={newAssign.effectiveFrom}
                    onChange={(e) => setNewAssign({ ...newAssign, effectiveFrom: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  <Plus size={16} /> Lưu phân ca
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {activeTab === 'locations' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Cài đặt xác minh GPS toàn hệ thống */}
          <div
            className="panel"
            style={{
              background: general.requireGpsVerification !== false ? '#f0fdf4' : '#fffbeb',
              borderColor: general.requireGpsVerification !== false ? '#86efac' : '#fde68a',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              padding: '16px 20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', maxWidth: '640px' }}>
              <MapPin
                size={20}
                style={{
                  color: general.requireGpsVerification !== false ? '#16a34a' : '#d97706',
                  marginTop: '2px',
                  flexShrink: 0,
                }}
              />
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700 }}>
                  Xác minh vị trí GPS khi chấm công di động
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {general.requireGpsVerification !== false
                    ? 'Đang BẬT: Nhân viên bắt buộc phải bật định vị và đứng trong bán kính cho phép của địa điểm công ty mới chấm công được.'
                    : 'Đang TẮT: Bỏ qua kiểm tra khoảng cách GPS (cho phép chấm công từ xa hoặc khi thiết bị không bắt được GPS).'}
                </div>
              </div>
            </div>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: readOnly ? 'not-allowed' : 'pointer',
                fontSize: '0.88rem',
                fontWeight: 600,
              }}
            >
              <input
                type="checkbox"
                disabled={readOnly || loading}
                checked={general.requireGpsVerification !== false}
                onChange={async (e) => {
                  if (readOnly) return;
                  const nextValue = e.target.checked;
                  const nextGeneral = { ...general, requireGpsVerification: nextValue };
                  setGeneral(nextGeneral);
                  try {
                    await apiPut('/api/v1/settings/general', nextGeneral);
                    showToast(
                      nextValue
                        ? 'Đã BẬT bắt buộc xác minh vị trí GPS khi chấm công!'
                        : 'Đã TẮT bắt buộc xác minh vị trí GPS khi chấm công!',
                      'success',
                    );
                  } catch (err) {
                    setGeneral(general);
                    showToast(`Lỗi lưu cài đặt GPS: ${err.message}`, 'error');
                  }
                }}
              />
              <span style={{ color: general.requireGpsVerification !== false ? '#15803d' : '#b45309' }}>
                {general.requireGpsVerification !== false ? 'Bắt buộc GPS' : 'Không bắt buộc GPS'}
              </span>
            </label>
          </div>

          {/* Bật/Tắt chế độ chỉ cho phép chấm công GPS qua App Mobile Native */}
          <div
            className="panel"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              background: general.requireNativeAppForGps ? '#eff6ff' : '#f8fafc',
              borderColor: general.requireNativeAppForGps ? '#93c5fd' : '#e2e8f0',
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>
                Chống Fake GPS: Chỉ cho phép chấm công GPS trên App Mobile Native
              </div>
              <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '3px' }}>
                {general.requireNativeAppForGps
                  ? 'ĐANG BẬT: Chặn chấm công GPS từ trình duyệt Web (Chrome/Safari); chỉ App Mobile DKPharma (có kiểm tra Mock Location) mới chấm được.'
                  : 'ĐANG TẮT: Cho phép chấm công GPS từ cả trình duyệt Web lẫn App Mobile Native (vẫn chặn nếu phát hiện Fake GPS từ App Native).'}
              </div>
            </div>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                cursor: readOnly ? 'not-allowed' : 'pointer',
                fontWeight: 600,
                fontSize: '0.9rem',
                padding: '6px 12px',
                borderRadius: '8px',
                background: '#fff',
                border: '1px solid #cbd5e1',
              }}
            >
              <input
                type="checkbox"
                disabled={readOnly || loading}
                checked={Boolean(general.requireNativeAppForGps)}
                onChange={async (e) => {
                  if (readOnly) return;
                  const nextValue = e.target.checked;
                  const nextGeneral = { ...general, requireNativeAppForGps: nextValue };
                  setGeneral(nextGeneral);
                  try {
                    await apiPut('/api/v1/settings/general', nextGeneral);
                    showToast(
                      nextValue
                        ? 'Đã BẬT chế độ chỉ cho phép chấm công GPS trên App Mobile Native!'
                        : 'Đã TẮT chế độ chặn chấm công GPS từ Web!',
                      'success',
                    );
                  } catch (err) {
                    setGeneral(general);
                    showToast(`Lỗi lưu cài đặt: ${err.message}`, 'error');
                  }
                }}
              />
              <span style={{ color: general.requireNativeAppForGps ? '#1d4ed8' : '#475569' }}>
                {general.requireNativeAppForGps ? 'Chỉ App Native' : 'Web + App Native'}
              </span>
            </label>
          </div>

          {/* Danh sách địa điểm hiện có */}
          <div className="panel">
            <div className="panel-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span>Danh sách Văn phòng Trụ sở & Nhà máy các tỉnh ({locations.length})</span>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Hệ thống tự động so khớp địa điểm gần nhất khi nhân viên chấm công</span>
            </div>
            <div className="table-responsive-box">
              <table className="mini-table">
                <thead>
                  <tr>
                    <th style={{ width: '130px' }}>Mã</th>
                    <th>Tên địa điểm</th>
                    <th style={{ width: '220px' }}>Tọa độ GPS</th>
                    <th style={{ width: '100px' }}>Bán kính</th>
                    <th style={{ width: '150px' }}>IP Wi-Fi giới hạn</th>
                    <th style={{ width: '120px' }}>Bản đồ</th>
                    {!readOnly && <th style={{ width: '90px', textAlign: 'center' }}>Thao tác</th>}
                  </tr>
                </thead>
                <tbody>
                  {locations.length === 0 ? (
                    <tr><td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>Chưa có địa điểm nào</td></tr>
                  ) : (
                    locations.map((loc) => (
                      <tr key={loc.id} style={{ background: editingLocId === loc.id ? '#f0fdf4' : undefined }}>
                        <td><strong>{loc.code}</strong></td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {loc.code.includes('FACTORY') || loc.code.includes('NM') ? (
                              <Factory size={15} style={{ color: '#059669', flexShrink: 0 }} />
                            ) : (
                              <Building2 size={15} style={{ color: '#2563eb', flexShrink: 0 }} />
                            )}
                            <strong>{loc.name}</strong>
                          </div>
                        </td>
                        <td><code>{loc.latitude}, {loc.longitude}</code></td>
                        <td><span className="badge-count" style={{ background: '#ecfdf5', color: '#059669' }}>{loc.radiusMeters}m</span></td>
                        <td>{loc.allowedIps || <span style={{ color: 'var(--text-muted)' }}>Mọi IP / 4G</span>}</td>
                        <td>
                          <a
                            href={`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ fontSize: '0.78rem', color: '#2563eb', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                          >
                            <Navigation size={12} /> Google Maps
                          </a>
                        </td>
                        {!readOnly && (
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                className="btn btn-sm btn-secondary"
                                onClick={() => handleEditLocation(loc)}
                                title="Chỉnh sửa địa điểm này"
                              >
                                <Edit2 size={13} style={{ color: '#2563eb' }} />
                              </button>
                              <button
                                className="btn btn-sm btn-secondary"
                                onClick={() => handleDeleteLocation(loc.id)}
                                title="Xóa địa điểm"
                              >
                                <Trash2 size={13} style={{ color: 'var(--danger)' }} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {!readOnly && (
            <div className="panel" style={{ border: editingLocId ? '2px solid #059669' : undefined, maxWidth: '800px' }}>
              <div className="panel-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {editingLocId ? <Edit2 size={16} style={{ color: '#059669' }} /> : <Plus size={16} />}
                  {editingLocId ? `Chỉnh sửa địa điểm (ID #${editingLocId})` : 'Thêm địa điểm Văn phòng / Nhà máy mới'}
                </span>
                {editingLocId && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleCancelEditLocation}
                  >
                    <X size={13} /> Hủy chế độ sửa
                  </button>
                )}
              </div>
              <form onSubmit={handleCreateOrUpdateLocation}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px', marginBottom: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Mã địa điểm (In hoa, không dấu)</label>
                    <input
                      type="text"
                      required
                      placeholder="VD: DKP_FACTORY, DKP_HQ, NM_QUY_NHON"
                      className="form-control"
                      value={newLoc.code}
                      onChange={(e) => setNewLoc({ ...newLoc, code: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tên địa điểm (Trụ sở chính hoặc Nhà máy)</label>
                    <input
                      type="text"
                      required
                      placeholder="VD: Nhà máy Dược phẩm DK Pharma - Bắc Ninh"
                      className="form-control"
                      value={newLoc.name}
                      onChange={(e) => setNewLoc({ ...newLoc, name: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Vĩ độ (Latitude)</label>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="VD: 21.178100"
                      className="form-control"
                      value={newLoc.latitude}
                      onChange={(e) => setNewLoc({ ...newLoc, latitude: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Kinh độ (Longitude)</label>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="VD: 106.071000"
                      className="form-control"
                      value={newLoc.longitude}
                      onChange={(e) => setNewLoc({ ...newLoc, longitude: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ flex: 1 }}
                    onClick={handleGetMyCoordsForLocation}
                  >
                    <MapPin size={14} /> Điền tọa độ GPS hiện tại của tôi vào form
                  </button>
                  <a
                    href={`https://www.google.com/maps?q=${newLoc.latitude},${newLoc.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <Navigation size={14} /> Xem thử trên Google Maps
                  </a>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px', marginBottom: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Bán kính cho phép (mét)</label>
                    <input
                      type="number"
                      min="10"
                      max="10000"
                      required
                      className="form-control"
                      value={newLoc.radiusMeters}
                      onChange={(e) => setNewLoc({ ...newLoc, radiusMeters: Number(e.target.value) })}
                    />
                    <small style={{ color: 'var(--text-muted)' }}>Nhà máy nên để 300m - 500m; Trụ sở VP: 150m - 200m</small>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Khóa theo IP Wi-Fi công ty (tùy chọn)</label>
                    <input
                      type="text"
                      placeholder="VD: 113.190.23.4, 14.238.12.5 (để trống nếu cho phép 4G)"
                      className="form-control"
                      value={newLoc.allowedIps}
                      onChange={(e) => setNewLoc({ ...newLoc, allowedIps: e.target.value })}
                    />
                    <small style={{ color: 'var(--text-muted)' }}>Nhập IP tĩnh nếu muốn bắt buộc phải dùng Wi-Fi nội bộ nhà máy</small>
                  </div>
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  {editingLocId ? (
                    <>
                      <CheckCircle2 size={16} /> Cập nhật thông tin địa điểm
                    </>
                  ) : (
                    <>
                      <Plus size={16} /> Lưu địa điểm mới vào hệ thống
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          MODAL: CHỈNH SỬA HỒ SƠ LƯƠNG, NPT & MÃ SỐ THUẾ NHÂN VIÊN
          ========================================================================= */}
      {editingEmployeeSalary && (
        <div className="modal-backdrop" onClick={() => setEditingEmployeeSalary(null)}>
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '560px', padding: '24px', borderRadius: '12px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#0f172a', fontWeight: 700 }}>
                  Chỉnh sửa Hồ sơ Thuế & Người phụ thuộc
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.85rem', color: '#64748b' }}>
                  Nhân viên: <strong>{editingEmployeeSalary.employeeName}</strong> (Mã: <code>{editingEmployeeSalary.employeeCode}</code>) · {editingEmployeeSalary.departmentName || 'Chưa phân bổ'}
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setEditingEmployeeSalary(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEmployeeSalary}>
              {/* Khối Người phụ thuộc & MST */}
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '14px 16px', borderRadius: '8px', marginBottom: '16px' }}>
                <div style={{ fontWeight: 700, color: '#166534', marginBottom: '10px', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Calculator size={16} /> Thông tin Thuế TNCN & Giảm trừ người phụ thuộc:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 700, color: '#14532d' }}>
                      Số người phụ thuộc (NPT)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      className="form-control"
                      style={{ fontWeight: 700, fontSize: '1rem', color: '#15803d' }}
                      value={editingEmployeeSalary.soNPT ?? 0}
                      onChange={(e) =>
                        setEditingEmployeeSalary({
                          ...editingEmployeeSalary,
                          soNPT: Number(e.target.value),
                        })
                      }
                    />
                    <small style={{ color: '#166534', fontWeight: 600, display: 'block', marginTop: '4px' }}>
                      Giảm trừ NPT: {formatVND((Number(editingEmployeeSalary.soNPT) || 0) * (payrollSettings.gtNPT || 6200000))}/tháng
                    </small>
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 700, color: '#14532d' }}>
                      Mã số thuế cá nhân (MST)
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="VD: 8392019281"
                      style={{ fontWeight: 600 }}
                      value={editingEmployeeSalary.mst || ''}
                      onChange={(e) =>
                        setEditingEmployeeSalary({
                          ...editingEmployeeSalary,
                          mst: e.target.value,
                        })
                      }
                    />
                    <small style={{ color: '#64748b', display: 'block', marginTop: '4px' }}>Dùng quyết toán thuế năm</small>
                  </div>
                </div>
              </div>

              {/* Lương CB & Lương đóng BH */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Lương cơ bản hợp đồng (VNĐ)</label>
                  <input
                    type="number"
                    step="100000"
                    className="form-control"
                    value={editingEmployeeSalary.luongCB || 0}
                    onChange={(e) =>
                      setEditingEmployeeSalary({
                        ...editingEmployeeSalary,
                        luongCB: Number(e.target.value),
                      })
                    }
                  />
                  <small style={{ color: '#64748b' }}>{formatVND(editingEmployeeSalary.luongCB)}</small>
                </div>

                <div className="form-group">
                  <label className="form-label">Lương đóng BHXH (VNĐ)</label>
                  <input
                    type="number"
                    step="100000"
                    className="form-control"
                    value={editingEmployeeSalary.luongBH || 0}
                    onChange={(e) =>
                      setEditingEmployeeSalary({
                        ...editingEmployeeSalary,
                        luongBH: Number(e.target.value),
                      })
                    }
                  />
                  <small style={{ color: '#64748b' }}>{formatVND(editingEmployeeSalary.luongBH)}</small>
                </div>
              </div>

              {/* Phụ cấp */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Phụ cấp chịu thuế (VNĐ)</label>
                  <input
                    type="number"
                    step="50000"
                    className="form-control"
                    value={editingEmployeeSalary.pcChiuThue || 0}
                    onChange={(e) =>
                      setEditingEmployeeSalary({
                        ...editingEmployeeSalary,
                        pcChiuThue: Number(e.target.value),
                      })
                    }
                  />
                  <small style={{ color: '#64748b' }}>Trách nhiệm, kiêm nhiệm</small>
                </div>

                <div className="form-group">
                  <label className="form-label">Phụ cấp miễn thuế (VNĐ)</label>
                  <input
                    type="number"
                    step="50000"
                    className="form-control"
                    value={editingEmployeeSalary.pcKhongThue || 0}
                    onChange={(e) =>
                      setEditingEmployeeSalary({
                        ...editingEmployeeSalary,
                        pcKhongThue: Number(e.target.value),
                      })
                    }
                  />
                  <small style={{ color: '#64748b' }}>Ăn trưa (chuẩn 730k), công tác...</small>
                </div>
              </div>

              {/* CCCD & Ngân hàng */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Số CCCD / CMND</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editingEmployeeSalary.cccd || ''}
                    onChange={(e) =>
                      setEditingEmployeeSalary({
                        ...editingEmployeeSalary,
                        cccd: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Số tài khoản / Ngân hàng</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: 19034829104 - Techcombank"
                    value={editingEmployeeSalary.stk || ''}
                    onChange={(e) =>
                      setEditingEmployeeSalary({
                        ...editingEmployeeSalary,
                        stk: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditingEmployeeSalary(null)}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={savingEmployeeSalary}
                >
                  <CheckCircle2 size={14} /> {savingEmployeeSalary ? 'Đang lưu...' : 'Lưu hồ sơ nhân viên'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Toast toasts={toasts} />
    </div>
  );
}

