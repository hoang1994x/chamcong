import React, { useEffect, useState, useMemo } from 'react';
import PageHeader from '../components/PageHeader';
import { apiGet, apiPost, apiPatch } from '../api';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import { formatMoney } from '../utils/format';
import { exportToExcel } from '../utils/export';
import {
  Users,
  Search,
  RefreshCw,
  KeyRound,
  Edit3,
  X,
  Check,
  UserX,
  UserCheck,
  UserPlus,
  Download,
  Save,
  User,
  Briefcase,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isReadOnly } from '../config/roles';

function getInitials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function EmployeesPage() {
  const { user, getScopedDepartments } = useAuth();
  const scopedDepts = getScopedDepartments('employees');
  const scopeDeptSet = useMemo(
    () => (Array.isArray(scopedDepts) ? new Set(scopedDepts.map((d) => String(d || '').trim().toLowerCase())) : null),
    [scopedDepts],
  );
  const readOnly = isReadOnly(user?.role, '/nhan-vien');
  const { toasts, showToast } = useToast();

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [statusFilter, setStatusFilter] = useState('active'); // 'active' | 'inactive' | 'all'
  const [isPulling, setIsPulling] = useState(false);
  const [isSyncingDevice, setIsSyncingDevice] = useState(false);
  const [nextMachineId, setNextMachineId] = useState(null);
  const [selectedCodes, setSelectedCodes] = useState([]);

  // Modal đồng bộ DKPharma App API (server.dkpharma.io.vn)
  const [dkSyncModalOpen, setDkSyncModalOpen] = useState(false);
  const [dkSyncForm, setDkSyncForm] = useState({
    baseUrl: 'https://server.dkpharma.io.vn',
    username: '',
    password: '',
    token: '',
    appId: '',
  });
  const [dkSyncPreview, setDkSyncPreview] = useState(null);
  const [dkSyncLoading, setDkSyncLoading] = useState(false);

  // Modal đổi / gắn mã máy
  const [editingEmp, setEditingEmp] = useState(null);
  const [inputMachineId, setInputMachineId] = useState('');
  const [isSavingBind, setIsSavingBind] = useState(false);

  // Modal chi tiết / sửa hồ sơ 3 phần (theo mẫu Cham_cong_va_Tinh_luong.html)
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [isNewEmp, setIsNewEmp] = useState(false);
  const [detailForm, setDetailForm] = useState({
    employeeCode: '',
    employeeName: '',
    gender: 'Nam',
    birthDate: '',
    machineUserId: '',
    departmentName: '',
    title: '',
    phone: '',
    email: '',
    idCard: '',
    mst: '',
    hireDate: '',
    workState: 'Đang làm',
    note: '',
    luongCB: 10000000,
    luongBH: 10000000,
    pcChiuThue: 0,
    pcKhongThue: 730000,
    soNPT: 0,
    nganHang: '',
    stk: '',
  });
  const [isSavingDetail, setIsSavingDetail] = useState(false);

  const loadNextMachineId = async () => {
    try {
      const res = await apiGet('/api/v1/employees/next-machine-id');
      if (res?.nextId) setNextMachineId(res.nextId);
    } catch {}
  };

  const handleSyncFromDevice = async () => {
    try {
      setIsSyncingDevice(true);
      const res = await apiPost('/api/v1/devices/sync-users', {});
      showToast(
        res?.message || 'Đã đồng bộ nhân viên từ máy chấm công!',
        res?.insertedCount > 0 || res?.updatedNameCount > 0 ? 'success' : 'info',
      );
      await loadEmployees();
      await loadNextMachineId();
    } catch (err) {
      showToast(`Lỗi kéo nhân viên từ máy chấm công: ${err.message}`, 'error');
    } finally {
      setIsSyncingDevice(false);
    }
  };

  const loadEmployees = async () => {
    try {
      setLoading(true);
      const res = await apiGet('/api/v1/employees?status=all');
      setEmployees(res || []);
      setSelectedCodes([]);
      loadNextMachineId();
    } catch (err) {
      showToast(`Lỗi tải danh sách nhân sự: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  const handlePullHrm = () => {
    if (readOnly) return;
    setDkSyncPreview(null);
    setDkSyncModalOpen(true);
  };

  const handlePreviewDkpharma = async (e) => {
    e?.preventDefault();
    try {
      setDkSyncLoading(true);
      const res = await apiPost('/api/v1/hrm/dkpharma/preview', {
        baseUrl: dkSyncForm.baseUrl.trim() || 'https://server.dkpharma.io.vn',
        username: dkSyncForm.username.trim() || undefined,
        password: dkSyncForm.password || undefined,
        token: dkSyncForm.token.trim() || undefined,
        appId: dkSyncForm.appId.trim() || undefined,
      });
      setDkSyncPreview(res);
      showToast(`Đã kéo ${res.totalFetched || 0} nhân sự từ DKPharma API để đối soát!`, 'success');
    } catch (err) {
      showToast(`Lỗi kết nối DKPharma API: ${err.message}`, 'error');
    } finally {
      setDkSyncLoading(false);
    }
  };

  const handleApplyDkpharma = async () => {
    if (!dkSyncPreview?.items?.length) return;
    try {
      setDkSyncLoading(true);
      const res = await apiPost('/api/v1/hrm/dkpharma/apply', {
        items: dkSyncPreview.items,
      });
      showToast(res.message || 'Đồng bộ thành công!', 'success');
      setDkSyncModalOpen(false);
      loadEmployees();
    } catch (err) {
      showToast(`Lỗi lưu đồng bộ: ${err.message}`, 'error');
    } finally {
      setDkSyncLoading(false);
    }
  };

  const handleOpenEditModal = (emp, ev) => {
    ev?.stopPropagation();
    setEditingEmp(emp);
    setInputMachineId(String(emp.machineUserId || nextMachineId || ''));
  };

  const handleSaveBindMachineId = async (e) => {
    e.preventDefault();
    if (!editingEmp) return;
    const newId = Number(inputMachineId);
    if (!Number.isInteger(newId) || newId === 0) {
      showToast('Mã máy chấm công phải là số nguyên khác 0 (có thể nhập số âm)!', 'error');
      return;
    }
    try {
      setIsSavingBind(true);
      await apiPatch(`/api/v1/employees/${encodeURIComponent(editingEmp.employeeCode)}/machine-id`, {
        newMachineUserId: newId,
      });
      showToast(
        `Đã gắn Mã máy #${newId} cho nhân viên ${editingEmp.employeeName} (${editingEmp.employeeCode}) thành công!`,
        'success',
      );
      setEditingEmp(null);
      loadEmployees();
    } catch (err) {
      showToast(`Lỗi gắn mã: ${err.message}`, 'error');
    } finally {
      setIsSavingBind(false);
    }
  };

  const handleOpenDetailModal = (emp) => {
    setIsNewEmp(false);
    setDetailForm({
      employeeCode: emp.employeeCode || '',
      employeeName: emp.employeeName || '',
      gender: emp.gender || 'Nam',
      birthDate: emp.birthDate || '',
      machineUserId: emp.machineUserId || '',
      departmentName: emp.departmentName || '',
      title: emp.title || '',
      phone: emp.phone || '',
      email: emp.email || '',
      idCard: emp.idCard || '',
      mst: emp.mst || '',
      hireDate: emp.hireDate || '',
      workState: emp.workState || (emp.status === 'inactive' ? 'Nghỉ việc' : 'Đang làm'),
      note: emp.note || '',
      luongCB: Number(emp.luongCB || 0),
      luongBH: Number(emp.luongBH || 0),
      pcChiuThue: Number(emp.pcChiuThue || 0),
      pcKhongThue: Number(emp.pcKhongThue ?? 730000),
      soNPT: Number(emp.soNPT || 0),
      nganHang: emp.nganHang || '',
      stk: emp.stk || '',
    });
    setDetailModalOpen(true);
  };

  const handleOpenNewEmpModal = () => {
    setIsNewEmp(true);
    setDetailForm({
      employeeCode: '',
      employeeName: '',
      gender: 'Nam',
      birthDate: '',
      machineUserId: nextMachineId ? String(nextMachineId) : '',
      departmentName: selectedDept || '',
      title: '',
      phone: '',
      email: '',
      idCard: '',
      mst: '',
      hireDate: new Date().toISOString().slice(0, 10),
      workState: 'Đang làm',
      note: '',
      luongCB: 10000000,
      luongBH: 10000000,
      pcChiuThue: 0,
      pcKhongThue: 730000,
      soNPT: 0,
      nganHang: '',
      stk: '',
    });
    setDetailModalOpen(true);
  };

  const handleSaveDetail = async (e) => {
    e.preventDefault();
    if (!detailForm.employeeCode.trim() || !detailForm.employeeName.trim()) {
      showToast('Vui lòng nhập đầy đủ Mã nhân viên và Họ tên!', 'warning');
      return;
    }
    try {
      setIsSavingDetail(true);
      if (isNewEmp) {
        const mcc = Number(detailForm.machineUserId);
        if (!Number.isInteger(mcc) || mcc === 0) {
          showToast('Mã chấm công (User ID) phải là số nguyên khác 0 (có thể nhập số âm)!', 'warning');
          setIsSavingDetail(false);
          return;
        }
        await apiPost('/api/v1/employees', {
          employeeCode: detailForm.employeeCode.trim(),
          employeeName: detailForm.employeeName.trim(),
          machineUserId: mcc,
          departmentName: detailForm.departmentName.trim() || undefined,
          title: detailForm.title.trim() || undefined,
          phone: detailForm.phone.trim() || undefined,
          email: detailForm.email.trim() || undefined,
          status: detailForm.workState === 'Nghỉ việc' ? 'inactive' : 'active',
          action: 'upsert',
        });
      }
      await apiPatch(`/api/v1/employees/${encodeURIComponent(detailForm.employeeCode.trim())}/details`, {
        employeeName: detailForm.employeeName.trim(),
        gender: detailForm.gender,
        birthDate: detailForm.birthDate || undefined,
        departmentName: detailForm.departmentName.trim() || undefined,
        title: detailForm.title.trim(),
        phone: detailForm.phone.trim(),
        email: detailForm.email.trim(),
        idCard: detailForm.idCard.trim(),
        mst: detailForm.mst.trim(),
        hireDate: detailForm.hireDate || undefined,
        workState: detailForm.workState,
        note: detailForm.note.trim(),
        luongCB: Number(detailForm.luongCB || 0),
        luongBH: Number(detailForm.luongBH || 0),
        pcChiuThue: Number(detailForm.pcChiuThue || 0),
        pcKhongThue: Number(detailForm.pcKhongThue || 0),
        soNPT: Number(detailForm.soNPT || 0),
        nganHang: detailForm.nganHang.trim(),
        stk: detailForm.stk.trim(),
      });
      showToast(
        isNewEmp
          ? `Đã thêm hồ sơ nhân sự ${detailForm.employeeName} thành công!`
          : `Đã cập nhật hồ sơ chi tiết ${detailForm.employeeName}!`,
        'success',
      );
      setDetailModalOpen(false);
      loadEmployees();
    } catch (err) {
      showToast(`Lỗi lưu hồ sơ: ${err.message}`, 'error');
    } finally {
      setIsSavingDetail(false);
    }
  };

  const handleQuickToggleStatus = async (emp, ev) => {
    ev?.stopPropagation();
    const nextStatus = emp.status === 'inactive' ? 'active' : 'inactive';
    const msg =
      nextStatus === 'inactive'
        ? `Xác nhận đánh dấu "${emp.employeeName}" (${emp.employeeCode}) ĐÃ NGHỈ VIỆC?\n\nNhân sự này sẽ được ẩn khỏi Bảng chấm công, Bảng lương & Phân ca nhưng vẫn giữ nguyên dữ liệu lịch sử.`
        : `Khôi phục trạng thái ĐANG LÀM VIỆC cho "${emp.employeeName}" (${emp.employeeCode})?`;
    if (!window.confirm(msg)) return;
    try {
      await apiPatch(`/api/v1/employees/${encodeURIComponent(emp.employeeCode)}/status`, {
        status: nextStatus,
      });
      showToast(
        nextStatus === 'inactive'
          ? `Đã chuyển ${emp.employeeName} sang Đã nghỉ việc (ẩn khỏi bảng công/lương)`
          : `Đã khôi phục ${emp.employeeName} về Đang làm việc`,
        'success',
      );
      loadEmployees();
    } catch (err) {
      showToast(`Lỗi chuyển trạng thái: ${err.message}`, 'error');
    }
  };

  const handleBatchStatus = async (targetStatus) => {
    if (selectedCodes.length === 0) return;
    const label = targetStatus === 'inactive' ? 'ĐÃ NGHỈ VIỆC (ẩn khỏi bảng công/lương)' : 'ĐANG LÀM VIỆC';
    if (!window.confirm(`Xác nhận chuyển ${selectedCodes.length} nhân sự đã chọn sang trạng thái ${label}?`)) {
      return;
    }
    try {
      await apiPatch('/api/v1/employees/batch-status', {
        employeeCodes: selectedCodes,
        status: targetStatus,
      });
      showToast(`Đã cập nhật ${selectedCodes.length} nhân sự sang ${label}!`, 'success');
      loadEmployees();
    } catch (err) {
      showToast(`Lỗi cập nhật hàng loạt: ${err.message}`, 'error');
    }
  };

  const stats = useMemo(() => {
    const total = employees.length;
    const active = employees.filter((e) => e.status !== 'inactive').length;
    const inactive = employees.filter((e) => e.status === 'inactive').length;
    const unbound = employees.filter((e) => e.status !== 'inactive' && (!e.machineUserId || e.machineUserId === 0)).length;
    return { total, active, inactive, unbound };
  }, [employees]);

  const departments = useMemo(() => {
    if (Array.isArray(scopedDepts) && scopedDepts.length > 0) return scopedDepts;
    const set = new Set();
    employees.forEach((e) => {
      if (e.departmentName) set.add(e.departmentName);
    });
    return Array.from(set).sort();
  }, [employees, scopedDepts]);

  const filtered = useMemo(() => {
    return employees.filter((e) => {
      if (scopeDeptSet) {
        const empDept = String(e.departmentName || '').trim().toLowerCase();
        const isSelf = user?.employeeCode && e.employeeCode === user.employeeCode;
        if (!scopeDeptSet.has(empDept) && !isSelf) return false;
      }
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? e.status !== 'inactive' : e.status === 'inactive');
      const matchDept = !selectedDept || e.departmentName === selectedDept;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        (e.employeeName && e.employeeName.toLowerCase().includes(q)) ||
        (e.employeeCode && e.employeeCode.toLowerCase().includes(q)) ||
        (e.title && e.title.toLowerCase().includes(q)) ||
        String(e.machineUserId || '').includes(q);
      return matchStatus && matchDept && matchSearch;
    });
  }, [employees, statusFilter, selectedDept, search, scopeDeptSet, user?.employeeCode]);

  const handleExportExcel = () => {
    if (!filtered.length) {
      showToast('Không có dữ liệu nhân viên để xuất!', 'warning');
      return;
    }
    const headers = [
      'STT',
      'Mã NV',
      'Họ và tên',
      'Giới tính',
      'Ngày sinh',
      'Phòng ban',
      'Chức vụ',
      'Ngày vào làm',
      'Mã máy (ID)',
      'Lương cơ bản',
      'Lương đóng BH',
      'PC chịu thuế',
      'PC không thuế',
      'Số NPT',
      'Trạng thái',
      'MST',
      'CCCD',
      'Điện thoại',
      'Email',
      'Ngân hàng',
      'Số tài khoản',
      'Ghi chú',
    ];
    const rows = filtered.map((e, idx) => [
      idx + 1,
      e.employeeCode,
      e.employeeName,
      e.gender || 'Nam',
      e.birthDate || '',
      e.departmentName || '',
      e.title || '',
      e.hireDate || '',
      e.machineUserId || 0,
      Number(e.luongCB || 0),
      Number(e.luongBH || 0),
      Number(e.pcChiuThue || 0),
      Number(e.pcKhongThue || 0),
      Number(e.soNPT || 0),
      e.workState || (e.status === 'inactive' ? 'Nghỉ việc' : 'Đang làm'),
      e.mst || '',
      e.idCard || '',
      e.phone || '',
      e.email || '',
      e.nganHang || '',
      e.stk || '',
      e.note || '',
    ]);
    exportToExcel(`Danh_Sach_Nhan_Vien_${new Date().toISOString().slice(0, 10)}`, headers, rows, 'Nhan_Vien');
    showToast('Đã xuất danh sách nhân viên ra file Excel!', 'success');
  };

  const toggleSelectAll = () => {
    if (selectedCodes.length === filtered.length) {
      setSelectedCodes([]);
    } else {
      setSelectedCodes(filtered.map((e) => e.employeeCode));
    }
  };

  const toggleOne = (code, ev) => {
    ev.stopPropagation();
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  return (
    <div className="page">
      <Toast toasts={toasts} />
      <PageHeader
        title="Hồ sơ Nhân viên & Phòng ban"
        subtitle="Hồ sơ nhân sự chi tiết (Thông tin cá nhân, Công việc, Lương & Phụ cấp, Mã máy chấm công) — tự động ẩn nhân sự Đã nghỉ việc khỏi bảng công/lương"
        actions={
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button className="btn btn-secondary" onClick={handleExportExcel}>
              <Download size={15} /> Xuất Excel
            </button>
            <button className="btn btn-secondary" onClick={loadEmployees} disabled={loading}>
              <RefreshCw size={15} className={loading ? 'spin' : ''} /> Làm mới
            </button>
            {!readOnly && (
              <>
                <button className="btn btn-secondary" onClick={handleSyncFromDevice} disabled={isSyncingDevice}>
                  <RefreshCw size={15} className={isSyncingDevice ? 'spin' : ''} /> {isSyncingDevice ? 'Đang kéo...' : 'Kéo NV từ Máy CC'}
                </button>
                <button className="btn btn-secondary" onClick={handlePullHrm} disabled={isPulling}>
                  <Users size={15} /> {isPulling ? 'Đang kéo...' : 'Đồng bộ HRM'}
                </button>
                <button className="btn btn-primary" onClick={handleOpenNewEmpModal}>
                  <UserPlus size={15} /> Thêm nhân viên
                </button>
              </>
            )}
          </div>
        }
      />

      {/* 4 Thẻ KPI */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '16px' }}>
        <div
          className="panel"
          style={{ padding: '14px 18px', borderLeft: '4px solid #059669', cursor: 'pointer' }}
          onClick={() => setStatusFilter('active')}
        >
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#059669' }}>ĐANG LÀM VIỆC</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>{stats.active}</div>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Hiển thị trên Bảng công & Lương</div>
        </div>

        <div
          className="panel"
          style={{ padding: '14px 18px', borderLeft: '4px solid #dc2626', cursor: 'pointer' }}
          onClick={() => setStatusFilter('inactive')}
        >
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#dc2626' }}>ĐÃ NGHỈ VIỆC</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#dc2626', marginTop: '4px' }}>{stats.inactive}</div>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Đã ẩn khỏi bảng công, giữ lịch sử DB</div>
        </div>

        <div
          className="panel"
          style={{ padding: '14px 18px', borderLeft: '4px solid #2563eb', cursor: 'pointer' }}
          onClick={() => setStatusFilter('all')}
        >
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#2563eb' }}>TỔNG HỒ SƠ TRONG DB</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>{stats.total}</div>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{departments.length} phòng ban / phân xưởng</div>
        </div>

        <div className="panel" style={{ padding: '14px 18px', borderLeft: '4px solid #d97706' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#d97706' }}>CHƯA GẮN MÃ MÁY</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#d97706', marginTop: '4px' }}>{stats.unbound}</div>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Mã máy gợi ý tiếp theo: #{nextMachineId || '--'}</div>
        </div>
      </div>

      {/* Thanh lọc & Thao tác hàng loạt */}
      <div className="toolbar" style={{ flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
        <div className="toolbar-left" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '6px' }}>
            {[
              { id: 'active', label: `Đang làm (${stats.active})` },
              { id: 'inactive', label: `Đã nghỉ việc (${stats.inactive})` },
              { id: 'all', label: `Tất cả (${stats.total})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`btn btn-sm ${statusFilter === tab.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="search-box">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              className="form-control"
              placeholder="Tìm mã, tên, chức vụ, phòng ban..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-control"
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="">Tất cả phòng ban ({departments.length})</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {!readOnly && selectedCodes.length > 0 ? (
            <>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', fontWeight: 700 }}
                onClick={() => handleBatchStatus('inactive')}
              >
                <UserX size={14} /> Cho nghỉ việc ({selectedCodes.length})
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', fontWeight: 700 }}
                onClick={() => handleBatchStatus('active')}
              >
                <UserCheck size={14} /> Khôi phục ({selectedCodes.length})
              </button>
            </>
          ) : (
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Bấm vào dòng để xem & sửa hồ sơ chi tiết</span>
          )}
        </div>
      </div>

      {/* Bảng nhân sự theo mẫu Cham_cong_va_Tinh_luong.html */}
      <div className="card table-card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                {!readOnly && (
                  <th style={{ width: '36px', textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={filtered.length > 0 && selectedCodes.length === filtered.length}
                      onChange={toggleSelectAll}
                    />
                  </th>
                )}
                <th style={{ width: '75px' }}>Mã NV</th>
                <th>Họ và tên</th>
                <th>Phòng ban</th>
                <th>Ngày vào</th>
                <th>Mã máy</th>
                <th style={{ textAlign: 'right' }}>Lương cơ bản</th>
                <th style={{ textAlign: 'right' }}>Lương đóng BH</th>
                <th style={{ textAlign: 'center' }}>NPT</th>
                <th style={{ textAlign: 'center' }}>Trạng thái</th>
                {!readOnly && <th style={{ textAlign: 'center', width: '150px' }}>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={11} className="text-center py-8">Đang tải...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="text-center py-8">Không có nhân viên nào phù hợp.</td>
                </tr>
              ) : (
                filtered.map((e, i) => {
                  const isUnbound = !e.machineUserId || e.machineUserId === 0;
                  const isInactive = e.status === 'inactive';
                  const workState = e.workState || (isInactive ? 'Nghỉ việc' : 'Đang làm');

                  return (
                    <tr
                      key={`${e.employeeCode}-${e.machineUserId}-${i}`}
                      onClick={() => !readOnly && handleOpenDetailModal(e)}
                      style={{
                        cursor: readOnly ? 'default' : 'pointer',
                        opacity: isInactive ? 0.72 : 1,
                        background: isInactive ? '#fafafa' : undefined,
                      }}
                    >
                      {!readOnly && (
                        <td style={{ textAlign: 'center' }} onClick={(ev) => ev.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedCodes.includes(e.employeeCode)}
                            onChange={(ev) => toggleOne(e.employeeCode, ev)}
                          />
                        </td>
                      )}
                      <td><strong>{e.employeeCode}</strong></td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span
                            style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '50%',
                              background: isInactive ? '#f1f5f9' : '#e0f2fe',
                              color: isInactive ? '#64748b' : '#0369a1',
                              fontWeight: 700,
                              fontSize: '0.78rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {getInitials(e.employeeName)}
                          </span>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{e.employeeName}</div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{e.title || 'Nhân viên'}</div>
                          </div>
                        </div>
                      </td>
                      <td>{e.departmentName || '-'}</td>
                      <td style={{ fontSize: '0.82rem', color: '#475569' }}>{e.hireDate || '—'}</td>
                      <td>
                        {isUnbound ? (
                          <span className="badge badge-danger" style={{ backgroundColor: '#fef2f2', color: '#dc2626' }}>
                            Chưa gắn
                          </span>
                        ) : (
                          <span className="badge badge-info">#{e.machineUserId}</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatMoney(e.luongCB || 0)}</td>
                      <td style={{ textAlign: 'right', color: '#475569' }}>{formatMoney(e.luongBH || 0)}</td>
                      <td style={{ textAlign: 'center' }}>{e.soNPT || 0}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span
                          className="badge"
                          style={
                            workState === 'Nghỉ việc'
                              ? { background: '#fee2e2', color: '#b91c1c', fontWeight: 700 }
                              : workState === 'Thử việc'
                              ? { background: '#fef3c7', color: '#b45309', fontWeight: 700 }
                              : { background: '#dcfce7', color: '#15803d', fontWeight: 700 }
                          }
                        >
                          {workState}
                        </span>
                      </td>
                      {!readOnly && (
                        <td style={{ textAlign: 'center' }} onClick={(ev) => ev.stopPropagation()}>
                          <div style={{ display: 'inline-flex', gap: '4px' }}>
                            <button
                              className="btn btn-sm btn-secondary"
                              onClick={() => handleOpenDetailModal(e)}
                              title="Sửa hồ sơ chi tiết"
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              className="btn btn-sm btn-secondary"
                              onClick={(ev) => handleOpenEditModal(e, ev)}
                              title="Gắn / Đổi mã máy chấm công"
                            >
                              <KeyRound size={13} />
                            </button>
                            <button
                              className="btn btn-sm"
                              style={{
                                background: isInactive ? '#ecfdf5' : '#fef2f2',
                                color: isInactive ? '#059669' : '#dc2626',
                                border: `1px solid ${isInactive ? '#a7f3d0' : '#fecaca'}`,
                              }}
                              onClick={(ev) => handleQuickToggleStatus(e, ev)}
                              title={isInactive ? 'Khôi phục làm việc' : 'Đánh dấu đã nghỉ việc'}
                            >
                              {isInactive ? <UserCheck size={13} /> : <UserX size={13} />}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Gắn / Đổi Mã Máy Chấm Công */}
      {editingEmp && (
        <div className="modal-backdrop" onClick={() => setEditingEmp(null)}>
          <div className="modal-card" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <KeyRound size={18} color="#2563eb" />
                Gắn / Đổi Mã Máy Chấm Công
              </h3>
              <button className="btn-icon" onClick={() => setEditingEmp(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveBindMachineId}>
              <div className="modal-body" style={{ padding: '16px 20px' }}>
                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
                  <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Nhân viên:</div>
                  <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>
                    {editingEmp.employeeName} ({editingEmp.employeeCode})
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '4px' }}>
                    Phòng ban: {editingEmp.departmentName || 'Chưa phân bổ'} | Mã cũ:{' '}
                    <strong>{editingEmp.machineUserId || 'Chưa có'}</strong>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Mã số trên Máy chấm công (User ID mới) *</label>
                  <input
                    type="number"
                    className="form-control"
                    value={inputMachineId}
                    onChange={(e) => setInputMachineId(e.target.value)}
                    step="1"
                    required
                  />
                  <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '4px' }}>
                    Nhập số dương (trên máy chấm công) hoặc số âm (vd: -1, -2... cho nhân sự không chấm công tại máy). Có thể dùng lại mã của nhân viên đã nghỉ việc.
                  </div>
                  {nextMachineId && (
                    <div style={{ marginTop: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        style={{ padding: '3px 8px', fontSize: '0.78rem' }}
                        onClick={() => setInputMachineId(String(nextMachineId))}
                      >
                        Dùng số gợi ý tiếp theo (#{nextMachineId})
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer" style={{ padding: '12px 20px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingEmp(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSavingBind}>
                  <Check size={16} /> {isSavingBind ? 'Đang lưu...' : 'Lưu mã máy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Hồ Sơ Chi Tiết Nhân Viên 3 Phần (theo mẫu Cham_cong_va_Tinh_luong.html) */}
      {detailModalOpen && (
        <div className="modal-backdrop" onClick={() => setDetailModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: '760px', width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {isNewEmp ? <UserPlus size={18} color="#2563eb" /> : <Edit3 size={18} color="#2563eb" />}
                {isNewEmp ? 'Thêm nhân viên mới' : `Sửa thông tin nhân viên: ${detailForm.employeeName}`}
              </h3>
              <button className="btn-icon" onClick={() => setDetailModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveDetail}>
              <div className="modal-body" style={{ padding: '18px 22px', maxHeight: '72vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* Phần 1: Thông tin cá nhân */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 800, textTransform: 'uppercase', color: '#2563eb', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', marginBottom: '12px' }}>
                    <User size={15} /> Thông tin cá nhân
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px' }}>
                    <div className="form-group">
                      <label className="form-label">Mã nhân viên *</label>
                      <input
                        type="text"
                        className="form-control"
                        value={detailForm.employeeCode}
                        disabled={!isNewEmp}
                        onChange={(e) => setDetailForm({ ...detailForm, employeeCode: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Họ và tên *</label>
                      <input
                        type="text"
                        className="form-control"
                        value={detailForm.employeeName}
                        onChange={(e) => setDetailForm({ ...detailForm, employeeName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Giới tính</label>
                      <select
                        className="form-control"
                        value={detailForm.gender}
                        onChange={(e) => setDetailForm({ ...detailForm, gender: e.target.value })}
                      >
                        <option value="Nam">Nam</option>
                        <option value="Nữ">Nữ</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Ngày sinh</label>
                      <input
                        type="date"
                        className="form-control"
                        value={detailForm.birthDate}
                        onChange={(e) => setDetailForm({ ...detailForm, birthDate: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Số điện thoại</label>
                      <input
                        type="tel"
                        className="form-control"
                        value={detailForm.phone}
                        onChange={(e) => setDetailForm({ ...detailForm, phone: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Email</label>
                      <input
                        type="email"
                        className="form-control"
                        value={detailForm.email}
                        onChange={(e) => setDetailForm({ ...detailForm, email: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Số CCCD</label>
                      <input
                        type="text"
                        className="form-control"
                        value={detailForm.idCard}
                        onChange={(e) => setDetailForm({ ...detailForm, idCard: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Mã số thuế cá nhân</label>
                      <input
                        type="text"
                        className="form-control"
                        value={detailForm.mst}
                        onChange={(e) => setDetailForm({ ...detailForm, mst: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Phần 2: Công việc */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 800, textTransform: 'uppercase', color: '#059669', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', marginBottom: '12px' }}>
                    <Briefcase size={15} /> Công việc
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px' }}>
                    <div className="form-group">
                      <label className="form-label">Phòng ban</label>
                      <input
                        type="text"
                        list="dept-options-list"
                        className="form-control"
                        value={detailForm.departmentName}
                        onChange={(e) => setDetailForm({ ...detailForm, departmentName: e.target.value })}
                      />
                      <datalist id="dept-options-list">
                        {departments.map((d) => (
                          <option key={d} value={d} />
                        ))}
                      </datalist>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Chức vụ</label>
                      <input
                        type="text"
                        className="form-control"
                        value={detailForm.title}
                        onChange={(e) => setDetailForm({ ...detailForm, title: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Ngày vào làm</label>
                      <input
                        type="date"
                        className="form-control"
                        value={detailForm.hireDate}
                        onChange={(e) => setDetailForm({ ...detailForm, hireDate: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Trạng thái</label>
                      <select
                        className="form-control"
                        value={detailForm.workState}
                        onChange={(e) => setDetailForm({ ...detailForm, workState: e.target.value })}
                      >
                        <option value="Đang làm">Đang làm</option>
                        <option value="Thử việc">Thử việc</option>
                        <option value="Nghỉ việc">Nghỉ việc (Ẩn khỏi bảng công/lương)</option>
                      </select>
                    </div>
                    {isNewEmp && (
                      <div className="form-group">
                        <label className="form-label">Mã chấm công (User ID trên máy) *</label>
                        <input
                          type="number"
                          className="form-control"
                          value={detailForm.machineUserId}
                          onChange={(e) => setDetailForm({ ...detailForm, machineUserId: e.target.value })}
                          min="1"
                          required
                        />
                      </div>
                    )}
                    <div className="form-group" style={{ gridColumn: isNewEmp ? 'auto' : 'span 2' }}>
                      <label className="form-label">Ghi chú (VD: Ngày nghỉ việc, lý do...)</label>
                      <input
                        type="text"
                        className="form-control"
                        value={detailForm.note}
                        onChange={(e) => setDetailForm({ ...detailForm, note: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Phần 3: Lương & phụ cấp */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 800, textTransform: 'uppercase', color: '#7c3aed', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', marginBottom: '12px' }}>
                    <Wallet size={15} /> Lương & phụ cấp
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px' }}>
                    <div className="form-group">
                      <label className="form-label">Lương cơ bản (tháng) *</label>
                      <input
                        type="number"
                        className="form-control"
                        value={detailForm.luongCB}
                        onChange={(e) => setDetailForm({ ...detailForm, luongCB: Number(e.target.value) })}
                        min="0"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Lương đóng bảo hiểm</label>
                      <input
                        type="number"
                        className="form-control"
                        value={detailForm.luongBH}
                        onChange={(e) => setDetailForm({ ...detailForm, luongBH: Number(e.target.value) })}
                        min="0"
                      />
                      <small style={{ color: '#64748b', fontSize: '0.73rem' }}>Để 0 nếu không tham gia BHXH</small>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Phụ cấp chịu thuế</label>
                      <input
                        type="number"
                        className="form-control"
                        value={detailForm.pcChiuThue}
                        onChange={(e) => setDetailForm({ ...detailForm, pcChiuThue: Number(e.target.value) })}
                        min="0"
                      />
                      <small style={{ color: '#64748b', fontSize: '0.73rem' }}>Trách nhiệm, xăng xe, nhà ở...</small>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Phụ cấp không chịu thuế</label>
                      <input
                        type="number"
                        className="form-control"
                        value={detailForm.pcKhongThue}
                        onChange={(e) => setDetailForm({ ...detailForm, pcKhongThue: Number(e.target.value) })}
                        min="0"
                      />
                      <small style={{ color: '#64748b', fontSize: '0.73rem' }}>Ăn ca, điện thoại theo quy chế...</small>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Số người phụ thuộc</label>
                      <input
                        type="number"
                        className="form-control"
                        value={detailForm.soNPT}
                        onChange={(e) => setDetailForm({ ...detailForm, soNPT: Number(e.target.value) })}
                        min="0"
                        step="1"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Ngân hàng</label>
                      <input
                        type="text"
                        className="form-control"
                        value={detailForm.nganHang}
                        onChange={(e) => setDetailForm({ ...detailForm, nganHang: e.target.value })}
                        placeholder="VD: Vietcombank, BIDV, Techcombank..."
                      />
                    </div>
                    <div className="form-group" style={{ gridColumn: 'span 2' }}>
                      <label className="form-label">Số tài khoản</label>
                      <input
                        type="text"
                        className="form-control"
                        value={detailForm.stk}
                        onChange={(e) => setDetailForm({ ...detailForm, stk: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer" style={{ padding: '14px 22px', display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid #eef0f5' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDetailModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSavingDetail}>
                  <Save size={15} /> {isSavingDetail ? 'Đang lưu...' : 'Lưu hồ sơ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Đồng bộ Nhân sự từ DKPharma App API */}
      {dkSyncModalOpen && (
        <div className="modal-backdrop" onClick={() => setDkSyncModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: '880px', width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Users size={18} color="#2563eb" />
                Đồng bộ Nhân sự từ DKPharma App API
              </h3>
              <button className="btn-icon" onClick={() => setDkSyncModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ padding: '18px 22px', maxHeight: '75vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', padding: '10px 14px', borderRadius: '8px', fontSize: '0.82rem', color: '#1e3a8a' }}>
                <strong>Quy tắc đối soát 1-1:</strong> Hệ thống khớp trực tiếp <code>user.username</code> (DKPharma API) = <code>MaNhanVien</code> (Chấm công). Tuyệt đối <b>không ghi đè mất</b> Mã máy chấm công vân tay (<code>MaChamCong</code>), Lương và Bậc tay nghề đang có.
              </div>

              <form onSubmit={handlePreviewDkpharma} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Server API URL</label>
                    <input
                      type="text"
                      className="form-control"
                      value={dkSyncForm.baseUrl}
                      onChange={(e) => setDkSyncForm({ ...dkSyncForm, baseUrl: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">App ID (tùy chọn, trống = /users/with-deleted)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="VD: 1 (hoặc để trống)"
                      value={dkSyncForm.appId}
                      onChange={(e) => setDkSyncForm({ ...dkSyncForm, appId: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Tài khoản DKPharma (Username)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Mã NV đăng nhập..."
                      value={dkSyncForm.username}
                      onChange={(e) => setDkSyncForm({ ...dkSyncForm, username: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Mật khẩu DKPharma</label>
                    <input
                      type="password"
                      className="form-control"
                      placeholder="••••••••"
                      value={dkSyncForm.password}
                      onChange={(e) => setDkSyncForm({ ...dkSyncForm, password: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Hoặc Bearer Token trực tiếp</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="eyJ... (tùy chọn)"
                      value={dkSyncForm.token}
                      onChange={(e) => setDkSyncForm({ ...dkSyncForm, token: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={dkSyncLoading}>
                    <RefreshCw size={14} className={dkSyncLoading ? 'spin' : ''} /> 1. Kéo & Đối soát xem trước
                  </button>
                </div>
              </form>

              {dkSyncPreview && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '0.82rem' }}>
                    <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontWeight: 700 }}>
                      Tổng kéo về: {dkSyncPreview.totalFetched}
                    </span>
                    <span className="badge" style={{ background: '#dcfce7', color: '#15803d', fontWeight: 700 }}>
                      Cập nhật: {dkSyncPreview.counts?.update || 0}
                    </span>
                    <span className="badge" style={{ background: '#dbeafe', color: '#1d4ed8', fontWeight: 700 }}>
                      Thêm mới: {dkSyncPreview.counts?.insert || 0}
                    </span>
                    <span className="badge" style={{ background: '#fee2e2', color: '#b91c1c', fontWeight: 700 }}>
                      Nghỉ việc (ẩn bảng): {dkSyncPreview.counts?.deactivate || 0}
                    </span>
                  </div>

                  <div className="table-responsive" style={{ maxHeight: '300px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    <table className="data-table" style={{ fontSize: '0.78rem' }}>
                      <thead>
                        <tr>
                          <th>Mã NV (username)</th>
                          <th>Họ và tên</th>
                          <th>Phòng ban</th>
                          <th>Chức vụ</th>
                          <th>Mã máy cũ</th>
                          <th>Trạng thái App</th>
                          <th>Hành động</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dkSyncPreview.items.map((it) => (
                          <tr key={it.employeeCode}>
                            <td><strong>{it.employeeCode}</strong></td>
                            <td>{it.employeeName}</td>
                            <td>{it.departmentName || '—'}</td>
                            <td>{it.title || '—'}</td>
                            <td>{it.existingMachineUserId ? `#${it.existingMachineUserId}` : 'Chưa có'}</td>
                            <td>{it.dkpharmaStatus === 'active' ? 'Hoạt động' : 'Đã xóa / Nghỉ'}</td>
                            <td>
                              <span
                                className="badge"
                                style={{
                                  fontWeight: 700,
                                  background:
                                    it.action === 'UPDATE'
                                      ? '#dcfce7'
                                      : it.action === 'INSERT'
                                      ? '#dbeafe'
                                      : it.action === 'DEACTIVATE'
                                      ? '#fee2e2'
                                      : '#f1f5f9',
                                  color:
                                    it.action === 'UPDATE'
                                      ? '#15803d'
                                      : it.action === 'INSERT'
                                      ? '#1d4ed8'
                                      : it.action === 'DEACTIVATE'
                                      ? '#b91c1c'
                                      : '#64748b',
                                }}
                              >
                                {it.action === 'UPDATE'
                                  ? 'Cập nhật'
                                  : it.action === 'INSERT'
                                  ? 'Thêm mới'
                                  : it.action === 'DEACTIVATE'
                                  ? 'Đánh dấu nghỉ'
                                  : 'Bỏ qua'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ padding: '14px 22px', display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid #eef0f5' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setDkSyncModalOpen(false)}>
                Đóng
              </button>
              {dkSyncPreview && (
                <button type="button" className="btn btn-primary" disabled={dkSyncLoading} onClick={handleApplyDkpharma}>
                  <Check size={15} /> 2. Xác nhận Đồng bộ vào DB
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
