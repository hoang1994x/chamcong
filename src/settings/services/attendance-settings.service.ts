import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { createHash } from 'crypto';
import {
  Pool,
  ResultSetHeader,
  RowDataPacket,
} from 'mysql2/promise';
import { MYSQL_POOL } from '../../database/mysql/mysql-pool.module';
import { NotificationsService } from '../../modules/notifications/notifications.service';
import {
  DailyShiftPlanDto,
  GeneralSettingsDto,
  HolidayDto,
  ShiftAssignmentDto,
  WorkShiftDto,
} from '../dto/attendance-settings.dto';

export type DataScope = 'self' | 'department' | 'org_tree' | 'company' | 'all';

const VALID_DATA_SCOPES: ReadonlySet<DataScope> = new Set([
  'self',
  'department',
  'org_tree',
  'company',
  'all',
]);

export type RoleModulePermission = {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  approve: boolean;
  export: boolean;
  scope: DataScope;
};

export type RbacModuleDef = {
  key: string;
  parentKey?: string;
  label: string;
  group: string;
  description: string;
  paths: string[];
  actions: Array<'view' | 'create' | 'edit' | 'delete' | 'approve' | 'export'>;
};

export const RBAC_MODULES: RbacModuleDef[] = [
  // ===================== 1. KHÔNG GIAN CÁ NHÂN =====================
  {
    key: 'dashboard',
    label: 'Tổng quan (Dashboard)',
    group: 'Không gian cá nhân',
    description: 'Biểu đồ tỷ lệ đi làm, quân số vắng/muộn và lịch đi ca 7 ngày tới',
    paths: ['/'],
    actions: ['view', 'export'],
  },
  {
    key: 'mobile_punch',
    label: 'Chấm công GPS & Camera',
    group: 'Không gian cá nhân',
    description: 'Quẹt thẻ di động nhận diện vị trí GPS và khuôn mặt',
    paths: ['/cham-cong-gps'],
    actions: ['view', 'create'],
  },
  {
    key: 'my_attendance',
    label: 'Công & Lịch ca của tôi',
    group: 'Không gian cá nhân',
    description: 'Xem lịch phân ca hàng ngày và lịch sử chấm công cá nhân',
    paths: ['/cong-cua-toi'],
    actions: ['view', 'export'],
  },
  {
    key: 'my_payslip',
    label: 'Phiếu lương của tôi',
    group: 'Không gian cá nhân',
    description: 'Xem và tải phiếu lương cá nhân hàng tháng',
    paths: ['/phieu-luong-cua-toi'],
    actions: ['view', 'export'],
  },
  {
    key: 'requests',
    label: 'Đơn từ (Nghỉ phép, OT, Giải trình)',
    group: 'Không gian cá nhân',
    description: 'Tạo đơn từ cá nhân và phê duyệt đơn từ theo phạm vi',
    paths: ['/don-tu'],
    actions: ['view', 'create', 'edit', 'delete', 'approve'],
  },
  {
    key: 'gross_net',
    label: 'Tính Gross ⇄ Net & Thuế',
    group: 'Không gian cá nhân',
    description: 'Công cụ mô phỏng quy đổi lương Gross/Net và thuế TNCN',
    paths: ['/tinh-gross-net'],
    actions: ['view'],
  },

  // ===================== 2. CHẤM CÔNG & PHÂN CA =====================
  {
    key: 'attendance_board',
    label: 'Bảng chấm công & Chốt công',
    group: 'Chấm công & Phân ca',
    description: 'Tổng hợp công ngày/tháng/giờ, làm tròn 15p, tăng ca, chốt kỳ công',
    paths: ['/cham-cong', '/chot-cong'],
    actions: ['view', 'edit', 'approve', 'export'],
  },
  {
    key: 'attendance_board.daily',
    parentKey: 'attendance_board',
    label: '↳ View: Chấm công theo ngày',
    group: 'Chấm công & Phân ca',
    description: 'Xem và xuất dữ liệu chấm công chi tiết từng ngày',
    paths: ['/cham-cong'],
    actions: ['view', 'export'],
  },
  {
    key: 'attendance_board.monthly',
    parentKey: 'attendance_board',
    label: '↳ View: Tổng hợp công tháng',
    group: 'Chấm công & Phân ca',
    description: 'Ma trận ký hiệu công tháng (X, X/2, P, V...)',
    paths: ['/cham-cong'],
    actions: ['view', 'export'],
  },
  {
    key: 'attendance_board.monthly_hours',
    parentKey: 'attendance_board',
    label: '↳ View: Tổng hợp giờ làm việc',
    group: 'Chấm công & Phân ca',
    description: 'Bảng giờ công chuẩn, giờ hành chính và sản lượng',
    paths: ['/cham-cong'],
    actions: ['view', 'export'],
  },
  {
    key: 'attendance_board.monthly_ot',
    parentKey: 'attendance_board',
    label: '↳ View: Tổng hợp tăng ca (OT)',
    group: 'Chấm công & Phân ca',
    description: 'Theo dõi, chỉnh sửa và chốt giờ tăng ca hàng tháng',
    paths: ['/cham-cong'],
    actions: ['view', 'edit', 'approve', 'export'],
  },
  {
    key: 'daily_shift_plan',
    label: 'Phân ca & Xoay ca tự động',
    group: 'Chấm công & Phân ca',
    description: 'Xếp ca từng ngày, xoay ca nhanh 2–3 ca, ca linh hoạt & điều động hỗ trợ',
    paths: ['/phan-ca', '/cai-dat-he-thong?tab=assignments'],
    actions: ['view', 'create', 'edit', 'delete', 'export'],
  },
  {
    key: 'meal_attendance',
    label: 'Báo công ăn & Tiền ăn',
    group: 'Chấm công & Phân ca',
    description: 'Theo dõi suất ăn trưa, cắt cơm, chế độ cắt cơm và bảng kê tiền ăn',
    paths: ['/bao-cong-an'],
    actions: ['view', 'create', 'edit', 'delete', 'export'],
  },
  {
    key: 'meal_attendance.matrix',
    parentKey: 'meal_attendance',
    label: '↳ View: Bảng công ăn tháng',
    group: 'Chấm công & Phân ca',
    description: 'Chấm suất ăn trưa, đồng bộ vân tay và xuất Excel báo cơm',
    paths: ['/bao-cong-an'],
    actions: ['view', 'edit', 'export'],
  },
  {
    key: 'meal_attendance.cost',
    parentKey: 'meal_attendance',
    label: '↳ View: Bảng kê tiền ăn & Đơn giá',
    group: 'Chấm công & Phân ca',
    description: 'Xem bảng kê tiền ăn, VAT và cấu hình đơn giá suất ăn',
    paths: ['/bao-cong-an'],
    actions: ['view', 'edit'],
  },
  {
    key: 'meal_attendance.regimes',
    parentKey: 'meal_attendance',
    label: '↳ View: Chế độ cắt cơm (CĐ)',
    group: 'Chấm công & Phân ca',
    description: 'Quản lý danh sách nhân viên hưởng chế độ cắt cơm thai sản / con nhỏ',
    paths: ['/bao-cong-an'],
    actions: ['view', 'create', 'delete'],
  },
  {
    key: 'raw_logs',
    label: 'Log chấm công thô',
    group: 'Chấm công & Phân ca',
    description: 'Theo dõi dữ liệu quẹt thẻ gốc từ máy chấm công',
    paths: ['/nhat-ky'],
    actions: ['view', 'export'],
  },

  // ===================== 3. NHÂN SỰ, TỔ CHỨC & TUYỂN DỤNG =====================
  {
    key: 'org_structure',
    label: 'Cơ cấu Tổ chức & Ngạch JD',
    group: 'Nhân sự, Tổ chức & Tuyển dụng',
    description: 'Quản trị cây Công ty → Phòng → Tổ/Nhóm, vị trí, kiêm nhiệm, bảng ngạch 1–50 & JD/P2',
    paths: ['/co-cau-to-chuc'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'org_structure.org_chart',
    parentKey: 'org_structure',
    label: '↳ View: Sơ đồ Tổ chức & Kéo thả đơn vị',
    group: 'Nhân sự, Tổ chức & Tuyển dụng',
    description: 'Xem cây công ty/phòng ban, kéo thả chuyển bộ phận và đồng bộ HRM',
    paths: ['/co-cau-to-chuc'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'org_structure.positions',
    parentKey: 'org_structure',
    label: '↳ View: Vị trí, Định biên & Kiêm nhiệm',
    group: 'Nhân sự, Tổ chức & Tuyển dụng',
    description: 'Quản lý chức danh, tuyến báo cáo, bổ nhiệm/kiêm nhiệm và khung P2 theo vị trí',
    paths: ['/co-cau-to-chuc'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'org_structure.career_grades',
    parentKey: 'org_structure',
    label: '↳ View: Sơ đồ Ngạch bậc (1–50), Lương ngạch & JD',
    group: 'Nhân sự, Tổ chức & Tuyển dụng',
    description: 'Xem lộ trình thăng tiến bộ phận × ngạch, soạn JD/P2; quyền Duyệt/Chốt dùng để xem & sửa lương ngạch',
    paths: ['/co-cau-to-chuc'],
    actions: ['view', 'create', 'edit', 'delete', 'approve'],
  },
  {
    key: 'employees',
    label: 'Hồ sơ Nhân viên & Hồ sơ 360°',
    group: 'Nhân sự, Tổ chức & Tuyển dụng',
    description: 'Quản lý danh sách nhân sự, gán mã máy, hồ sơ 360°, hợp đồng & giấy tờ số hóa',
    paths: ['/nhan-vien'],
    actions: ['view', 'create', 'edit', 'delete', 'export'],
  },
  {
    key: 'recruitment',
    label: 'Tuyển dụng (ATS), CV & Thử việc',
    group: 'Nhân sự, Tổ chức & Tuyển dụng',
    description: 'Đồng bộ Đề nghị tuyển dụng từ Request, quản lý CV, phỏng vấn chấm P2 và đánh giá thử việc',
    paths: ['/tuyen-dung'],
    actions: ['view', 'create', 'edit', 'delete', 'approve'],
  },
  {
    key: 'recruitment.candidates',
    parentKey: 'recruitment',
    label: '↳ View: Quản lý CV & Pass CV',
    group: 'Nhân sự, Tổ chức & Tuyển dụng',
    description: 'Upload CV ứng viên, sàng lọc, Pass CV hẹn phỏng vấn và tiếp nhận thành hồ sơ thử việc',
    paths: ['/tuyen-dung'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'recruitment.interviews',
    parentKey: 'recruitment',
    label: '↳ View: Phỏng vấn trực tiếp & Chấm P2',
    group: 'Nhân sự, Tổ chức & Tuyển dụng',
    description: 'Xem JD, CV và chấm bảng năng lực P2 sơ bộ trực tiếp trên app lúc phỏng vấn',
    paths: ['/tuyen-dung'],
    actions: ['view', 'edit', 'approve'],
  },
  {
    key: 'recruitment.probation',
    parentKey: 'recruitment',
    label: '↳ View: Đánh giá Kết quả Thử việc',
    group: 'Nhân sự, Tổ chức & Tuyển dụng',
    description: 'Theo dõi hạn thử việc, chấm điểm 4 tiêu chí và chốt chuyển Chính thức / Gia hạn',
    paths: ['/tuyen-dung'],
    actions: ['view', 'edit', 'approve'],
  },

  // ===================== 4. TIỀN LƯƠNG, P2 & THUẾ (C&B) =====================
  {
    key: 'payroll',
    label: 'Bảng thanh toán lương',
    group: 'Tiền lương, P2 & Thuế (C&B)',
    description: 'Tính lương hành chính, lương khoán SP, tiền OT và xuất phiếu lương',
    paths: ['/bang-luong'],
    actions: ['view', 'create', 'edit', 'approve', 'export'],
  },
  {
    key: 'salary_grade_p2',
    label: 'Đánh giá Năng lực BM01_P2',
    group: 'Tiền lương, P2 & Thuế (C&B)',
    description: 'Hồ sơ đánh giá, tính %P2, bậc năng lực 1-5 và từ điển năng lực',
    paths: ['/ngach-luong-p2'],
    actions: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
  },
  {
    key: 'salary_grade_p2.assessments',
    parentKey: 'salary_grade_p2',
    label: '↳ View: Hồ sơ đánh giá P2',
    group: 'Tiền lương, P2 & Thuế (C&B)',
    description: 'Xem, lập và duyệt phiếu đánh giá năng lực P2',
    paths: ['/ngach-luong-p2'],
    actions: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
  },
  {
    key: 'salary_grade_p2.positions',
    parentKey: 'salary_grade_p2',
    label: '↳ View: Khung tiêu chuẩn vị trí',
    group: 'Tiền lương, P2 & Thuế (C&B)',
    description: 'Xem và cấu hình khung năng lực theo vị trí chức danh',
    paths: ['/ngach-luong-p2'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'salary_grade_p2.dictionary',
    parentKey: 'salary_grade_p2',
    label: '↳ View: Từ điển năng lực',
    group: 'Tiền lương, P2 & Thuế (C&B)',
    description: 'Xem và chỉnh sửa bộ tiêu chí năng lực cấp độ 1-5',
    paths: ['/ngach-luong-p2'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'salary_grade_p2.grades',
    parentKey: 'salary_grade_p2',
    label: '↳ View: Ngạch bậc lương P1',
    group: 'Tiền lương, P2 & Thuế (C&B)',
    description: 'Xem và thiết lập bảng ngạch bậc lương P1',
    paths: ['/ngach-luong-p2'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'salary_grade_p2.piecework',
    parentKey: 'salary_grade_p2',
    label: '↳ View: Lương khoán & Bậc tay nghề',
    group: 'Tiền lương, P2 & Thuế (C&B)',
    description: 'Quản lý đơn giá khoán sản phẩm và bậc tay nghề công nhân',
    paths: ['/ngach-luong-p2'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'tax_report',
    label: 'Quyết toán Thuế & BHXH',
    group: 'Tiền lương, P2 & Thuế (C&B)',
    description: 'Báo cáo thuế TNCN cả năm, bảo hiểm bắt buộc BHXH/BHYT/BHTN',
    paths: ['/bao-cao-thue'],
    actions: ['view', 'export'],
  },

  // ===================== 5. BÁO CÁO TỔNG HỢP =====================
  {
    key: 'reports_center',
    label: 'Trung tâm Báo cáo Tổng hợp',
    group: 'Báo cáo tổng hợp',
    description: 'Xem tập trung toàn bộ báo cáo Tổ chức, Tuyển dụng, Thử việc, Chấm công, Công ăn & Thuế',
    paths: ['/bao-cao'],
    actions: ['view', 'export'],
  },

  // ===================== 6. CÀI ĐẶT HỆ THỐNG & PHÂN QUYỀN =====================
  {
    key: 'devices',
    label: 'Quản lý Máy chấm công TCP/IP',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Kiểm tra kết nối Ronald Jack, kéo log thủ công và cấu hình đồng bộ',
    paths: ['/may-cham-cong'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'system_settings',
    label: 'Cài đặt hệ thống & Phân quyền',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Trang tổng hợp các mục cài đặt chấm công, lương, thiết bị và phân quyền',
    paths: ['/cai-dat-he-thong', '/thiet-lap', '/tai-khoan'],
    actions: ['view', 'create', 'edit', 'delete', 'approve'],
  },
  {
    key: 'settings.shifts',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Ca làm việc & Nhận diện ca',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Quản lý danh mục ca làm việc, giờ vào/ra và nghỉ trưa',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'settings.general',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Quy tắc chấm công chung',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Giờ chuẩn/ngày, ngưỡng 0.5/1.0 công, đi muộn/về sớm',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'edit'],
  },
  {
    key: 'settings.assignments',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Phân ca & Điều động bộ phận',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Xếp ca từng ngày, xoay ca nhanh, ca linh hoạt, điều động hỗ trợ',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit', 'delete', 'export'],
  },
  {
    key: 'settings.holidays',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Ngày lễ & Nghỉ bù',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Danh mục ngày lễ hưởng nguyên lương và lịch nghỉ bù',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'delete'],
  },
  {
    key: 'settings.locations',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Vị trí GPS & Bán kính',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Cấu hình xác minh GPS, tọa độ văn phòng/xưởng và Wi-Fi',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'settings.devices',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Máy chấm công & Kết nối',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Kết nối thiết bị Ronald Jack và đồng bộ log thủ công',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'settings.period_lock',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Chốt kỳ công & Khóa số liệu',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Chốt và khóa dữ liệu kỳ công hàng tháng',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'approve'],
  },
  {
    key: 'settings.salary_mode',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Phân loại tính lương (SP / HC)',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Thiết lập nhân sự tính theo Lương Khoán SP hay Hành chính',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'edit'],
  },
  {
    key: 'settings.piecework',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Lương khoán & Bậc tay nghề',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Đơn giá khoán và bậc tay nghề công nhân theo xưởng',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'settings.salaries',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Hồ sơ lương & Người phụ thuộc',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Mức lương cơ bản, lương đóng BH, MST và người phụ thuộc',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit'],
  },
  {
    key: 'settings.tax_policy',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Chính sách Thuế & BHXH',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Tỷ lệ BHXH/BHYT/BHTN, giảm trừ gia cảnh, hệ số OT',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'edit'],
  },
  {
    key: 'settings.payslip_access',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Mở/Khóa xem Phiếu lương',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Kích hoạt mở/khóa xem phiếu lương tháng cho nhân viên theo vai trò và bộ phận',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'edit', 'approve'],
  },
  {
    key: 'settings.grades',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Ngạch bậc lương P1',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Bảng ngạch lương P1 chuẩn 1–50 và cấu trúc lương ngày công + hiệu quả',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'settings.positions',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Khung tiêu chuẩn vị trí',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Bộ tiêu chuẩn năng lực cho từng vị trí công việc',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'settings.dictionary',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Từ điển năng lực & Hành vi',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Bộ tiêu chí năng lực và cơ chế cộng điểm vi mô',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'settings.accounts',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Người dùng & Tài khoản',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Quản lý danh sách tài khoản đăng nhập và gán vai trò',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'settings.permissions',
    parentKey: 'system_settings',
    label: '↳ Cài đặt: Quản lý Nhóm quyền (RBAC)',
    group: 'Cài đặt hệ thống & Phân quyền',
    description: 'Chỉnh sửa ma trận phân quyền Xem & Chức năng cho từng vai trò',
    paths: ['/cai-dat-he-thong'],
    actions: ['view', 'create', 'edit', 'delete'],
  },
];

function makePerm(
  view: boolean,
  opts: Partial<Omit<RoleModulePermission, 'view'>> = {},
): RoleModulePermission {
  return {
    view,
    create: Boolean(opts.create),
    edit: Boolean(opts.edit),
    delete: Boolean(opts.delete),
    approve: Boolean(opts.approve),
    export: Boolean(opts.export),
    scope: opts.scope || 'self',
  };
}

function buildDefaultRolesSeed() {
  const allModulesTrue = (scope: DataScope): Record<string, RoleModulePermission> => {
    const map: Record<string, RoleModulePermission> = {};
    for (const m of RBAC_MODULES) {
      map[m.key] = makePerm(true, {
        create: true,
        edit: true,
        delete: true,
        approve: true,
        export: true,
        scope,
      });
    }
    return map;
  };

  return [
    {
      roleKey: 'employee',
      label: 'Nhân viên',
      description: 'Xem công, phiếu lương cá nhân, chấm công GPS và gửi đơn từ',
      dataScope: 'self' as DataScope,
      isSystem: 1,
      color: '#334155',
      bgColor: '#f1f5f9',
      sortOrder: 1,
      permissions: {
        dashboard: makePerm(true, { scope: 'self' }),
        mobile_punch: makePerm(true, { create: true, scope: 'self' }),
        my_attendance: makePerm(true, { export: true, scope: 'self' }),
        my_payslip: makePerm(true, { export: true, scope: 'self' }),
        requests: makePerm(true, { create: true, edit: true, delete: true, scope: 'self' }),
        attendance_board: makePerm(false),
        meal_attendance: makePerm(false),
        daily_shift_plan: makePerm(false),
        payroll: makePerm(false),
        salary_grade_p2: makePerm(false),
        tax_report: makePerm(false),
        gross_net: makePerm(true, { scope: 'self' }),
        raw_logs: makePerm(false),
        employees: makePerm(false),
        org_structure: makePerm(false),
        recruitment: makePerm(false),
        reports_center: makePerm(false),
        devices: makePerm(false),
        system_settings: makePerm(false),
      },
    },
    {
      roleKey: 'manager',
      label: 'Quản lý / Trưởng phòng',
      description: 'Theo dõi công, xếp ca, phỏng vấn P2, thử việc & duyệt đơn trong nhánh đơn vị quản lý (+ kiêm nhiệm)',
      dataScope: 'org_tree' as DataScope,
      isSystem: 1,
      color: '#1d4ed8',
      bgColor: '#eff6ff',
      sortOrder: 2,
      permissions: {
        dashboard: makePerm(true, { export: true, scope: 'org_tree' }),
        mobile_punch: makePerm(true, { create: true, scope: 'self' }),
        my_attendance: makePerm(true, { export: true, scope: 'self' }),
        my_payslip: makePerm(true, { export: true, scope: 'self' }),
        requests: makePerm(true, { create: true, edit: true, approve: true, scope: 'org_tree' }),
        attendance_board: makePerm(true, { export: true, scope: 'org_tree' }),
        meal_attendance: makePerm(true, { export: true, scope: 'org_tree' }),
        daily_shift_plan: makePerm(true, { create: true, edit: true, delete: true, export: true, scope: 'org_tree' }),
        payroll: makePerm(false),
        salary_grade_p2: makePerm(true, { create: true, edit: true, scope: 'org_tree' }),
        tax_report: makePerm(false),
        gross_net: makePerm(true, { scope: 'self' }),
        raw_logs: makePerm(false),
        employees: makePerm(false),
        org_structure: makePerm(true, { scope: 'org_tree' }),
        recruitment: makePerm(true, { create: true, edit: true, approve: true, scope: 'org_tree' }),
        reports_center: makePerm(true, { export: true, scope: 'org_tree' }),
        devices: makePerm(false),
        system_settings: makePerm(true, { scope: 'org_tree' }),
      },
    },
    {
      roleKey: 'hr',
      label: 'HR / Chấm công',
      description: 'Quản trị chấm công, tính lương, hồ sơ nhân sự và thiết lập quy tắc toàn công ty',
      dataScope: 'all' as DataScope,
      isSystem: 1,
      color: '#047857',
      bgColor: '#ecfdf5',
      sortOrder: 3,
      permissions: {
        dashboard: makePerm(true, { export: true, scope: 'all' }),
        mobile_punch: makePerm(true, { create: true, scope: 'self' }),
        my_attendance: makePerm(true, { export: true, scope: 'self' }),
        my_payslip: makePerm(true, { export: true, scope: 'self' }),
        requests: makePerm(true, { create: true, edit: true, delete: true, approve: true, scope: 'all' }),
        attendance_board: makePerm(true, { edit: true, approve: true, export: true, scope: 'all' }),
        meal_attendance: makePerm(true, { create: true, edit: true, delete: true, export: true, scope: 'all' }),
        daily_shift_plan: makePerm(true, { create: true, edit: true, delete: true, export: true, scope: 'all' }),
        payroll: makePerm(true, { create: true, edit: true, approve: true, export: true, scope: 'all' }),
        salary_grade_p2: makePerm(true, { create: true, edit: true, delete: true, approve: true, export: true, scope: 'all' }),
        tax_report: makePerm(true, { export: true, scope: 'all' }),
        gross_net: makePerm(true, { scope: 'all' }),
        raw_logs: makePerm(true, { export: true, scope: 'all' }),
        employees: makePerm(true, { create: true, edit: true, delete: true, export: true, scope: 'all' }),
        org_structure: makePerm(true, { create: true, edit: true, delete: true, scope: 'all' }),
        'org_structure.org_chart': makePerm(true, { create: true, edit: true, delete: true, scope: 'all' }),
        'org_structure.positions': makePerm(true, { create: true, edit: true, delete: true, scope: 'all' }),
        'org_structure.career_grades': makePerm(true, { create: true, edit: true, delete: true, approve: true, scope: 'all' }),
        recruitment: makePerm(true, { create: true, edit: true, delete: true, approve: true, scope: 'all' }),
        reports_center: makePerm(true, { export: true, scope: 'all' }),
        devices: makePerm(true, { scope: 'all' }),
        system_settings: makePerm(true, { create: true, edit: true, approve: true, scope: 'all' }),
        'settings.payslip_access': makePerm(true, { edit: true, approve: true, scope: 'all' }),
      },
    },
    {
      roleKey: 'director',
      label: 'Ban giám đốc',
      description: 'Xem báo cáo tổng hợp, bảng lương, quyết toán thuế và phê duyệt toàn công ty',
      dataScope: 'all' as DataScope,
      isSystem: 1,
      color: '#7e22ce',
      bgColor: '#f3e8ff',
      sortOrder: 4,
      permissions: {
        dashboard: makePerm(true, { export: true, scope: 'all' }),
        mobile_punch: makePerm(true, { create: true, scope: 'self' }),
        my_attendance: makePerm(true, { export: true, scope: 'self' }),
        my_payslip: makePerm(true, { export: true, scope: 'self' }),
        requests: makePerm(true, { approve: true, scope: 'all' }),
        attendance_board: makePerm(true, { approve: true, export: true, scope: 'all' }),
        meal_attendance: makePerm(true, { export: true, scope: 'all' }),
        daily_shift_plan: makePerm(true, { export: true, scope: 'all' }),
        payroll: makePerm(true, { approve: true, export: true, scope: 'all' }),
        salary_grade_p2: makePerm(true, { approve: true, export: true, scope: 'all' }),
        tax_report: makePerm(true, { export: true, scope: 'all' }),
        gross_net: makePerm(true, { scope: 'all' }),
        raw_logs: makePerm(false),
        employees: makePerm(false),
        org_structure: makePerm(true, { edit: true, scope: 'all' }),
        'org_structure.org_chart': makePerm(true, { edit: true, scope: 'all' }),
        'org_structure.positions': makePerm(true, { edit: true, scope: 'all' }),
        'org_structure.career_grades': makePerm(true, { edit: true, approve: true, scope: 'all' }),
        recruitment: makePerm(true, { approve: true, scope: 'all' }),
        reports_center: makePerm(true, { export: true, scope: 'all' }),
        devices: makePerm(false),
        system_settings: makePerm(true, { scope: 'all' }),
      },
    },
    {
      roleKey: 'admin',
      label: 'Admin hệ thống',
      description: 'Toàn quyền quản trị hệ thống, thiết bị, tài khoản và phân quyền chi tiết',
      dataScope: 'all' as DataScope,
      isSystem: 1,
      color: '#b45309',
      bgColor: '#fef3c7',
      sortOrder: 5,
      permissions: allModulesTrue('all'),
    },
  ];
}

/** Cấu hình chung do HR thiết lập (lưu dạng JSON trong bảng att_general_settings). */
export type GeneralSettings = {
  /** Các ngày làm việc trong tuần: 0 = CN, 1 = T2 ... 6 = T7 */
  workingDays: number[];
  /** Ca mặc định áp dụng khi nhân viên / phòng ban chưa được gán ca */
  defaultShiftId: number | null;
  /** Số phút cho phép đi muộn trước khi tính là "Đi muộn" */
  lateGraceMinutes: number;
  /** Số phút cho phép về sớm trước khi tính là "Về sớm" */
  earlyLeaveGraceMinutes: number;
  /** Số giờ công chuẩn của 1 ngày */
  standardHoursPerDay: number;
  /** Có bắt buộc xác minh bán kính GPS khi chấm công di động hay không */
  requireGpsVerification: boolean;
  /** Có chỉ cho phép chấm công GPS qua App Mobile Native (chặn trình duyệt Web) hay không */
  requireNativeAppForGps: boolean;
  /** Số giờ làm tối thiểu để tính 0.5 công */
  halfDayMinHours: number;
  /** Số giờ làm tối thiểu để tính 1.0 công */
  fullDayMinHours: number;
  /** Số công tính khi chỉ quẹt 1 lần (0 hoặc 0.5) */
  singlePunchCredit: number;
};

export type WorkShift = {
  id: number;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
  workHours: number;
  isActive: boolean;
};

export type Holiday = {
  id: number;
  date: string;
  name: string;
  isPaid: boolean;
};

export type ShiftAssignment = {
  id: number;
  targetType: 'DEPARTMENT' | 'EMPLOYEE';
  targetCode: string;
  shiftId: number;
  shiftName?: string;
  effectiveFrom: string;
  effectiveTo: string | null;
};

export type DailyShiftPlan = {
  id: number;
  workDate: string;
  employeeCode: string;
  employeeName?: string;
  departmentName?: string;
  shiftType: 'FIXED' | 'FLEXIBLE' | 'OFF';
  shiftId: number | null;
  shiftName?: string | null;
  customStartTime: string | null;
  customEndTime: string | null;
  customBreakMinutes: number;
  supportDepartment: string | null;
  adminHours: number;
  note: string | null;
  updatedBy: string | null;
};

const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  workingDays: [1, 2, 3, 4, 5],
  defaultShiftId: null,
  lateGraceMinutes: 5,
  earlyLeaveGraceMinutes: 5,
  standardHoursPerDay: 8,
  requireGpsVerification: true,
  requireNativeAppForGps: false,
  halfDayMinHours: 3.5,
  fullDayMinHours: 6.5,
  singlePunchCredit: 0.5,
};

type GeneralRow = RowDataPacket & { settingValue: string };
type ShiftRow = RowDataPacket & {
  id: number;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
  workHours: string | number;
  isActive: number;
};
type HolidayRow = RowDataPacket & {
  id: number;
  date: string;
  name: string;
  isPaid: number;
};
type AssignmentRow = RowDataPacket & {
  id: number;
  targetType: 'DEPARTMENT' | 'EMPLOYEE';
  targetCode: string;
  shiftId: number;
  shiftName: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
};

@Injectable()
export class AttendanceSettingsService {
  private readonly logger = new Logger(AttendanceSettingsService.name);
  private initPromise?: Promise<void>;

  constructor(
    @Inject(MYSQL_POOL) private readonly pool: Pool,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  // ---------------------------------------------------------------------------
  // Khởi tạo bảng (bảng mới, không đụng tới bảng Mitaco cũ)
  // ---------------------------------------------------------------------------
  private ensureInitialized() {
    if (!this.initPromise) {
      this.initPromise = this.initialize().catch((error) => {
        this.initPromise = undefined;
        throw error;
      });
    }
    return this.initPromise;
  }

  private async initialize() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_general_settings (
        settingKey VARCHAR(64) NOT NULL PRIMARY KEY,
        settingValue TEXT NOT NULL,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) DEFAULT CHARSET=utf8mb4
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_work_shifts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(32) NOT NULL UNIQUE,
        name VARCHAR(128) NOT NULL,
        startTime CHAR(5) NOT NULL,
        endTime CHAR(5) NOT NULL,
        breakStart CHAR(5) NULL,
        breakEnd CHAR(5) NULL,
        workHours DECIMAL(4,2) NOT NULL DEFAULT 8,
        isActive TINYINT(1) NOT NULL DEFAULT 1,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) DEFAULT CHARSET=utf8mb4
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_holidays (
        id INT AUTO_INCREMENT PRIMARY KEY,
        holidayDate DATE NOT NULL UNIQUE,
        name VARCHAR(128) NOT NULL,
        isPaid TINYINT(1) NOT NULL DEFAULT 1,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) DEFAULT CHARSET=utf8mb4
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_shift_assignments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        targetType ENUM('DEPARTMENT','EMPLOYEE') NOT NULL,
        targetCode VARCHAR(64) NOT NULL,
        shiftId INT NOT NULL,
        effectiveFrom DATE NOT NULL,
        effectiveTo DATE NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_att_shift_target (targetType, targetCode)
      ) DEFAULT CHARSET=utf8mb4
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_daily_shift_plans (
        id INT AUTO_INCREMENT PRIMARY KEY,
        workDate DATE NOT NULL,
        employeeCode VARCHAR(32) NOT NULL,
        shiftType ENUM('FIXED','FLEXIBLE','OFF') NOT NULL DEFAULT 'FIXED',
        shiftId INT NULL,
        customStartTime CHAR(5) NULL,
        customEndTime CHAR(5) NULL,
        customBreakMinutes INT NOT NULL DEFAULT 0,
        supportDepartment VARCHAR(100) NULL,
        adminHours DECIMAL(5,2) NOT NULL DEFAULT 0,
        note VARCHAR(255) NULL,
        updatedBy VARCHAR(50) NULL,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_daily_plan_date_emp (workDate, employeeCode),
        INDEX idx_daily_plan_date (workDate),
        INDEX idx_daily_plan_support (supportDepartment, workDate)
      ) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_period_locks (
        monthPeriod VARCHAR(7) NOT NULL PRIMARY KEY,
        isLocked TINYINT(1) NOT NULL DEFAULT 1,
        lockedBy VARCHAR(64) NULL,
        note VARCHAR(255) NULL,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_user_accounts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(64) NOT NULL UNIQUE,
        fullName VARCHAR(128) NOT NULL,
        role VARCHAR(64) NOT NULL DEFAULT 'employee',
        department VARCHAR(128) NULL,
        employeeCode VARCHAR(32) NULL,
        allowedDepartments VARCHAR(500) NULL,
        passwordHash VARCHAR(255) NULL,
        isActive TINYINT(1) NOT NULL DEFAULT 1,
        lastLogin DATETIME NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    try {
      await this.pool.query(`ALTER TABLE att_user_accounts MODIFY COLUMN role VARCHAR(64) NOT NULL DEFAULT 'employee'`);
    } catch {}
    try {
      await this.pool.query(`ALTER TABLE att_user_accounts ADD COLUMN allowedDepartments VARCHAR(500) NULL`);
    } catch {}

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_roles (
        roleKey VARCHAR(64) NOT NULL PRIMARY KEY,
        label VARCHAR(120) NOT NULL,
        description VARCHAR(255) NULL,
        dataScope VARCHAR(24) NOT NULL DEFAULT 'self',
        isSystem TINYINT(1) NOT NULL DEFAULT 0,
        color VARCHAR(32) NOT NULL DEFAULT '#334155',
        bgColor VARCHAR(32) NOT NULL DEFAULT '#f1f5f9',
        permissionsJson LONGTEXT NOT NULL,
        sortOrder INT NOT NULL DEFAULT 100,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [roleCount] = await this.pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM att_roles',
    );
    if (Number(roleCount[0]?.total ?? 0) === 0) {
      for (const r of buildDefaultRolesSeed()) {
        await this.pool.execute(
          `INSERT INTO att_roles (roleKey, label, description, dataScope, isSystem, color, bgColor, permissionsJson, sortOrder)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.roleKey,
            r.label,
            r.description,
            r.dataScope,
            r.isSystem,
            r.color,
            r.bgColor,
            JSON.stringify(r.permissions),
            r.sortOrder,
          ],
        );
      }
    }
    const [accCount] = await this.pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM att_user_accounts',
    );
    if (Number(accCount[0]?.total ?? 0) === 0) {
      await this.pool.execute(
        `INSERT INTO att_user_accounts (username, fullName, role, department, isActive)
         VALUES ('admin', 'Quản trị viên Hệ thống', 'admin', 'Hệ thống', 1)`,
      );
    }
    try {
      await this.pool.query(
        `ALTER TABLE att_daily_shift_plans CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      );
    } catch {}

    // Tạo sẵn 1 ca hành chính mặc định nếu chưa có ca nào
    const [shiftCount] = await this.pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM att_work_shifts',
    );
    if (Number(shiftCount[0]?.total ?? 0) === 0) {
      await this.pool.execute(
        `INSERT INTO att_work_shifts (code, name, startTime, endTime, breakStart, breakEnd, workHours)
         VALUES ('HC', 'Ca hành chính', '08:00', '17:00', '12:00', '13:00', 8)`,
      );
      this.logger.log('Đã tạo ca mặc định "Ca hành chính" 08:00 - 17:00');
    }
  }

  // ---------------------------------------------------------------------------
  // Cấu hình chung
  // ---------------------------------------------------------------------------
  async getGeneralSettings(): Promise<GeneralSettings> {
    await this.ensureInitialized();
    const [rows] = await this.pool.execute<GeneralRow[]>(
      `SELECT settingValue FROM att_general_settings WHERE settingKey = 'general'`,
    );
    if (rows.length === 0) {
      return { ...DEFAULT_GENERAL_SETTINGS };
    }
    try {
      return {
        ...DEFAULT_GENERAL_SETTINGS,
        ...(JSON.parse(rows[0].settingValue) as Partial<GeneralSettings>),
      };
    } catch {
      return { ...DEFAULT_GENERAL_SETTINGS };
    }
  }

  async updateGeneralSettings(dto: GeneralSettingsDto): Promise<GeneralSettings> {
    const current = await this.getGeneralSettings();
    const next: GeneralSettings = {
      ...current,
      ...Object.fromEntries(
        Object.entries(dto).filter(([, value]) => value !== undefined),
      ),
    };
    next.workingDays = Array.from(new Set(next.workingDays))
      .filter((d) => d >= 0 && d <= 6)
      .sort();

    await this.pool.execute(
      `INSERT INTO att_general_settings (settingKey, settingValue)
       VALUES ('general', ?)
       ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue)`,
      [JSON.stringify(next)],
    );
    return next;
  }

  // ---------------------------------------------------------------------------
  // Ca làm việc
  // ---------------------------------------------------------------------------
  async listShifts(): Promise<WorkShift[]> {
    await this.ensureInitialized();
    const [rows] = await this.pool.execute<ShiftRow[]>(
      `SELECT id, code, name, startTime, endTime, breakStart, breakEnd, workHours, isActive
       FROM att_work_shifts ORDER BY startTime, code`,
    );
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      startTime: r.startTime,
      endTime: r.endTime,
      breakStart: r.breakStart,
      breakEnd: r.breakEnd,
      workHours: Number(r.workHours),
      isActive: Boolean(r.isActive),
    }));
  }

  async createShift(dto: WorkShiftDto) {
    await this.ensureInitialized();
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO att_work_shifts (code, name, startTime, endTime, breakStart, breakEnd, workHours, isActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dto.code.trim().toUpperCase(),
        dto.name.trim(),
        dto.startTime,
        dto.endTime,
        dto.breakStart || null,
        dto.breakEnd || null,
        dto.workHours ?? 8,
        dto.isActive === false ? 0 : 1,
      ],
    );
    return { id: result.insertId };
  }

  async updateShift(id: number, dto: WorkShiftDto) {
    await this.ensureInitialized();
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE att_work_shifts
       SET code = ?, name = ?, startTime = ?, endTime = ?, breakStart = ?, breakEnd = ?, workHours = ?, isActive = ?
       WHERE id = ?`,
      [
        dto.code.trim().toUpperCase(),
        dto.name.trim(),
        dto.startTime,
        dto.endTime,
        dto.breakStart || null,
        dto.breakEnd || null,
        dto.workHours ?? 8,
        dto.isActive === false ? 0 : 1,
        id,
      ],
    );
    if (result.affectedRows === 0) throw new NotFoundException('Không tìm thấy ca làm việc');
    return { id };
  }

  async deleteShift(id: number) {
    await this.ensureInitialized();
    await this.pool.execute('DELETE FROM att_shift_assignments WHERE shiftId = ?', [id]);
    const [result] = await this.pool.execute<ResultSetHeader>(
      'DELETE FROM att_work_shifts WHERE id = ?',
      [id],
    );
    if (result.affectedRows === 0) throw new NotFoundException('Không tìm thấy ca làm việc');
    return { id };
  }

  // ---------------------------------------------------------------------------
  // Ngày lễ
  // ---------------------------------------------------------------------------
  async listHolidays(year?: number): Promise<Holiday[]> {
    await this.ensureInitialized();
    const params: Array<string> = [];
    let sql = `SELECT id, DATE_FORMAT(holidayDate, '%Y-%m-%d') AS date, name, isPaid FROM att_holidays`;
    if (year) {
      sql += ' WHERE holidayDate >= ? AND holidayDate <= ?';
      params.push(`${year}-01-01`, `${year}-12-31`);
    }
    sql += ' ORDER BY holidayDate';
    const [rows] = await this.pool.execute<HolidayRow[]>(sql, params);
    return rows.map((r) => ({ id: r.id, date: r.date, name: r.name, isPaid: Boolean(r.isPaid) }));
  }

  async getHolidayMap(from: string, to: string): Promise<Map<string, Holiday>> {
    await this.ensureInitialized();
    const [rows] = await this.pool.execute<HolidayRow[]>(
      `SELECT id, DATE_FORMAT(holidayDate, '%Y-%m-%d') AS date, name, isPaid
       FROM att_holidays WHERE holidayDate >= ? AND holidayDate <= ?`,
      [from, to],
    );
    return new Map(
      rows.map((r) => [r.date, { id: r.id, date: r.date, name: r.name, isPaid: Boolean(r.isPaid) }]),
    );
  }

  async createHoliday(dto: HolidayDto) {
    await this.ensureInitialized();
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO att_holidays (holidayDate, name, isPaid) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), isPaid = VALUES(isPaid)`,
      [dto.date, dto.name.trim(), dto.isPaid === false ? 0 : 1],
    );
    return { id: result.insertId };
  }

  async deleteHoliday(id: number) {
    await this.ensureInitialized();
    await this.pool.execute('DELETE FROM att_holidays WHERE id = ?', [id]);
    return { id };
  }

  // ---------------------------------------------------------------------------
  // Gán ca cho phòng ban / nhân viên
  // ---------------------------------------------------------------------------
  async listAssignments(): Promise<ShiftAssignment[]> {
    await this.ensureInitialized();
    const [rows] = await this.pool.execute<AssignmentRow[]>(
      `SELECT a.id, a.targetType, a.targetCode, a.shiftId, s.name AS shiftName,
              DATE_FORMAT(a.effectiveFrom, '%Y-%m-%d') AS effectiveFrom,
              DATE_FORMAT(a.effectiveTo, '%Y-%m-%d') AS effectiveTo
       FROM att_shift_assignments a
       LEFT JOIN att_work_shifts s ON s.id = a.shiftId
       ORDER BY a.targetType, a.targetCode, a.effectiveFrom DESC`,
    );
    return rows.map((r) => ({ ...r, shiftName: r.shiftName ?? undefined }));
  }

  async createAssignment(dto: ShiftAssignmentDto) {
    await this.ensureInitialized();
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO att_shift_assignments (targetType, targetCode, shiftId, effectiveFrom, effectiveTo)
       VALUES (?, ?, ?, ?, ?)`,
      [dto.targetType, dto.targetCode.trim(), dto.shiftId, dto.effectiveFrom, dto.effectiveTo || null],
    );
    return { id: result.insertId };
  }

  async deleteAssignment(id: number) {
    await this.ensureInitialized();
    await this.pool.execute('DELETE FROM att_shift_assignments WHERE id = ?', [id]);
    return { id };
  }

  // ---------------------------------------------------------------------------
  // Phân ca từng người từng ngày, Ca linh hoạt, Điều động hỗ trợ & Giờ HC
  // ---------------------------------------------------------------------------
  async listDailyPlans(
    startDate: string,
    endDate: string,
    departmentName?: string,
  ): Promise<DailyShiftPlan[]> {
    await this.ensureInitialized();
    let sql = `
      SELECT
        p.id,
        DATE_FORMAT(p.workDate, '%Y-%m-%d') AS workDate,
        p.employeeCode,
        nv.full_name AS employeeName,
        pb.name AS departmentName,
        p.shiftType,
        p.shiftId,
        s.name AS shiftName,
        p.customStartTime,
        p.customEndTime,
        p.customBreakMinutes,
        p.supportDepartment,
        p.adminHours,
        p.note,
        p.updatedBy
      FROM att_daily_shift_plans p
      LEFT JOIN employees nv ON p.employeeCode COLLATE utf8mb4_unicode_ci = nv.employee_code COLLATE utf8mb4_unicode_ci
      LEFT JOIN departments pb ON nv.department_code = pb.department_code
      LEFT JOIN att_work_shifts s ON p.shiftId = s.id
      WHERE p.workDate BETWEEN ? AND ?
    `;
    const params: any[] = [startDate, endDate];
    if (departmentName) {
      sql += ` AND (pb.name = ? OR p.supportDepartment = ?) `;
      params.push(departmentName, departmentName);
    }
    sql += ` ORDER BY p.workDate ASC, p.employeeCode ASC`;

    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => ({
      id: Number(r.id),
      workDate: String(r.workDate),
      employeeCode: String(r.employeeCode),
      employeeName: r.employeeName || undefined,
      departmentName: r.departmentName || undefined,
      shiftType: (r.shiftType || 'FIXED') as 'FIXED' | 'FLEXIBLE' | 'OFF',
      shiftId: r.shiftId != null ? Number(r.shiftId) : null,
      shiftName: r.shiftName || null,
      customStartTime: r.customStartTime || null,
      customEndTime: r.customEndTime || null,
      customBreakMinutes: Number(r.customBreakMinutes || 0),
      supportDepartment: r.supportDepartment || null,
      adminHours: Number(r.adminHours || 0),
      note: r.note || null,
      updatedBy: r.updatedBy || null,
    }));
  }

  /**
   * Lịch phân ca hiệu lực cho 1 nhân viên (dùng cho màn hình "Công & Lịch ca của tôi" & Dashboard nhân viên).
   * Thứ tự ưu tiên:
   * 1. Phân ca từng ngày (att_daily_shift_plans) — Ca cố định / Ca linh hoạt / Nghỉ ca
   * 2. Ngày lễ (att_holidays)
   * 3. Gán ca định kỳ (att_shift_assignments) theo nhân viên -> theo phòng ban
   * 4. Ngày nghỉ cuối tuần (ngoài workingDays) hoặc ca mặc định
   */
  async getMySchedule(employeeCode: string, startDate: string, endDate: string) {
    await this.ensureInitialized();
    const cleanCode = String(employeeCode || '').trim();
    if (!cleanCode) {
      return {
        employeeCode: '',
        employeeName: '',
        departmentName: '',
        startDate,
        endDate,
        days: [],
      };
    }

    const [empRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT nv.employee_code AS employeeCode,
              nv.full_name AS employeeName,
              nv.department_code AS departmentCode,
              pb.name AS departmentName
       FROM employees nv
       LEFT JOIN departments pb ON nv.department_code = pb.department_code
       WHERE nv.employee_code COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci
       LIMIT 1`,
      [cleanCode],
    );

    const employeeName = empRows[0]?.employeeName ? String(empRows[0].employeeName) : cleanCode;
    const departmentCode = empRows[0]?.departmentCode ? String(empRows[0].departmentCode) : '';
    const departmentName = empRows[0]?.departmentName ? String(empRows[0].departmentName) : '';

    const [general, shifts, assignments, holidays] = await Promise.all([
      this.getGeneralSettings(),
      this.listShifts(),
      this.listAssignments(),
      this.listHolidays(),
    ]);

    const shiftById = new Map(shifts.map((s) => [Number(s.id), s]));
    const defaultShift =
      (general?.defaultShiftId ? shiftById.get(Number(general.defaultShiftId)) : null) ||
      shifts.find(
        (s) =>
          s.isActive &&
          (String(s.code || '').toUpperCase() === 'HC' ||
            String(s.name || '').toLowerCase().includes('hành chính')),
      ) ||
      shifts.find((s) => s.isActive) ||
      shifts[0] ||
      null;
    const holidayByDate = new Map(holidays.map((h) => [String(h.date), h.name]));

    const [planRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT
        p.id,
        DATE_FORMAT(p.workDate, '%Y-%m-%d') AS workDate,
        p.shiftType,
        p.shiftId,
        p.customStartTime,
        p.customEndTime,
        p.customBreakMinutes,
        p.supportDepartment,
        p.adminHours,
        p.note,
        p.updatedBy
       FROM att_daily_shift_plans p
       WHERE p.employeeCode COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci
         AND p.workDate BETWEEN ? AND ?
       ORDER BY p.workDate ASC`,
      [cleanCode, startDate, endDate],
    );
    const planByDate = new Map(planRows.map((r) => [String(r.workDate), r]));

    // Build date range safely in UTC to avoid TZ drift
    const workingDaysSet = new Set<number>(
      Array.isArray(general?.workingDays) && general.workingDays.length > 0
        ? general.workingDays.map(Number)
        : [1, 2, 3, 4, 5, 6],
    );
    const DOW_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

    const [sy, sm, sd] = startDate.split('-').map(Number);
    const [ey, em, ed] = endDate.split('-').map(Number);
    const cursor = new Date(Date.UTC(sy, (sm || 1) - 1, sd || 1));
    const endUtc = new Date(Date.UTC(ey, (em || 1) - 1, ed || 1));

    const days: Array<{
      date: string;
      day: number;
      dayOfWeek: string;
      isWeekend: boolean;
      holidayName: string | null;
      source: 'DAILY_PLAN' | 'ASSIGNMENT' | 'DEFAULT' | 'WEEKEND' | 'HOLIDAY';
      shiftType: 'FIXED' | 'FLEXIBLE' | 'OFF' | 'HOLIDAY' | 'WEEKEND';
      shiftId: number | null;
      shiftCode: string | null;
      shiftName: string | null;
      startTime: string | null;
      endTime: string | null;
      breakStart: string | null;
      breakEnd: string | null;
      breakMinutes: number;
      workHours: number | null;
      supportDepartment: string | null;
      adminHours: number;
      note: string | null;
      updatedBy: string | null;
    }> = [];

    const maxGuard = 65;
    let count = 0;
    while (cursor <= endUtc && count < maxGuard) {
      count++;
      const yyyy = cursor.getUTCFullYear();
      const mm = String(cursor.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(cursor.getUTCDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      const dow = cursor.getUTCDay(); // 0=CN, 1=T2...
      const isWeekend = !workingDaysSet.has(dow);
      const holidayName = holidayByDate.get(dateStr) || null;
      const plan = planByDate.get(dateStr);

      if (plan) {
        const sType = String(plan.shiftType || 'FIXED').toUpperCase() as 'FIXED' | 'FLEXIBLE' | 'OFF';
        const shift = plan.shiftId != null ? shiftById.get(Number(plan.shiftId)) : null;
        days.push({
          date: dateStr,
          day: Number(dd),
          dayOfWeek: DOW_LABELS[dow],
          isWeekend,
          holidayName,
          source: 'DAILY_PLAN',
          shiftType: sType,
          shiftId: shift ? shift.id : null,
          shiftCode: sType === 'OFF' ? 'OFF' : sType === 'FLEXIBLE' ? 'LH' : shift?.code || 'CA',
          shiftName:
            sType === 'OFF'
              ? 'Nghỉ theo lịch phân ca'
              : sType === 'FLEXIBLE'
                ? 'Ca linh hoạt'
                : shift?.name || 'Ca phân công',
          startTime:
            sType === 'OFF'
              ? null
              : sType === 'FLEXIBLE'
                ? plan.customStartTime || null
                : shift?.startTime || null,
          endTime:
            sType === 'OFF'
              ? null
              : sType === 'FLEXIBLE'
                ? plan.customEndTime || null
                : shift?.endTime || null,
          breakStart: sType === 'FIXED' ? shift?.breakStart || null : null,
          breakEnd: sType === 'FIXED' ? shift?.breakEnd || null : null,
          breakMinutes: Number(plan.customBreakMinutes || 0),
          workHours: sType === 'OFF' ? 0 : shift ? Number(shift.workHours) : null,
          supportDepartment: plan.supportDepartment ? String(plan.supportDepartment) : null,
          adminHours: Number(plan.adminHours || 0),
          note: plan.note ? String(plan.note) : null,
          updatedBy: plan.updatedBy ? String(plan.updatedBy) : null,
        });
      } else if (holidayName) {
        days.push({
          date: dateStr,
          day: Number(dd),
          dayOfWeek: DOW_LABELS[dow],
          isWeekend,
          holidayName,
          source: 'HOLIDAY',
          shiftType: 'HOLIDAY',
          shiftId: null,
          shiftCode: 'LỄ',
          shiftName: holidayName,
          startTime: null,
          endTime: null,
          breakStart: null,
          breakEnd: null,
          breakMinutes: 0,
          workHours: 0,
          supportDepartment: null,
          adminHours: 0,
          note: null,
          updatedBy: null,
        });
      } else if (isWeekend) {
        days.push({
          date: dateStr,
          day: Number(dd),
          dayOfWeek: DOW_LABELS[dow],
          isWeekend: true,
          holidayName: null,
          source: 'WEEKEND',
          shiftType: 'WEEKEND',
          shiftId: null,
          shiftCode: 'CN',
          shiftName: 'Nghỉ cuối tuần',
          startTime: null,
          endTime: null,
          breakStart: null,
          breakEnd: null,
          breakMinutes: 0,
          workHours: 0,
          supportDepartment: null,
          adminHours: 0,
          note: null,
          updatedBy: null,
        });
      } else {
        // Check effective shift assignment (employee-specific first, then department)
        const matchingEmpAssign = assignments.find(
          (a) =>
            String(a.targetType).toLowerCase() === 'employee' &&
            String(a.targetCode).trim().toUpperCase() === cleanCode.toUpperCase() &&
            (!a.effectiveFrom || a.effectiveFrom <= dateStr) &&
            (!a.effectiveTo || a.effectiveTo >= dateStr),
        );
        const matchingDeptAssign = !matchingEmpAssign
          ? assignments.find(
              (a) =>
                String(a.targetType).toLowerCase() === 'department' &&
                (String(a.targetCode).trim().toLowerCase() === departmentCode.toLowerCase() ||
                  String(a.targetCode).trim().toLowerCase() === departmentName.toLowerCase()) &&
                (!a.effectiveFrom || a.effectiveFrom <= dateStr) &&
                (!a.effectiveTo || a.effectiveTo >= dateStr),
            )
          : null;
        const chosenAssign = matchingEmpAssign || matchingDeptAssign;
        const shift = chosenAssign ? shiftById.get(Number(chosenAssign.shiftId)) : defaultShift;

        days.push({
          date: dateStr,
          day: Number(dd),
          dayOfWeek: DOW_LABELS[dow],
          isWeekend: false,
          holidayName: null,
          source: chosenAssign ? 'ASSIGNMENT' : 'DEFAULT',
          shiftType: 'FIXED',
          shiftId: shift ? shift.id : null,
          shiftCode: shift?.code || 'HC',
          shiftName: shift?.name || 'Ca hành chính',
          startTime: shift?.startTime || '08:00',
          endTime: shift?.endTime || '17:00',
          breakStart: shift?.breakStart || null,
          breakEnd: shift?.breakEnd || null,
          breakMinutes: 0,
          workHours: shift ? Number(shift.workHours) : 8,
          supportDepartment: null,
          adminHours: 0,
          note: null,
          updatedBy: null,
        });
      }

      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return {
      employeeCode: cleanCode,
      employeeName,
      departmentName,
      startDate,
      endDate,
      days,
    };
  }

  private async assertEmployeeInDepartment(employeeCode: string, scopedDepartment: string) {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT pb.name AS departmentName
       FROM employees nv
       LEFT JOIN departments pb ON nv.department_code = pb.department_code
       WHERE nv.employee_code = ?`,
      [employeeCode],
    );
    const actualDept = rows[0]?.departmentName || '';
    if (actualDept !== scopedDepartment) {
      throw new ForbiddenException(
        `Bạn chỉ có quyền phân ca cho nhân sự thuộc bộ phận "${scopedDepartment}" (NV ${employeeCode} thuộc "${actualDept}").`,
      );
    }
  }

  async upsertDailyPlan(
    dto: DailyShiftPlanDto,
    updatedBy?: string,
    scopedDepartment?: string,
    suppressNotify = false,
  ) {
    await this.ensureInitialized();
    const empCode = dto.employeeCode.trim();
    if (scopedDepartment) {
      await this.assertEmployeeInDepartment(empCode, scopedDepartment);
    }

    const supportDept = dto.supportDepartment?.trim() || null;
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO att_daily_shift_plans
         (workDate, employeeCode, shiftType, shiftId, customStartTime, customEndTime, customBreakMinutes, supportDepartment, adminHours, note, updatedBy)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         shiftType = VALUES(shiftType),
         shiftId = VALUES(shiftId),
         customStartTime = VALUES(customStartTime),
         customEndTime = VALUES(customEndTime),
         customBreakMinutes = VALUES(customBreakMinutes),
         supportDepartment = VALUES(supportDepartment),
         adminHours = VALUES(adminHours),
         note = VALUES(note),
         updatedBy = VALUES(updatedBy)`,
      [
        dto.workDate,
        empCode,
        dto.shiftType,
        dto.shiftType === 'FIXED' ? (dto.shiftId ?? null) : null,
        dto.shiftType === 'FLEXIBLE' ? (dto.customStartTime ?? null) : null,
        dto.shiftType === 'FLEXIBLE' ? (dto.customEndTime ?? null) : null,
        dto.shiftType === 'FLEXIBLE' ? Number(dto.customBreakMinutes ?? 0) : 0,
        supportDept,
        Number(dto.adminHours ?? 0),
        dto.note?.trim() || null,
        updatedBy || null,
      ],
    );
    if (!suppressNotify && this.notificationsService) {
      const shiftDesc =
        dto.shiftType === 'OFF'
          ? 'Nghỉ theo lịch phân ca'
          : dto.shiftType === 'FLEXIBLE'
            ? `Ca linh hoạt (${dto.customStartTime || ''}–${dto.customEndTime || ''})`
            : 'Ca làm việc mới';
      void this.notificationsService
        .notifyEmployees([empCode], {
          title: 'Cập nhật Lịch đi ca',
          message: `Ngày ${dto.workDate}: ${shiftDesc}${supportDept ? ` • Hỗ trợ: ${supportDept}` : ''}.`,
          endpoint: '/cong-cua-toi',
          category: 'shift',
        })
        .catch(() => {});
    }
    return { id: result.insertId, workDate: dto.workDate, employeeCode: empCode };
  }

  async batchUpsertDailyPlans(
    items: DailyShiftPlanDto[],
    updatedBy?: string,
    scopedDepartment?: string,
  ) {
    await this.ensureInitialized();
    let count = 0;
    const daysByEmp = new Map<string, number>();
    for (const item of items) {
      await this.upsertDailyPlan(item, updatedBy, scopedDepartment, true);
      const code = item.employeeCode.trim();
      daysByEmp.set(code, (daysByEmp.get(code) || 0) + 1);
      count++;
    }
    if (this.notificationsService && daysByEmp.size > 0) {
      for (const [code, dayCnt] of daysByEmp.entries()) {
        void this.notificationsService
          .notifyEmployees([code], {
            title: 'Lịch phân ca / Xoay ca mới',
            message: `Lịch đi ca của bạn vừa được cập nhật (${dayCnt} ngày). Bấm để xem chi tiết ca làm việc.`,
            endpoint: '/cong-cua-toi',
            category: 'shift',
          })
          .catch(() => {});
      }
    }
    return { success: true, count };
  }

  async deleteDailyPlan(id: number, scopedDepartment?: string) {
    await this.ensureInitialized();
    if (scopedDepartment) {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT employeeCode FROM att_daily_shift_plans WHERE id = ?`,
        [id],
      );
      if (rows[0]?.employeeCode) {
        await this.assertEmployeeInDepartment(String(rows[0].employeeCode), scopedDepartment);
      }
    }
    await this.pool.execute('DELETE FROM att_daily_shift_plans WHERE id = ?', [id]);
    return { id };
  }

  // ---------------------------------------------------------------------------
  // Chốt công tháng (lưu MySQL thay cho localStorage)
  // ---------------------------------------------------------------------------
  async listPeriodLocks() {
    await this.ensureInitialized();
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT monthPeriod, isLocked, lockedBy, note,
              DATE_FORMAT(updatedAt, '%Y-%m-%d %H:%i') AS updatedAt
       FROM att_period_locks
       ORDER BY monthPeriod DESC`,
    );
    return rows.map((r) => ({
      monthPeriod: String(r.monthPeriod),
      isLocked: Boolean(Number(r.isLocked) === 1),
      lockedBy: r.lockedBy || null,
      note: r.note || null,
      updatedAt: r.updatedAt || null,
    }));
  }

  async setPeriodLock(
    monthPeriod: string,
    isLocked: boolean,
    lockedBy?: string,
    note?: string,
  ) {
    await this.ensureInitialized();
    await this.pool.execute(
      `INSERT INTO att_period_locks (monthPeriod, isLocked, lockedBy, note)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         isLocked = VALUES(isLocked),
         lockedBy = VALUES(lockedBy),
         note = VALUES(note)`,
      [monthPeriod, isLocked ? 1 : 0, lockedBy || null, note || null],
    );
    return { monthPeriod, isLocked };
  }

  // ---------------------------------------------------------------------------
  // Tài khoản người dùng & Phân quyền động (lưu MySQL)
  // ---------------------------------------------------------------------------
  getRbacModules() {
    return RBAC_MODULES;
  }

  async listRoles() {
    await this.ensureInitialized();
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT roleKey, label, description, dataScope, isSystem, color, bgColor, permissionsJson, sortOrder
       FROM att_roles
       ORDER BY sortOrder ASC, roleKey ASC`,
    );
    return rows.map((r) => {
      let permissions: Record<string, RoleModulePermission> = {};
      try {
        permissions = JSON.parse(String(r.permissionsJson || '{}'));
      } catch {
        permissions = {};
      }
      const roleKey = String(r.roleKey);
      const fallbackScope = (r.dataScope || 'self') as DataScope;

      if (!permissions.my_payslip && permissions.my_attendance) {
        permissions.my_payslip = { ...permissions.my_attendance };
      }
      for (const mod of RBAC_MODULES) {
        if (permissions[mod.key]) continue;
        if (roleKey === 'admin') {
          permissions[mod.key] = makePerm(true, {
            create: true,
            edit: true,
            delete: true,
            approve: true,
            export: true,
            scope: 'all',
          });
        } else if (mod.key === 'settings.permissions') {
          permissions[mod.key] = makePerm(false, { scope: fallbackScope });
        } else if (mod.key === 'settings.payslip_access') {
          const seedRole = buildDefaultRolesSeed().find((sr) => sr.roleKey === roleKey);
          const seedPerm = (seedRole?.permissions as Record<string, RoleModulePermission> | undefined)?.[mod.key];
          permissions[mod.key] = seedPerm ? { ...seedPerm } : makePerm(false, { scope: fallbackScope });
        } else if (mod.parentKey && permissions[mod.parentKey]) {
          const seedRole = buildDefaultRolesSeed().find((sr) => sr.roleKey === roleKey);
          const seedPerm = (seedRole?.permissions as Record<string, RoleModulePermission> | undefined)?.[mod.key];
          permissions[mod.key] = seedPerm ? { ...seedPerm } : { ...permissions[mod.parentKey] };
        } else {
          // Kế thừa quyền mặc định từ seed nếu là module mới được bổ sung vào hệ thống
          const seedRole = buildDefaultRolesSeed().find((sr) => sr.roleKey === roleKey);
          const seedPerm = (seedRole?.permissions as Record<string, RoleModulePermission> | undefined)?.[mod.key];
          permissions[mod.key] = seedPerm
            ? { ...seedPerm }
            : makePerm(false, { scope: fallbackScope });
        }
      }

      return {
        roleKey,
        label: String(r.label),
        description: r.description ? String(r.description) : '',
        dataScope: (r.dataScope || 'self') as DataScope,
        isSystem: Boolean(Number(r.isSystem) === 1),
        color: String(r.color || '#334155'),
        bgColor: String(r.bgColor || '#f1f5f9'),
        sortOrder: Number(r.sortOrder ?? 100),
        permissions,
      };
    });
  }

  async upsertRole(dto: {
    roleKey: string;
    label: string;
    description?: string;
    dataScope?: DataScope;
    color?: string;
    bgColor?: string;
    sortOrder?: number;
    permissions?: Record<string, Partial<RoleModulePermission>>;
  }) {
    await this.ensureInitialized();
    const key = String(dto.roleKey || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');
    if (!key || key.length < 2) {
      throw new BadRequestException('Mã vai trò (roleKey) phải có ít nhất 2 ký tự (a-z, 0-9, _, -).');
    }
    if (!dto.label || !dto.label.trim()) {
      throw new BadRequestException('Tên vai trò không được để trống.');
    }

    const defaultScope: DataScope =
      dto.dataScope && VALID_DATA_SCOPES.has(dto.dataScope) ? dto.dataScope : 'self';

    const normalizedPerms: Record<string, RoleModulePermission> = {};
    for (const m of RBAC_MODULES) {
      const p = dto.permissions?.[m.key] || {};
      normalizedPerms[m.key] = makePerm(Boolean(p.view), {
        create: Boolean(p.create),
        edit: Boolean(p.edit),
        delete: Boolean(p.delete),
        approve: Boolean(p.approve),
        export: Boolean(p.export),
        scope: p.scope && VALID_DATA_SCOPES.has(p.scope) ? p.scope : defaultScope,
      });
    }

    await this.pool.execute(
      `INSERT INTO att_roles (roleKey, label, description, dataScope, isSystem, color, bgColor, permissionsJson, sortOrder)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         label = VALUES(label),
         description = VALUES(description),
         dataScope = VALUES(dataScope),
         color = VALUES(color),
         bgColor = VALUES(bgColor),
         permissionsJson = VALUES(permissionsJson),
         sortOrder = VALUES(sortOrder)`,
      [
        key,
        dto.label.trim(),
        dto.description?.trim() || '',
        defaultScope,
        dto.color?.trim() || '#334155',
        dto.bgColor?.trim() || '#f1f5f9',
        JSON.stringify(normalizedPerms),
        Number.isFinite(Number(dto.sortOrder)) ? Number(dto.sortOrder) : 50,
      ],
    );

    const roles = await this.listRoles();
    return roles.find((r) => r.roleKey === key);
  }

  async deleteRole(roleKey: string) {
    await this.ensureInitialized();
    const [existing] = await this.pool.query<RowDataPacket[]>(
      'SELECT roleKey, isSystem FROM att_roles WHERE roleKey = ? LIMIT 1',
      [roleKey],
    );
    if (existing.length === 0) {
      throw new NotFoundException(`Không tìm thấy vai trò "${roleKey}".`);
    }
    if (Number(existing[0].isSystem) === 1) {
      throw new BadRequestException('Không thể xóa vai trò mặc định của hệ thống (chỉ có thể chỉnh sửa quyền).');
    }
    const [used] = await this.pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM att_user_accounts WHERE role = ?',
      [roleKey],
    );
    const usedCount = Number(used[0]?.cnt ?? 0);
    if (usedCount > 0) {
      throw new BadRequestException(
        `Đang có ${usedCount} tài khoản gắn vai trò "${roleKey}". Vui lòng chuyển các tài khoản này sang vai trò khác trước khi xóa.`,
      );
    }
    await this.pool.execute('DELETE FROM att_roles WHERE roleKey = ?', [roleKey]);
    return { roleKey, deleted: true };
  }

  async resetDefaultRoles() {
    await this.ensureInitialized();
    for (const r of buildDefaultRolesSeed()) {
      await this.pool.execute(
        `INSERT INTO att_roles (roleKey, label, description, dataScope, isSystem, color, bgColor, permissionsJson, sortOrder)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           label = VALUES(label),
           description = VALUES(description),
           dataScope = VALUES(dataScope),
           color = VALUES(color),
           bgColor = VALUES(bgColor),
           permissionsJson = VALUES(permissionsJson),
           sortOrder = VALUES(sortOrder)`,
        [
          r.roleKey,
          r.label,
          r.description,
          r.dataScope,
          r.isSystem,
          r.color,
          r.bgColor,
          JSON.stringify(r.permissions),
          r.sortOrder,
        ],
      );
    }
    return this.listRoles();
  }

  async hasRolePermission(
    roleKey: string | undefined,
    moduleKey: string,
    action: keyof Omit<RoleModulePermission, 'scope'> = 'view',
  ): Promise<boolean> {
    if (!roleKey || roleKey === 'admin') return true;
    const roles = await this.listRoles();
    const role = roles.find((r) => r.roleKey === roleKey);
    if (!role) return false;
    return Boolean(role.permissions?.[moduleKey]?.[action]);
  }

  async listUserAccounts() {
    await this.ensureInitialized();
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, username, fullName, role, department, employeeCode, allowedDepartments, isActive,
              DATE_FORMAT(COALESCE(lastLogin, updatedAt), '%d/%m/%Y %H:%i') AS lastLogin
       FROM att_user_accounts
       ORDER BY id ASC`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      username: String(r.username),
      fullName: String(r.fullName),
      role: String(r.role),
      department: r.department || '',
      employeeCode: r.employeeCode || '',
      allowedDepartments: r.allowedDepartments || '',
      active: Boolean(Number(r.isActive) === 1),
      lastLogin: r.lastLogin || 'Chưa đăng nhập',
    }));
  }

  async upsertUserAccount(dto: {
    id?: number;
    username: string;
    fullName: string;
    role: string;
    department?: string;
    employeeCode?: string;
    allowedDepartments?: string;
    password?: string;
    active?: boolean;
  }) {
    await this.ensureInitialized();
    const pwdHash = dto.password
      ? createHash('sha256').update(dto.password).digest('hex')
      : null;

    if (dto.id) {
      if (pwdHash) {
        await this.pool.execute(
          `UPDATE att_user_accounts
           SET username = ?, fullName = ?, role = ?, department = ?, employeeCode = ?, allowedDepartments = ?, isActive = ?, passwordHash = ?
           WHERE id = ?`,
          [
            dto.username.trim(),
            dto.fullName.trim(),
            dto.role,
            dto.department?.trim() || null,
            dto.employeeCode?.trim() || null,
            dto.allowedDepartments?.trim() || null,
            dto.active === false ? 0 : 1,
            pwdHash,
            dto.id,
          ],
        );
      } else {
        await this.pool.execute(
          `UPDATE att_user_accounts
           SET username = ?, fullName = ?, role = ?, department = ?, employeeCode = ?, allowedDepartments = ?, isActive = ?
           WHERE id = ?`,
          [
            dto.username.trim(),
            dto.fullName.trim(),
            dto.role,
            dto.department?.trim() || null,
            dto.employeeCode?.trim() || null,
            dto.allowedDepartments?.trim() || null,
            dto.active === false ? 0 : 1,
            dto.id,
          ],
        );
      }
      return { id: dto.id, username: dto.username.trim() };
    }

    const [res] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO att_user_accounts (username, fullName, role, department, employeeCode, allowedDepartments, passwordHash, isActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         fullName = VALUES(fullName),
         role = VALUES(role),
         department = VALUES(department),
         employeeCode = VALUES(employeeCode),
         allowedDepartments = VALUES(allowedDepartments),
         isActive = VALUES(isActive),
         passwordHash = COALESCE(VALUES(passwordHash), passwordHash)`,
      [
        dto.username.trim(),
        dto.fullName.trim(),
        dto.role,
        dto.department?.trim() || null,
        dto.employeeCode?.trim() || null,
        dto.allowedDepartments?.trim() || null,
        pwdHash,
        dto.active === false ? 0 : 1,
      ],
    );
    return { id: res.insertId, username: dto.username.trim() };
  }

  async toggleUserAccountStatus(id: number, active: boolean) {
    await this.ensureInitialized();
    await this.pool.execute(
      `UPDATE att_user_accounts SET isActive = ? WHERE id = ?`,
      [active ? 1 : 0, id],
    );
    return { id, active };
  }

  async syncAccountsFromEmployees() {
    await this.ensureInitialized();
    const [emps] = await this.pool.query<RowDataPacket[]>(
      `SELECT TRIM(nv.employee_code) AS employeeCode, nv.full_name AS fullName, pb.name AS department
       FROM employees nv
       LEFT JOIN departments pb ON pb.department_code = nv.department_code
       WHERE COALESCE(nv.is_inactive, 0) = 0
         AND (nv.is_enabled IS NULL OR nv.is_enabled = 'True')
         AND nv.employee_code IS NOT NULL AND TRIM(nv.employee_code) <> ''`,
    );
    const [existing] = await this.pool.query<RowDataPacket[]>(
      `SELECT username, employeeCode FROM att_user_accounts`,
    );
    const existingKeys = new Set<string>();
    for (const r of existing) {
      if (r.username) existingKeys.add(String(r.username).trim().toLowerCase());
      if (r.employeeCode) existingKeys.add(String(r.employeeCode).trim().toLowerCase());
    }

    let createdCount = 0;
    for (const emp of emps) {
      const code = String(emp.employeeCode || '').trim();
      if (!code || existingKeys.has(code.toLowerCase())) continue;
      existingKeys.add(code.toLowerCase());
      await this.pool.execute(
        `INSERT INTO att_user_accounts (username, fullName, role, department, employeeCode, isActive)
         VALUES (?, ?, 'employee', ?, ?, 1)`,
        [code, String(emp.fullName || code).trim(), emp.department || null, code],
      );
      createdCount++;
    }
    return { createdCount, totalActiveEmployees: emps.length };
  }

  async deleteUserAccount(id: number) {
    await this.ensureInitialized();
    await this.pool.execute('DELETE FROM att_user_accounts WHERE id = ?', [id]);
    return { id };
  }
}

