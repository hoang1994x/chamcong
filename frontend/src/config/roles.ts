import {
  LayoutDashboard,
  CalendarCheck,
  CalendarClock,
  FileText,
  Users,
  CalendarRange,
  Activity,
  Settings,
  Building2,
  Camera,
  Wallet,
  Receipt,
  Calculator,
  FileSpreadsheet,
  Award,
  Utensils,
  Network,
  UserPlus,
  BarChart3,
  type LucideIcon,
} from 'lucide-react';
import type { RoleAccessEntry, RoleDefinition, RoleKey } from '../types';

export interface MenuItem {
  path: string;
  label: string;
  icon: LucideIcon;
  roles: RoleKey[];
}

export interface MenuGroup {
  title: string;
  items: MenuItem[];
}

/** 5 vai trò đã chốt trong kế hoạch */
export const ROLES: Record<string, RoleDefinition> = {
  employee: { key: 'employee', label: 'Nhân viên' },
  manager: { key: 'manager', label: 'Quản lý / Trưởng phòng' },
  hr: { key: 'hr', label: 'HR / Chấm công' },
  director: { key: 'director', label: 'Ban giám đốc' },
  admin: { key: 'admin', label: 'Admin hệ thống' },
};

export const ROLE_LIST: RoleDefinition[] = Object.values(ROLES);

/**
 * Menu sidebar. `roles` = các vai trò có quyền sử dụng chức năng.
 * Admin luôn có toàn quyền để kiểm tra giao diện và xử lý sự cố.
 */
export const MENU_GROUPS: MenuGroup[] = [
  {
    title: 'Không gian cá nhân',
    items: [
      { path: '/', label: 'Tổng quan', icon: LayoutDashboard, roles: ['employee', 'manager', 'hr', 'director', 'admin'] },
      { path: '/cham-cong-gps', label: 'Chấm công GPS & Ảnh', icon: Camera, roles: ['employee', 'manager', 'hr', 'director', 'admin'] },
      { path: '/cong-cua-toi', label: 'Công & Lịch ca của tôi', icon: CalendarCheck, roles: ['employee', 'manager', 'hr', 'director', 'admin'] },
      { path: '/phieu-luong-cua-toi', label: 'Phiếu lương của tôi', icon: Receipt, roles: ['employee', 'manager', 'hr', 'director', 'admin'] },
      { path: '/don-tu', label: 'Đơn từ', icon: FileText, roles: ['employee', 'manager', 'hr', 'admin'] },
      { path: '/tinh-gross-net', label: 'Tính Gross ⇄ Net & Thuế', icon: Calculator, roles: ['employee', 'manager', 'hr', 'director', 'admin'] },
    ],
  },
  {
    title: 'Chấm công & Phân ca',
    items: [
      { path: '/cham-cong', label: 'Bảng chấm công', icon: CalendarRange, roles: ['manager', 'hr', 'director', 'admin'] },
      { path: '/phan-ca', label: 'Phân ca & Xoay ca', icon: CalendarClock, roles: ['manager', 'hr', 'director', 'admin'] },
      { path: '/bao-cong-an', label: 'Báo công ăn', icon: Utensils, roles: ['manager', 'hr', 'director', 'admin'] },
      { path: '/nhat-ky', label: 'Log chấm công thô', icon: Activity, roles: ['hr', 'admin'] },
    ],
  },
  {
    title: 'Nhân sự & Tổ chức',
    items: [
      { path: '/co-cau-to-chuc', label: 'Cơ cấu tổ chức & Ngạch JD', icon: Network, roles: ['manager', 'hr', 'director', 'admin'] },
      { path: '/nhan-vien', label: 'Hồ sơ Nhân viên (360°)', icon: Users, roles: ['hr', 'admin'] },
      { path: '/tuyen-dung', label: 'Tuyển dụng & Thử việc', icon: UserPlus, roles: ['manager', 'hr', 'director', 'admin'] },
    ],
  },
  {
    title: 'Tiền lương, P2 & Thuế',
    items: [
      { path: '/bang-luong', label: 'Bảng thanh toán lương', icon: Wallet, roles: ['hr', 'director', 'admin'] },
      { path: '/ngach-luong-p2', label: 'Đánh giá Năng lực BM01_P2', icon: Award, roles: ['hr', 'director', 'admin'] },
      { path: '/bao-cao-thue', label: 'Quyết toán thuế & BHXH', icon: FileSpreadsheet, roles: ['hr', 'director', 'admin'] },
    ],
  },
  {
    title: 'Báo cáo & Hệ thống',
    items: [
      { path: '/bao-cao', label: 'Báo cáo tổng hợp', icon: BarChart3, roles: ['manager', 'hr', 'director', 'admin'] },
      { path: '/cai-dat-he-thong', label: 'Cài đặt hệ thống', icon: Settings, roles: ['manager', 'hr', 'director', 'admin'] },
      { path: '/gioi-thieu', label: 'Giới thiệu', icon: Building2, roles: ['employee', 'manager', 'hr', 'director', 'admin'] },
    ],
  },
];

