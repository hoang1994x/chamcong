import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Settings,
  Clock,
  Sliders,
  Briefcase,
  Calendar,
  MapPin,
  Factory,
  Award,
  Target,
  BookOpen,
  Calculator,
  Users,
  ShieldCheck,
  Fingerprint,
  Lock,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Save,
  X,
  ExternalLink,
  ChevronRight,
  Shield,
  UserCheck,
  Key,
  Receipt,
  Unlock,
} from 'lucide-react';
import SalaryModeTab from '../components/SalaryModeTab';
import { useAuth } from '../context/AuthContext';
import { ROLES, isReadOnly } from '../config/roles';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import { apiGet, apiPost, apiPut, apiPatch, apiDelete, thisMonthStr } from '../api';

// Tái sử dụng các module cấu hình hiện có
import SettingsPage from './SettingsPage';
import SalaryGradeP2Page from './SalaryGradeP2Page';
import DeviceManagerPage from './DeviceManagerPage';
import PeriodLockPage from './PeriodLockPage';
import DailyShiftPlanPage from './DailyShiftPlanPage';

export default function SystemSettingsPage() {
  const { user, rolesMap, roleList, rbacModules, refreshRoles, hasPermission } = useAuth();
  const role = user?.role;
  const navigate = useNavigate();
  const { toasts, showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // Tab ban đầu lấy từ query param ?tab=... hoặc mặc định là 'shifts'
  const currentTab = searchParams.get('tab') || 'shifts';

  const SETTING_GROUPS = useMemo(
    () => [
      {
        id: 'attendance',
        title: 'CẤU HÌNH CHẤM CÔNG & CA',
        items: [
          {
            id: 'shifts',
            label: 'Ca làm việc & Nhận diện ca',
            icon: Clock,
            desc: 'Quản lý danh mục các ca (Ca 1, Ca HC, Ca 2), giờ vào/ra chuẩn hóa và trừ nghỉ trưa',
            roles: ['admin', 'hr', 'director'],
          },
          {
            id: 'general',
            label: 'Quy tắc chấm công chung',
            icon: Sliders,
            desc: 'Số giờ công chuẩn/ngày (8h), ngày làm việc trong tuần, số phút ân hạn đi muộn/về sớm',
            roles: ['admin', 'hr', 'director'],
          },
          {
            id: 'assignments',
            label: 'Phân ca & Điều động bộ phận',
            icon: Briefcase,
            desc: 'Trưởng bộ phận / HR cài đặt phân ca từng ngày, ca linh hoạt, điều động hỗ trợ & giờ Hành chính',
            roles: ['admin', 'hr', 'director', 'manager'],
          },
          {
            id: 'holidays',
            label: 'Ngày lễ & Nghỉ bù',
            icon: Calendar,
            desc: 'Danh mục các ngày lễ hưởng nguyên lương trong năm và thiết lập lịch nghỉ bù',
            roles: ['admin', 'hr', 'director'],
          },
          {
            id: 'locations',
            label: 'Vị trí GPS & Bán kính chấm công',
            icon: MapPin,
            desc: 'Cấu hình tọa độ văn phòng, xưởng sản xuất, bán kính cho phép và Wi-Fi chấm công di động',
            roles: ['admin', 'hr', 'director'],
          },
        ],
      },
      {
        id: 'salary',
        title: 'CẤU HÌNH LƯƠNG & NĂNG LỰC',
        items: [
          {
            id: 'salary-mode',
            label: 'Phân loại tính lương (SP / HC)',
            icon: Users,
            desc: 'Thiết lập thủ công từng nhân sự (ví dụ Tổ trưởng, Quản đốc...) tính theo Lương Khoán SP hay Hành chính',
            roles: ['admin', 'hr', 'manager', 'director'],
          },
          {
            id: 'piecework',
            label: 'Lương khoán & Bậc tay nghề',
            icon: Factory,
            desc: 'Đơn giá khoán, mốc hệ số hỗ trợ theo xưởng và bậc tay nghề công nhân (Quản lý xưởng & Admin)',
            roles: ['admin', 'manager', 'director'],
          },
          {
            id: 'grades',
            label: 'Ngạch bậc lương P1',
            icon: Award,
            desc: 'Bảng ngạch lương chuẩn theo chức danh, mức lương P1 và tiêu chuẩn chức danh',
            roles: ['admin', 'hr', 'director'],
          },
          {
            id: 'positions',
            label: 'Khung tiêu chuẩn vị trí',
            icon: Target,
            desc: 'Bộ tiêu chuẩn năng lực đòi hỏi cho từng vị trí chức danh công việc',
            roles: ['admin', 'hr', 'director'],
          },
          {
            id: 'dictionary',
            label: 'Từ điển năng lực & Hành vi',
            icon: BookOpen,
            desc: 'Bộ tiêu chí năng lực, hành vi vi mô từng cấp độ 1-5 và cơ chế cộng điểm vi mô 0.2',
            roles: ['admin', 'hr', 'director'],
          },
          {
            id: 'tax-policy',
            label: 'Chính sách Thuế & BHXH',
            icon: Calculator,
            desc: 'Tỷ lệ trích đóng BHXH, BHYT, BHTN, mức giảm trừ gia cảnh, công chuẩn và hệ số OT',
            roles: ['admin', 'hr', 'director'],
          },
          {
            id: 'salaries',
            label: 'Hồ sơ Lương & Người phụ thuộc',
            icon: Users,
            desc: 'Thiết lập mức lương cơ bản, lương đóng BHXH, mã số thuế và số người phụ thuộc giảm trừ gia cảnh của từng nhân viên',
            roles: ['admin', 'hr', 'director'],
          },
        ],
      },
      {
        id: 'users',
        title: 'NGƯỜI DÙNG & PHÂN QUYỀN',
        items: [
          {
            id: 'accounts',
            label: 'Người dùng & Tài khoản',
            icon: Users,
            desc: 'Danh sách tài khoản người dùng, đổi mật khẩu và gán vai trò truy cập',
            roles: ['admin', 'hr'],
          },
          {
            id: 'permissions',
            label: 'Quản lý Nhóm quyền (RBAC)',
            icon: ShieldCheck,
            desc: 'Ma trận phân quyền chi tiết cho 5 vai trò: Admin, HR, Ban giám đốc, Quản lý, Nhân viên',
            roles: ['admin', 'hr', 'director'],
          },
        ],
      },
      {
        id: 'operations',
        title: 'THIẾT BỊ & VẬN HÀNH',
        items: [
          {
            id: 'payslip-access',
            label: 'Mở/Khóa xem Phiếu Lương',
            icon: Receipt,
            desc: 'Admin kích hoạt mở/khóa xem phiếu lương hàng tháng và phân quyền những thành phần được xem',
            roles: ['admin'],
          },
          {
            id: 'devices',
            label: 'Máy chấm công & Kết nối',
            icon: Fingerprint,
            desc: 'Trạng thái kết nối máy chấm công Ronald Jack qua TCP/IP, kiểm tra IP và đồng bộ tức thì',
            roles: ['admin', 'hr'],
          },
          {
            id: 'period-lock',
            label: 'Chốt kỳ công & Khóa số liệu',
            icon: Lock,
            desc: 'Khóa dữ liệu bảng chấm công và bảng lương theo tháng để ngăn chặn chỉnh sửa hồi tố',
            roles: ['admin', 'hr', 'director'],
          },
        ],
      },
    ],
    [],
  );

  const canViewSettingTab = (item) => {
    if (!role || role === 'admin') return true;
    if (item.id === 'payslip-access') return item.roles.includes(role);
    const subKey =
      item.id === 'permissions'
        ? 'settings.permissions'
        : item.id === 'accounts'
        ? 'settings.accounts'
        : `settings.${item.id.replace(/-/g, '_')}`;
    if (rolesMap?.[role]?.permissions?.[subKey]) {
      return hasPermission(subKey, 'view');
    }
    return item.roles.includes(role);
  };

  // Tìm tab hiện tại hợp lệ với quyền của user
  const activeItem = useMemo(() => {
    const allowedItems = [];
    for (const group of SETTING_GROUPS) {
      for (const item of group.items) {
        if (canViewSettingTab(item)) {
          allowedItems.push(item);
        }
      }
    }
    const found = allowedItems.find((i) => i.id === currentTab);
    return found || allowedItems[0] || SETTING_GROUPS[0].items[0];
  }, [SETTING_GROUPS, currentTab, role, rolesMap]);

  const effectiveTab = activeItem.id;

  const handleSelectTab = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  // State Mở/Khóa xem Phiếu Lương theo tháng
  const [payslipMonth, setPayslipMonth] = useState(thisMonthStr());
  const [payslipConfig, setPayslipConfig] = useState({
    monthPeriod: thisMonthStr(),
    isOpen: false,
    allowedRoles: ['employee', 'manager', 'hr', 'director'],
    allowedDepartments: [],
    noticeMessage:
      'Phiếu lương tháng này đang được khóa để kiểm tra. Vui lòng chờ Admin kích hoạt mở xem.',
  });
  const [payslipHistory, setPayslipHistory] = useState([]);
  const [allDeptsForPayslip, setAllDeptsForPayslip] = useState([]);
  const [savingPayslipAccess, setSavingPayslipAccess] = useState(false);

  const loadPayslipAccess = async (m) => {
    try {
      const [cfg, hist, emps] = await Promise.all([
        apiGet(`/api/v1/payroll/payslip-access?month=${m}`),
        apiGet('/api/v1/payroll/payslip-access'),
        apiGet('/api/v1/employees').catch(() => []),
      ]);
      if (cfg) setPayslipConfig(cfg);
      if (Array.isArray(hist)) setPayslipHistory(hist);
      const empArr = Array.isArray(emps) ? emps : emps?.records || [];
      const dSet = new Set();
      empArr.forEach((e) => {
        const d = (e.departmentName || e.TenPhongBan || '').trim();
        if (d) dSet.add(d);
      });
      setAllDeptsForPayslip(Array.from(dSet).sort());
    } catch (err) {
      showToast(`Lỗi tải cấu hình phiếu lương: ${err.message}`, 'error');
    }
  };

  useEffect(() => {
    if (effectiveTab === 'payslip-access' && role === 'admin') {
      loadPayslipAccess(payslipMonth);
    }
  }, [effectiveTab, payslipMonth, role]);

  const handleSavePayslipAccess = async (overrideOpen) => {
    try {
      setSavingPayslipAccess(true);
      const nextIsOpen = typeof overrideOpen === 'boolean' ? overrideOpen : payslipConfig.isOpen;
      const saved = await apiPost('/api/v1/payroll/payslip-access', {
        monthPeriod: payslipMonth,
        isOpen: nextIsOpen,
        allowedRoles: payslipConfig.allowedRoles || [],
        allowedDepartments: payslipConfig.allowedDepartments || [],
        noticeMessage: payslipConfig.noticeMessage || '',
      });
      setPayslipConfig(saved);
      showToast(
        nextIsOpen
          ? `Đã MỞ xem Phiếu lương tháng ${payslipMonth}!`
          : `Đã KHÓA xem Phiếu lương tháng ${payslipMonth}!`,
        nextIsOpen ? 'success' : 'info',
      );
      loadPayslipAccess(payslipMonth);
    } catch (err) {
      showToast(`Lỗi lưu cấu hình phiếu lương: ${err.message}`, 'error');
    } finally {
      setSavingPayslipAccess(false);
    }
  };

  const togglePayslipRole = (rKey) => {
    setPayslipConfig((prev) => {
      const cur = prev.allowedRoles || [];
      const next = cur.includes(rKey) ? cur.filter((k) => k !== rKey) : [...cur, rKey];
      return { ...prev, allowedRoles: next };
    });
  };

  const togglePayslipDept = (deptName) => {
    setPayslipConfig((prev) => {
      const cur = prev.allowedDepartments || [];
      const next = cur.includes(deptName)
        ? cur.filter((d) => d !== deptName)
        : [...cur, deptName];
      return { ...prev, allowedDepartments: next };
    });
  };

  // State tài khoản & phân quyền động
  const [accounts, setAccounts] = useState([]);
  const [employeesList, setEmployeesList] = useState([]);
  const [isSyncingAccs, setIsSyncingAccs] = useState(false);

  const [accountSearch, setAccountSearch] = useState('');
  const [editingAccount, setEditingAccount] = useState(null);
  const [accountForm, setAccountForm] = useState({
    username: '',
    fullName: '',
    role: 'employee',
    department: '',
    employeeCode: '',
    allowedDepartments: '',
    password: '',
    active: true,
  });

  // State ma trận phân quyền động (tab permissions)
  const [selectedRoleKey, setSelectedRoleKey] = useState('employee');
  const [draftPermissions, setDraftPermissions] = useState({});
  const [isSavingRole, setIsSavingRole] = useState(false);
  const [roleModal, setRoleModal] = useState(null); // null | { isNew, roleKey, label, description, dataScope, color, bgColor }

  const selectedRoleObj = useMemo(
    () => roleList.find((r) => (r.roleKey || r.key) === selectedRoleKey) || roleList[0] || null,
    [roleList, selectedRoleKey],
  );

  useEffect(() => {
    if (selectedRoleObj?.permissions) {
      setDraftPermissions(JSON.parse(JSON.stringify(selectedRoleObj.permissions)));
    }
  }, [selectedRoleObj]);

  const loadAccounts = async () => {
    try {
      const rows = await apiGet('/api/v1/settings/accounts');
      setAccounts(
        (rows || []).map((a) => ({
          ...a,
          roleLabel: rolesMap?.[a.role]?.label || ROLES[a.role]?.label || a.role,
          status: a.active ? 'active' : 'inactive',
        })),
      );
    } catch (err) {
      showToast(`Lỗi tải tài khoản: ${err.message}`, 'error');
    }
  };

  const loadEmployeesForAccount = async () => {
    try {
      const rows = await apiGet('/api/v1/employees');
      setEmployeesList((rows || []).filter((e) => e.status !== 'inactive'));
    } catch {}
  };

  useEffect(() => {
    if (effectiveTab === 'accounts') {
      loadAccounts();
      loadEmployeesForAccount();
    }
    if (effectiveTab === 'permissions') {
      refreshRoles();
    }
  }, [effectiveTab]);

  const filteredAccounts = useMemo(() => {
    if (!accountSearch.trim()) return accounts;
    const q = accountSearch.toLowerCase();
    return accounts.filter(
      (a) =>
        a.username.toLowerCase().includes(q) ||
        a.fullName.toLowerCase().includes(q) ||
        (a.employeeCode || '').toLowerCase().includes(q) ||
        (a.department || '').toLowerCase().includes(q) ||
        (a.roleLabel || '').toLowerCase().includes(q),
    );
  }, [accounts, accountSearch]);

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!accountForm.username || !accountForm.fullName) {
      showToast('Vui lòng nhập tên đăng nhập và họ tên', 'warn');
      return;
    }
    try {
      await apiPost('/api/v1/settings/accounts', {
        id: editingAccount?.id || undefined,
        username: accountForm.username.trim(),
        fullName: accountForm.fullName.trim(),
        role: accountForm.role,
        department: accountForm.department || '',
        employeeCode: accountForm.employeeCode?.trim() || '',
        allowedDepartments: accountForm.allowedDepartments?.trim() || '',
        password: accountForm.password || undefined,
        active: accountForm.active !== false,
      });
      showToast(
        editingAccount?.id ? 'Cập nhật tài khoản thành công' : 'Thêm tài khoản người dùng mới thành công',
        'success',
      );
      setEditingAccount(null);
      loadAccounts();
    } catch (err) {
      showToast(`Lỗi lưu tài khoản: ${err.message}`, 'error');
    }
  };

  const handleToggleAccount = async (acc) => {
    try {
      await apiPatch(`/api/v1/settings/accounts/${acc.id}/toggle`, { active: !acc.active });
      showToast(
        !acc.active ? `Đã mở khóa tài khoản ${acc.username}` : `Đã khóa tài khoản ${acc.username}`,
        'info',
      );
      loadAccounts();
    } catch (err) {
      showToast(`Lỗi cập nhật trạng thái: ${err.message}`, 'error');
    }
  };

  const handleSyncAccountsFromEmployees = async () => {
    try {
      setIsSyncingAccs(true);
      const res = await apiPost('/api/v1/settings/accounts/sync-employees', {});
      showToast(
        `Đã đồng bộ từ DS nhân viên: tạo mới ${res?.createdCount ?? 0} tài khoản.`,
        res?.createdCount > 0 ? 'success' : 'info',
      );
      loadAccounts();
    } catch (err) {
      showToast(`Lỗi đồng bộ tài khoản: ${err.message}`, 'error');
    } finally {
      setIsSyncingAccs(false);
    }
  };

  const handleDeleteAccount = async (id) => {
    if (!window.confirm('Bạn có chắc muốn xóa tài khoản này?')) return;
    try {
      await apiDelete(`/api/v1/settings/accounts/${id}`);
      showToast('Đã xóa tài khoản', 'info');
      loadAccounts();
    } catch (err) {
      showToast(`Lỗi xóa tài khoản: ${err.message}`, 'error');
    }
  };

  const toggleModulePerm = (modKey, field, value) => {
    setDraftPermissions((prev) => {
      const cur = prev[modKey] || {
        view: false,
        create: false,
        edit: false,
        delete: false,
        approve: false,
        export: false,
        scope: selectedRoleObj?.dataScope || 'self',
      };
      const next = { ...cur, [field]: value };
      // Khi tắt "Xem": GIỮ NGUYÊN các quyền create/edit/delete/approve/export đã cấu hình
      // để khi bật lại "Xem" không phải chọn lại từ đầu (AuthContext sẽ tự khóa thao tác khi !view).
      // Nếu bật bất kỳ thao tác nào thì tự động bật Xem
      if (field !== 'view' && field !== 'scope' && value) {
        next.view = true;
      }
      return { ...prev, [modKey]: next };
    });
  };

  const setModuleAll = (mod, enable) => {
    setDraftPermissions((prev) => {
      const cur = prev[mod.key] || { scope: selectedRoleObj?.dataScope || 'self' };
      const next = {
        ...cur,
        view: enable,
        create: enable && mod.actions.includes('create'),
        edit: enable && mod.actions.includes('edit'),
        delete: enable && mod.actions.includes('delete'),
        approve: enable && mod.actions.includes('approve'),
        export: enable && mod.actions.includes('export'),
      };
      return { ...prev, [mod.key]: next };
    });
  };

  const handleSaveRolePermissions = async () => {
    if (!selectedRoleObj) return;
    try {
      setIsSavingRole(true);
      await apiPost('/api/v1/settings/roles', {
        roleKey: selectedRoleObj.roleKey || selectedRoleObj.key,
        label: selectedRoleObj.label,
        description: selectedRoleObj.description,
        dataScope: selectedRoleObj.dataScope,
        color: selectedRoleObj.color,
        bgColor: selectedRoleObj.bgColor,
        sortOrder: selectedRoleObj.sortOrder,
        permissions: draftPermissions,
      });
      await refreshRoles();
      showToast(`Đã lưu ma trận phân quyền cho vai trò "${selectedRoleObj.label}"!`, 'success');
    } catch (err) {
      showToast(`Lỗi lưu phân quyền: ${err.message}`, 'error');
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleSaveRoleMeta = async (e) => {
    e.preventDefault();
    if (!roleModal) return;
    try {
      setIsSavingRole(true);
      const saved = await apiPost('/api/v1/settings/roles', {
        roleKey: roleModal.roleKey,
        label: roleModal.label,
        description: roleModal.description,
        dataScope: roleModal.dataScope,
        color: roleModal.color,
        bgColor: roleModal.bgColor,
        permissions: roleModal.isNew ? {} : draftPermissions,
      });
      await refreshRoles();
      if (saved?.roleKey) setSelectedRoleKey(saved.roleKey);
      setRoleModal(null);
      showToast(
        roleModal.isNew ? `Đã tạo vai trò "${roleModal.label}"!` : `Đã cập nhật vai trò "${roleModal.label}"!`,
        'success',
      );
    } catch (err) {
      showToast(`Lỗi lưu vai trò: ${err.message}`, 'error');
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleDeleteCustomRole = async (roleObj) => {
    const key = roleObj.roleKey || roleObj.key;
    if (!window.confirm(`Bạn có chắc muốn xóa vai trò "${roleObj.label}" (${key})?`)) return;
    try {
      await apiDelete(`/api/v1/settings/roles/${encodeURIComponent(key)}`);
      await refreshRoles();
      setSelectedRoleKey('employee');
      showToast(`Đã xóa vai trò "${roleObj.label}"`, 'info');
    } catch (err) {
      showToast(`Không thể xóa: ${err.message}`, 'error');
    }
  };

  const handleResetDefaultRoles = async () => {
    if (!window.confirm('Khôi phục ma trận quyền mặc định cho 5 vai trò gốc (các vai trò tự tạo vẫn được giữ nguyên)?')) {
      return;
    }
    try {
      await apiPost('/api/v1/settings/roles/reset-defaults', {});
      await refreshRoles();
      showToast('Đã khôi phục phân quyền mặc định cho 5 vai trò gốc!', 'success');
    } catch (err) {
      showToast(`Lỗi khôi phục: ${err.message}`, 'error');
    }
  };

  const IconActive = activeItem.icon;

  return (
    <div className="page" style={{ padding: '20px 24px', background: '#f8fafc', minHeight: '100vh' }}>
      <Toast toasts={toasts} />

      {/* Header trang Cài đặt & Cấu hình hệ thống */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: '#eff6ff',
              color: '#1d4ed8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
            }}
          >
            <Settings size={24} />
          </div>
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: '1.4rem',
                fontWeight: 800,
                color: '#0f172a',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              Cài đặt & Cấu hình hệ thống
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.86rem', color: '#64748b' }}>
              Trung tâm quản trị tập trung: Ca làm việc, Lương khoán SP, Ngạch lương P1, Từ điển năng lực, Thiết bị & Phân quyền
            </p>
          </div>
        </div>

        {/* Quick Role Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              fontSize: '0.8rem',
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: '20px',
              background: role === 'admin' ? '#fef3c7' : '#ecfdf5',
              color: role === 'admin' ? '#b45309' : '#047857',
              border: `1px solid ${role === 'admin' ? '#fde68a' : '#a7f3d0'}`,
            }}
          >
            Đang quản trị: {ROLES[role]?.label || role}
          </span>
        </div>
      </div>

      {/* Main 2-Column Split Layout */}
      <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
        {/* CỘT TRÁI: Vertical Sub-Navigation Menu */}
        <div
          style={{
            width: '280px',
            flexShrink: 0,
            background: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '16px 10px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            position: 'sticky',
            top: '80px',
            maxHeight: 'calc(100vh - 110px)',
            overflowY: 'auto',
          }}
        >
          {SETTING_GROUPS.map((group) => {
            const permittedItems = group.items.filter((item) => canViewSettingTab(item));
            if (permittedItems.length === 0) return null;

            return (
              <div key={group.id} style={{ marginBottom: '16px' }}>
                <div
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    color: '#94a3b8',
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    padding: '6px 12px',
                  }}
                >
                  {group.title}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  {permittedItems.map((item) => {
                    const Icon = item.icon;
                    const isCurrent = effectiveTab === item.id;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTab(item.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: 'none',
                          background: isCurrent ? '#eff6ff' : 'transparent',
                          color: isCurrent ? '#1d4ed8' : '#334155',
                          fontWeight: isCurrent ? 700 : 500,
                          fontSize: '0.88rem',
                          textAlign: 'left',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                        onMouseEnter={(e) => {
                          if (!isCurrent) e.currentTarget.style.background = '#f8fafc';
                        }}
                        onMouseLeave={(e) => {
                          if (!isCurrent) e.currentTarget.style.background = 'transparent';
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <Icon size={17} style={{ color: isCurrent ? '#1d4ed8' : '#64748b' }} />
                          <span>{item.label}</span>
                        </div>
                        {isCurrent && <ChevronRight size={15} style={{ color: '#1d4ed8' }} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* CỘT PHẢI: Main Content Work Area */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            overflowX: 'hidden',
            background: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '24px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            minHeight: 'calc(100vh - 110px)',
          }}
        >
          {/* Header của Tab đang chọn */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #e2e8f0',
              paddingBottom: '16px',
              marginBottom: '20px',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 8,
                  background: '#eff6ff',
                  color: '#1d4ed8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconActive size={20} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.18rem', fontWeight: 700, color: '#0f172a' }}>
                  {activeItem.label}
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: '#64748b' }}>
                  {activeItem.desc}
                </p>
              </div>
            </div>

            {/* Quick action buttons per tab */}
            {currentTab === 'accounts' && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleSyncAccountsFromEmployees}
                  disabled={isSyncingAccs}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem' }}
                >
                  <RefreshCw size={15} className={isSyncingAccs ? 'spin' : ''} />
                  {isSyncingAccs ? 'Đang đồng bộ...' : 'Tạo TK từ DS Nhân viên'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setEditingAccount({});
                    setAccountForm({
                      username: '',
                      fullName: '',
                      role: 'employee',
                      department: '',
                      employeeCode: '',
                      allowedDepartments: '',
                      password: '',
                      active: true,
                    });
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem' }}
                >
                  <Plus size={16} /> Thêm tài khoản
                </button>
              </div>
            )}
          </div>

          {/* NỘI DUNG TỪNG TAB */}

          {/* 0. Tab Phân ca & Điều động bộ phận (Ma trận từng người từng ngày + Ca linh hoạt + Hỗ trợ + Giờ HC) */}
          {effectiveTab === 'assignments' && (
            <div>
              <DailyShiftPlanPage embedded={true} />
            </div>
          )}

          {/* 1. Nhóm Chấm công & Ca & Thuế (Tích hợp từ SettingsPage) */}
          {(effectiveTab === 'shifts' ||
            effectiveTab === 'general' ||
            effectiveTab === 'holidays' ||
            effectiveTab === 'locations' ||
            effectiveTab === 'tax-policy' ||
            effectiveTab === 'salaries') && (
            <div>
              <SettingsPage embeddedTab={effectiveTab} />
            </div>
          )}

          {/* 2. Nhóm Lương Khoán & Năng Lực (Tích hợp từ SalaryGradeP2Page) */}
          {effectiveTab === 'salary-mode' && (
            <div>
              <SalaryModeTab />
            </div>
          )}

          {(effectiveTab === 'piecework' ||
            effectiveTab === 'grades' ||
            effectiveTab === 'positions' ||
            effectiveTab === 'dictionary') && (
            <div>
              <SalaryGradeP2Page embeddedTab={effectiveTab} />
            </div>
          )}

          {/* 2.5. Tab Mở/Khóa xem Phiếu Lương (Chỉ Admin) */}
          {effectiveTab === 'payslip-access' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                  padding: '16px 20px',
                  borderRadius: '10px',
                  border: payslipConfig.isOpen ? '1px solid #86efac' : '1px solid #fed7aa',
                  background: payslipConfig.isOpen ? '#f0fdf4' : '#fff7ed',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {payslipConfig.isOpen ? (
                    <Unlock size={26} style={{ color: '#16a34a' }} />
                  ) : (
                    <Lock size={26} style={{ color: '#ea580c' }} />
                  )}
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1.02rem', color: '#0f172a' }}>
                      Trạng thái Phiếu lương tháng {payslipMonth}:{' '}
                      <span style={{ color: payslipConfig.isOpen ? '#15803d' : '#c2410c' }}>
                        {payslipConfig.isOpen ? 'ĐANG MỞ CHO PHÉP XEM' : 'ĐANG KHÓA (CHƯA CÔNG BỐ)'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '2px' }}>
                      Mặc định phiếu lương các tháng đều bị khóa. Chỉ khi Admin kích hoạt mở, các thành phần được chọn mới xem được.
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <input
                    type="month"
                    className="form-control"
                    style={{ width: '160px' }}
                    value={payslipMonth}
                    onChange={(e) => setPayslipMonth(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={savingPayslipAccess}
                    className={`btn ${payslipConfig.isOpen ? 'btn-secondary' : 'btn-primary'}`}
                    style={
                      payslipConfig.isOpen
                        ? { background: '#dc2626', color: '#fff', borderColor: '#dc2626' }
                        : { background: '#16a34a', color: '#fff', borderColor: '#16a34a' }
                    }
                    onClick={() => handleSavePayslipAccess(!payslipConfig.isOpen)}
                  >
                    {payslipConfig.isOpen ? (
                      <>
                        <Lock size={15} /> Khóa lại ngay
                      </>
                    ) : (
                      <>
                        <Unlock size={15} /> Kích hoạt Mở xem ngay
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Chọn thành phần vai trò được phép xem */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="panel" style={{ padding: '16px', margin: 0, border: '1px solid #e2e8f0' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: '10px', color: '#0f172a' }}>
                    1. Thành phần được phép xem khi Mở:
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {[
                      { key: 'employee', label: 'Nhân viên / Công nhân' },
                      { key: 'manager', label: 'Quản lý / Quản đốc xưởng' },
                      { key: 'hr', label: 'HR / Chấm công' },
                      { key: 'director', label: 'Ban Giám Đốc' },
                    ].map((r) => {
                      const checked = (payslipConfig.allowedRoles || []).includes(r.key);
                      return (
                        <label
                          key={r.key}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            cursor: 'pointer',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            background: checked ? '#eff6ff' : '#f8fafc',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePayslipRole(r.key)}
                          />
                          <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>{r.label}</span>
                        </label>
                      );
                    })}
                    <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '4px' }}>
                      * Tài khoản <b>Admin</b> luôn xem được phiếu lương mọi tháng để kiểm tra.
                    </div>
                  </div>
                </div>

                {/* Chọn phòng ban (để trống = toàn công ty) */}
                <div className="panel" style={{ padding: '16px', margin: 0, border: '1px solid #e2e8f0' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: '6px', color: '#0f172a' }}>
                    2. Phạm vi Phòng ban / Phân xưởng:
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '10px' }}>
                    Không tick bộ phận nào = <b>Mở toàn bộ công ty</b>. Nếu chỉ muốn mở trước cho một số bộ phận, hãy tick bên dưới:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '160px', overflowY: 'auto' }}>
                    {allDeptsForPayslip.map((d) => {
                      const checked = (payslipConfig.allowedDepartments || []).includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => togglePayslipDept(d)}
                          className={`btn btn-sm ${checked ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Thông báo khi bị khóa & nút Lưu */}
              <div className="panel" style={{ padding: '16px', margin: 0, border: '1px solid #e2e8f0' }}>
                <label className="form-label" style={{ fontWeight: 700 }}>
                  Thông báo hiển thị cho người dùng khi Phiếu lương đang khóa:
                </label>
                <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                  <input
                    type="text"
                    className="form-control"
                    value={payslipConfig.noticeMessage || ''}
                    onChange={(e) =>
                      setPayslipConfig({ ...payslipConfig, noticeMessage: e.target.value })
                    }
                    placeholder="VD: Phiếu lương tháng này đang kiểm tra, sẽ mở vào ngày 05..."
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={savingPayslipAccess}
                    onClick={() => handleSavePayslipAccess()}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    <Save size={15} /> Lưu cấu hình
                  </button>
                </div>
              </div>

              {/* Lịch sử đóng/mở */}
              {payslipHistory.length > 0 && (
                <div>
                  <h4 style={{ fontSize: '0.92rem', fontWeight: 700, marginBottom: '8px' }}>
                    Lịch sử cấu hình các kỳ lương:
                  </h4>
                  <div className="table-responsive">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Kỳ lương</th>
                          <th>Trạng thái</th>
                          <th>Thành phần được xem</th>
                          <th>Bộ phận</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payslipHistory.map((h) => (
                          <tr key={h.monthPeriod}>
                            <td>
                              <strong>{h.monthPeriod}</strong>
                            </td>
                            <td>
                              <span
                                className="badge"
                                style={{
                                  background: h.isOpen ? '#dcfce7' : '#ffedd5',
                                  color: h.isOpen ? '#15803d' : '#c2410c',
                                  fontWeight: 700,
                                }}
                              >
                                {h.isOpen ? 'Đang mở' : 'Đang khóa'}
                              </span>
                            </td>
                            <td style={{ fontSize: '0.8rem' }}>
                              {(h.allowedRoles || []).join(', ') || 'Chỉ Admin'}
                            </td>
                            <td style={{ fontSize: '0.8rem' }}>
                              {h.allowedDepartments && h.allowedDepartments.length > 0
                                ? h.allowedDepartments.join(', ')
                                : 'Toàn công ty'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. Tab Thiết bị Máy Chấm Công */}
          {effectiveTab === 'devices' && (
            <div>
              <DeviceManagerPage embedded={true} />
            </div>
          )}

          {/* 4. Tab Chốt kỳ công */}
          {effectiveTab === 'period-lock' && (
            <div>
              <PeriodLockPage embedded={true} />
            </div>
          )}

          {/* 5. Tab Người dùng & Tài khoản */}
          {effectiveTab === 'accounts' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Search bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <div style={{ position: 'relative', width: '320px' }}>
                  <Search size={15} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
                  <input
                    type="text"
                    className="form-control"
                    style={{ paddingLeft: '32px' }}
                    placeholder="Tìm theo tên đăng nhập, họ tên, phòng ban..."
                    value={accountSearch}
                    onChange={(e) => setAccountSearch(e.target.value)}
                  />
                </div>
                <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>
                  Tổng số {filteredAccounts.length} tài khoản
                </span>
              </div>

              {/* Bảng tài khoản */}
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '48px', textAlign: 'center' }}>STT</th>
                      <th>Tên đăng nhập</th>
                      <th>Họ và Tên</th>
                      <th>Phòng ban</th>
                      <th>Vai trò (Quyền hạn)</th>
                      <th>Trạng thái</th>
                      <th>Đăng nhập gần nhất</th>
                      <th style={{ textAlign: 'center', width: '100px' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAccounts.map((acc, idx) => {
                      const roleMeta = rolesMap?.[acc.role];
                      return (
                      <tr key={acc.id} style={{ opacity: acc.active ? 1 : 0.6 }}>
                        <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                        <td>
                          <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#1e293b' }}>
                            {acc.username}
                          </span>
                          {acc.employeeCode && (
                            <div style={{ fontSize: '0.73rem', color: '#64748b' }}>Mã NV: {acc.employeeCode}</div>
                          )}
                        </td>
                        <td>
                          <strong>{acc.fullName}</strong>
                        </td>
                        <td style={{ color: '#475569' }}>
                          {acc.department || '—'}
                          {acc.allowedDepartments && (
                            <div style={{ fontSize: '0.73rem', color: '#2563eb' }}>
                              Kiêm: {acc.allowedDepartments}
                            </div>
                          )}
                        </td>
                        <td>
                          <span
                            className="badge"
                            style={{
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              background: roleMeta?.bgColor || '#f1f5f9',
                              color: roleMeta?.color || '#334155',
                            }}
                          >
                            {roleMeta?.label || acc.roleLabel || acc.role}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => handleToggleAccount(acc)}
                            style={{
                              border: 'none',
                              background: acc.active ? '#ecfdf5' : '#fef2f2',
                              color: acc.active ? '#059669' : '#dc2626',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              padding: '3px 9px',
                              borderRadius: '999px',
                              cursor: 'pointer',
                            }}
                            title="Bấm để bật / khóa tài khoản"
                          >
                            {acc.active ? '● Hoạt động' : '● Đã khóa'}
                          </button>
                        </td>
                        <td style={{ fontSize: '0.82rem', color: '#64748b' }}>{acc.lastLogin}</td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px' }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              onClick={() => {
                                setEditingAccount(acc);
                                setAccountForm({
                                  username: acc.username,
                                  fullName: acc.fullName,
                                  role: acc.role,
                                  department: acc.department || '',
                                  employeeCode: acc.employeeCode || '',
                                  allowedDepartments: acc.allowedDepartments || '',
                                  password: '',
                                  active: acc.active !== false,
                                });
                              }}
                              title="Chỉnh sửa tài khoản"
                              style={{ padding: '4px 8px' }}
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              onClick={() => handleDeleteAccount(acc.id)}
                              title="Xóa tài khoản"
                              style={{ padding: '4px 8px', color: '#dc2626' }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );})}
                  </tbody>
                </table>
              </div>

              {/* Modal Thêm / Sửa tài khoản */}
              {editingAccount && (
                <div className="modal-backdrop" onClick={() => setEditingAccount(null)}>
                  <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
                    <div className="modal-header">
                      <h4 style={{ margin: 0, fontWeight: 700 }}>
                        {editingAccount.id ? 'Chỉnh sửa tài khoản' : 'Thêm tài khoản người dùng mới'}
                      </h4>
                      <button type="button" className="btn-close" onClick={() => setEditingAccount(null)}>
                        <X size={18} />
                      </button>
                    </div>

                    <form onSubmit={handleSaveAccount}>
                      <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {!editingAccount.id && employeesList.length > 0 && (
                          <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 600 }}>
                              Chọn nhanh từ Hồ sơ Nhân viên (tùy chọn)
                            </label>
                            <select
                              className="form-control"
                              value={accountForm.employeeCode || ''}
                              onChange={(e) => {
                                const code = e.target.value;
                                const found = employeesList.find((emp) => String(emp.employeeCode) === code);
                                if (found) {
                                  setAccountForm((prev) => ({
                                    ...prev,
                                    employeeCode: found.employeeCode,
                                    username: prev.username || found.employeeCode,
                                    fullName: found.employeeName || prev.fullName,
                                    department: found.departmentName || prev.department,
                                  }));
                                }
                              }}
                            >
                              <option value="">-- Nhập thủ công hoặc chọn nhân viên --</option>
                              {employeesList.map((emp) => (
                                <option key={emp.employeeCode} value={emp.employeeCode}>
                                  {emp.employeeCode} - {emp.employeeName} ({emp.departmentName || 'Chưa phân bổ'})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                          <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 600 }}>
                              Tên đăng nhập <span style={{ color: '#dc2626' }}>*</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              required
                              disabled={Boolean(editingAccount.id)}
                              value={accountForm.username}
                              onChange={(e) => setAccountForm({ ...accountForm, username: e.target.value })}
                              placeholder="Ví dụ: 0012 hoặc nva"
                            />
                          </div>
                          <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 600 }}>
                              Mã nhân viên liên kết
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              value={accountForm.employeeCode || ''}
                              onChange={(e) => setAccountForm({ ...accountForm, employeeCode: e.target.value })}
                              placeholder="VD: 0012"
                            />
                          </div>
                        </div>

                        <div className="form-group">
                          <label className="form-label" style={{ fontWeight: 600 }}>
                            Họ và Tên <span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <input
                            type="text"
                            className="form-control"
                            required
                            value={accountForm.fullName}
                            onChange={(e) => setAccountForm({ ...accountForm, fullName: e.target.value })}
                            placeholder="Ví dụ: Nguyễn Văn A"
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label" style={{ fontWeight: 600 }}>
                            Vai trò (Phân quyền động)
                          </label>
                          <select
                            className="form-control"
                            disabled={role !== 'admin' && accountForm.role === 'admin'}
                            value={accountForm.role}
                            onChange={(e) => setAccountForm({ ...accountForm, role: e.target.value })}
                          >
                            {roleList
                              .filter((r) => role === 'admin' || (r.roleKey || r.key) !== 'admin' || accountForm.role === 'admin')
                              .map((r) => (
                                <option key={r.roleKey || r.key} value={r.roleKey || r.key}>
                                  {r.label} ({r.dataScope === 'all' ? 'Toàn cty' : r.dataScope === 'department' ? 'Phòng ban' : 'Cá nhân'})
                                </option>
                              ))}
                          </select>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                          <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 600 }}>
                              Phòng ban chính
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              value={accountForm.department}
                              onChange={(e) => setAccountForm({ ...accountForm, department: e.target.value })}
                              placeholder="VD: PX1, Kế toán..."
                            />
                          </div>
                          <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 600 }}>
                              Phòng ban kiêm nhiệm
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              value={accountForm.allowedDepartments || ''}
                              onChange={(e) => setAccountForm({ ...accountForm, allowedDepartments: e.target.value })}
                              placeholder="Ngăn cách bằng dấu phẩy"
                            />
                          </div>
                        </div>

                        <div className="form-group">
                          <label className="form-label" style={{ fontWeight: 600 }}>
                            {editingAccount.id ? 'Đổi mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu khởi tạo'}
                          </label>
                          <input
                            type="password"
                            className="form-control"
                            value={accountForm.password}
                            onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
                            placeholder="••••••••"
                          />
                        </div>
                      </div>

                      <div className="modal-footer" style={{ marginTop: '16px' }}>
                        <button type="button" className="btn btn-secondary" onClick={() => setEditingAccount(null)}>
                          Hủy bỏ
                        </button>
                        <button type="submit" className="btn btn-primary">
                          <Save size={15} /> Lưu tài khoản
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6. Tab Quản lý Vai trò & Ma trận Phân quyền chi tiết (Cấu hình động lưu DB) */}
          {effectiveTab === 'permissions' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Thanh chọn vai trò & thao tác vai trò */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  background: '#f8fafc',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  {roleList.map((r) => {
                    const key = r.roleKey || r.key;
                    const isSelected = key === (selectedRoleObj?.roleKey || selectedRoleObj?.key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedRoleKey(key)}
                        style={{
                          padding: '7px 14px',
                          borderRadius: '8px',
                          border: isSelected ? `2px solid ${r.color || '#2563eb'}` : '1px solid #cbd5e1',
                          background: isSelected ? r.bgColor || '#eff6ff' : '#ffffff',
                          color: isSelected ? r.color || '#1d4ed8' : '#334155',
                          fontWeight: isSelected ? 700 : 600,
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <span>{r.label}</span>
                        {!r.isSystem && (
                          <span style={{ fontSize: '0.7rem', opacity: 0.75 }}>(Tùy chỉnh)</span>
                        )}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() =>
                      setRoleModal({
                        isNew: true,
                        roleKey: '',
                        label: '',
                        description: '',
                        dataScope: 'department',
                        color: '#0f766e',
                        bgColor: '#f0fdfa',
                      })
                    }
                    style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Plus size={14} /> Thêm vai trò mới
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {role === 'admin' && (
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={handleResetDefaultRoles}
                      title="Khôi phục quyền mặc định cho 5 vai trò gốc"
                    >
                      <RefreshCw size={14} /> Khôi phục mặc định
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleSaveRolePermissions}
                    disabled={
                      isSavingRole ||
                      !selectedRoleObj ||
                      (role !== 'admin' &&
                        ((selectedRoleObj.roleKey || selectedRoleObj.key) === role ||
                          (selectedRoleObj.roleKey || selectedRoleObj.key) === 'admin'))
                    }
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Save size={15} /> {isSavingRole ? 'Đang lưu...' : 'Lưu ma trận phân quyền'}
                  </button>
                </div>
              </div>

              {role !== 'admin' &&
                selectedRoleObj &&
                ((selectedRoleObj.roleKey || selectedRoleObj.key) === role ||
                  (selectedRoleObj.roleKey || selectedRoleObj.key) === 'admin') && (
                  <div className="notice warning" style={{ margin: 0 }}>
                    <strong>Giới hạn bảo mật:</strong> Bạn không thể tự chỉnh sửa quyền của chính vai trò mình đang giữ hoặc vai trò Admin hệ thống.
                  </div>
                )}

              {/* Thông tin vai trò đang chọn */}
              {selectedRoleObj && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    background: '#ffffff',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <strong style={{ fontSize: '1rem', color: '#0f172a' }}>{selectedRoleObj.label}</strong>
                      <code style={{ fontSize: '0.78rem', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>
                        {selectedRoleObj.roleKey || selectedRoleObj.key}
                      </code>
                      <span
                        className="badge"
                        style={{
                          fontSize: '0.75rem',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                        }}
                      >
                        Phạm vi mặc định:{' '}
                        {selectedRoleObj.dataScope === 'all'
                          ? 'Toàn công ty'
                          : selectedRoleObj.dataScope === 'department'
                          ? 'Phòng ban'
                          : 'Cá nhân'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '4px' }}>
                      {selectedRoleObj.description || 'Chưa có mô tả cho vai trò này.'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() =>
                        setRoleModal({
                          isNew: false,
                          roleKey: selectedRoleObj.roleKey || selectedRoleObj.key,
                          label: selectedRoleObj.label,
                          description: selectedRoleObj.description || '',
                          dataScope: selectedRoleObj.dataScope || 'self',
                          color: selectedRoleObj.color || '#334155',
                          bgColor: selectedRoleObj.bgColor || '#f1f5f9',
                        })
                      }
                    >
                      <Edit2 size={13} /> Sửa thông tin vai trò
                    </button>
                    {!selectedRoleObj.isSystem && (
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        style={{ color: '#dc2626' }}
                        onClick={() => handleDeleteCustomRole(selectedRoleObj)}
                      >
                        <Trash2 size={13} /> Xóa vai trò
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Bảng ma trận phân quyền chi tiết */}
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ minWidth: '230px' }}>Phân hệ / Chức năng</th>
                      <th style={{ textAlign: 'center', width: '76px' }}>Xem</th>
                      <th style={{ textAlign: 'center', width: '76px' }}>Thêm</th>
                      <th style={{ textAlign: 'center', width: '76px' }}>Sửa</th>
                      <th style={{ textAlign: 'center', width: '76px' }}>Xóa</th>
                      <th style={{ textAlign: 'center', width: '88px' }}>Duyệt/Chốt</th>
                      <th style={{ textAlign: 'center', width: '84px' }}>Xuất File</th>
                      <th style={{ textAlign: 'center', width: '140px' }}>Phạm vi dữ liệu</th>
                      <th style={{ textAlign: 'center', width: '110px' }}>Chọn nhanh</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(rbacModules || []).map((mod) => {
                      const perm = draftPermissions[mod.key] || {
                        view: false,
                        create: false,
                        edit: false,
                        delete: false,
                        approve: false,
                        export: false,
                        scope: selectedRoleObj?.dataScope || 'self',
                      };
                      const selectedRoleKeyVal = selectedRoleObj?.roleKey || selectedRoleObj?.key;
                      const isAdminRole = selectedRoleKeyVal === 'admin';
                      const isProtectedRole =
                        role !== 'admin' && (selectedRoleKeyVal === role || selectedRoleKeyVal === 'admin');
                      const actionsCols = ['view', 'create', 'edit', 'delete', 'approve', 'export'];

                      return (
                        <tr
                          key={mod.key}
                          style={mod.parentKey ? { background: '#f8fafc' } : undefined}
                        >
                          <td style={mod.parentKey ? { paddingLeft: '28px' } : undefined}>
                            <div
                              style={{
                                fontWeight: mod.parentKey ? 600 : 700,
                                color: mod.parentKey ? '#334155' : '#0f172a',
                                fontSize: mod.parentKey ? '0.82rem' : '0.86rem',
                              }}
                            >
                              {mod.label}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{mod.description}</div>
                          </td>
                          {actionsCols.map((act) => {
                            const supported = mod.actions.includes(act);
                            const lockedByView = !isAdminRole && act !== 'view' && !perm.view;
                            const lacksCallerPerm = role !== 'admin' && !hasPermission(mod.key, act);
                            const disabledCell = isAdminRole || isProtectedRole || lockedByView || lacksCallerPerm;
                            return (
                              <td key={act} style={{ textAlign: 'center' }}>
                                {supported ? (
                                  <input
                                    type="checkbox"
                                    checked={isAdminRole ? true : Boolean(perm[act])}
                                    disabled={disabledCell}
                                    title={
                                      isProtectedRole
                                        ? 'Không được sửa vai trò của chính bạn hoặc Admin'
                                        : lacksCallerPerm
                                        ? 'Bạn không thể cấp quyền mà bản thân chưa có'
                                        : lockedByView
                                        ? 'Đang giữ quyền đã lưu — bật "Xem" để kích hoạt lại thao tác'
                                        : ''
                                    }
                                    onChange={(e) => toggleModulePerm(mod.key, act, e.target.checked)}
                                    style={{
                                      width: '16px',
                                      height: '16px',
                                      opacity: disabledCell ? 0.45 : 1,
                                      cursor: disabledCell ? 'not-allowed' : 'pointer',
                                    }}
                                  />
                                ) : (
                                  <span style={{ color: '#cbd5e1', fontSize: '0.8rem' }}>—</span>
                                )}
                              </td>
                            );
                          })}
                          <td style={{ textAlign: 'center' }}>
                            <select
                              className="form-control"
                              style={{ fontSize: '0.78rem', padding: '4px 6px', height: '30px' }}
                              disabled={isAdminRole || !perm.view}
                              value={isAdminRole ? 'all' : perm.scope || 'self'}
                              onChange={(e) => toggleModulePerm(mod.key, 'scope', e.target.value)}
                            >
                              <option value="self">Cá nhân</option>
                              <option value="department">Phòng ban</option>
                              <option value="all">Toàn công ty</option>
                            </select>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {!isAdminRole ? (
                              <div style={{ display: 'flex', justifyContent: 'center', gap: '4px' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-secondary"
                                  style={{ padding: '2px 7px', fontSize: '0.72rem' }}
                                  onClick={() => setModuleAll(mod, true)}
                                >
                                  Full
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-secondary"
                                  style={{ padding: '2px 7px', fontSize: '0.72rem', color: '#dc2626' }}
                                  onClick={() => setModuleAll(mod, false)}
                                >
                                  Tắt
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: '0.74rem', color: '#b45309', fontWeight: 700 }}>Toàn quyền</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Modal Thêm / Sửa thông tin vai trò */}
              {roleModal && (
                <div className="modal-backdrop" onClick={() => setRoleModal(null)}>
                  <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '460px' }}>
                    <div className="modal-header">
                      <h4 style={{ margin: 0, fontWeight: 700 }}>
                        {roleModal.isNew ? 'Thêm vai trò mới' : 'Chỉnh sửa thông tin vai trò'}
                      </h4>
                      <button type="button" className="btn-close" onClick={() => setRoleModal(null)}>
                        <X size={18} />
                      </button>
                    </div>
                    <form onSubmit={handleSaveRoleMeta}>
                      <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontWeight: 600 }}>
                            Mã vai trò (không dấu, viết liền) <span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <input
                            type="text"
                            className="form-control"
                            required
                            disabled={!roleModal.isNew}
                            value={roleModal.roleKey}
                            onChange={(e) =>
                              setRoleModal({
                                ...roleModal,
                                roleKey: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '_'),
                              })
                            }
                            placeholder="VD: ketoan, to_truong, giam_sat"
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontWeight: 600 }}>
                            Tên hiển thị vai trò <span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <input
                            type="text"
                            className="form-control"
                            required
                            value={roleModal.label}
                            onChange={(e) => setRoleModal({ ...roleModal, label: e.target.value })}
                            placeholder="VD: Kế toán tiền lương"
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontWeight: 600 }}>
                            Phạm vi dữ liệu mặc định
                          </label>
                          <select
                            className="form-control"
                            value={roleModal.dataScope}
                            onChange={(e) => setRoleModal({ ...roleModal, dataScope: e.target.value })}
                          >
                            <option value="self">Cá nhân (Chỉ dữ liệu bản thân)</option>
                            <option value="department">Phòng ban (Nhân sự thuộc bộ phận quản lý)</option>
                            <option value="all">Toàn công ty</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontWeight: 600 }}>
                            Mô tả vai trò
                          </label>
                          <input
                            type="text"
                            className="form-control"
                            value={roleModal.description}
                            onChange={(e) => setRoleModal({ ...roleModal, description: e.target.value })}
                            placeholder="Mô tả ngắn gọn trách nhiệm của vai trò"
                          />
                        </div>
                      </div>
                      <div className="modal-footer" style={{ marginTop: '16px' }}>
                        <button type="button" className="btn btn-secondary" onClick={() => setRoleModal(null)}>
                          Hủy bỏ
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={isSavingRole}>
                          <Save size={15} /> Lưu vai trò
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