export const PATH_TO_MODULE: Record<string, string | null> = {
  '/': 'dashboard',
  '/cham-cong-gps': 'mobile_punch',
  '/cong-cua-toi': 'my_attendance',
  '/phieu-luong-cua-toi': 'my_payslip',
  '/don-tu': 'requests',
  '/tinh-gross-net': 'gross_net',
  '/cham-cong': 'attendance_board',
  '/phan-ca': 'daily_shift_plan',
  '/bao-cong-an': 'meal_attendance',
  '/chot-cong': 'attendance_board',
  '/bang-luong': 'payroll',
  '/ngach-luong-p2': 'salary_grade_p2',
  '/bao-cao-thue': 'tax_report',
  '/nhat-ky': 'raw_logs',
  '/nhan-vien': 'employees',
  '/co-cau-to-chuc': 'org_structure',
  '/tuyen-dung': 'recruitment',
  '/bao-cao': 'reports_center',
  '/may-cham-cong': 'devices',
  '/cai-dat-he-thong': 'system_settings',
  '/thiet-lap': 'system_settings',
  '/tai-khoan': 'system_settings',
  '/gioi-thieu': null,
};

export function canAccess(
  role?: string | null,
  path?: string | null,
  rolesMap: Record<string, RoleAccessEntry> | null = null,
): boolean {
  // Admin hệ thống luôn có quyền truy cập toàn bộ để kiểm tra & khắc phục sự cố
  if (role === 'admin') return true;
  if (!role || !path) return false;

  if (rolesMap && rolesMap[role]) {
    const cleanPath = String(path || '').split('?')[0];
    if (Object.prototype.hasOwnProperty.call(PATH_TO_MODULE, cleanPath)) {
      const modKey = PATH_TO_MODULE[cleanPath];
      if (modKey === null) return true;
      return Boolean(modKey && rolesMap[role]?.permissions?.[modKey]?.view);
    }
  }

  // Hỗ trợ alias / redirect sang Cài đặt hệ thống
  if (['/thiet-lap', '/may-cham-cong', '/tai-khoan', '/chot-cong'].includes(path)) {
    return ['hr', 'director', 'admin'].includes(role);
  }

  for (const group of MENU_GROUPS) {
    const item = group.items.find((i) => i.path === path);
    if (item) return item.roles.includes(role);
  }
  return false;
}

/** Vai trò chỉ được xem (không chỉnh sửa) ở một số trang */
export function isReadOnly(
  role?: string | null,
  path?: string | null,
  rolesMap: Record<string, RoleAccessEntry> | null = null,
): boolean {
  if (role === 'admin') return false; // Admin không bị hạn chế chỉ đọc
  if (role && rolesMap && rolesMap[role]) {
    const cleanPath = String(path || '').split('?')[0];
    const modKey = PATH_TO_MODULE[cleanPath];
    if (modKey) {
      const p = rolesMap[role]?.permissions?.[modKey];
      if (p) return !(p.edit || p.create);
    }
  }
  if (path === '/thiet-lap') return role !== 'hr';
  if (path === '/may-cham-cong') return role !== 'admin';
  return false;
}
