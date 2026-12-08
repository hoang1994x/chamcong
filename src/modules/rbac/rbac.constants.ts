/**
 * Danh mục chuẩn các mã vai trò (Role Codes) và quyền hạn (Permission Codes)
 */

export const SYSTEM_ROLES = {
  ADMIN: 'ADMIN',
  BGD: 'BGD',
  LEADER: 'LEADER',
  SPECIALIST_ACCOUNTING: 'SPECIALIST_ACCOUNTING',
  SPECIALIST_HR: 'SPECIALIST_HR',
  SPECIALIST_ADMIN: 'SPECIALIST_ADMIN',
  STAFF: 'STAFF',
} as const;

export type SystemRoleCode = keyof typeof SYSTEM_ROLES;

export interface PermissionDefinition {
  code: string;
  name: string;
  module:
    | 'REQUEST'
    | 'REPORT'
    | 'USER'
    | 'DEPARTMENT'
    | 'REQUEST_TYPE'
    | 'RBAC'
    | 'FILE'
    | 'SYNC';
  description: string;
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  // --- Phân hệ Đề xuất (REQUEST) ---
  {
    code: 'request:create',
    name: 'Tạo đề xuất mới',
    module: 'REQUEST',
    description: 'Được phép tạo các loại phiếu đề xuất trong hệ thống',
  },
  {
    code: 'request:view_all',
    name: 'Xem toàn bộ đề xuất',
    module: 'REQUEST',
    description: 'Xem tất cả đề xuất của mọi phòng ban trong toàn công ty',
  },
  {
    code: 'request:view_dept',
    name: 'Xem đề xuất phòng ban',
    module: 'REQUEST',
    description:
      'Xem đề xuất của phòng ban mình và các đề xuất gửi tới phòng ban mình tiếp nhận',
  },
  {
    code: 'request:view_own',
    name: 'Xem đề xuất cá nhân',
    module: 'REQUEST',
    description: 'Xem các đề xuất do mình tạo, mình duyệt hoặc mình theo dõi',
  },
  {
    code: 'request:approve',
    name: 'Phê duyệt đề xuất',
    module: 'REQUEST',
    description: 'Phê duyệt đề xuất khi đến lượt duyệt của mình',
  },
  {
    code: 'request:reject',
    name: 'Từ chối đề xuất',
    module: 'REQUEST',
    description: 'Từ chối đề xuất khi đến lượt duyệt của mình',
  },
  {
    code: 'request:forward',
    name: 'Chuyển tiếp phê duyệt',
    module: 'REQUEST',
    description: 'Chuyển giao quyền duyệt cho người khác',
  },
  {
    code: 'request:cancel',
    name: 'Hủy đề xuất',
    module: 'REQUEST',
    description: 'Hủy đề xuất do chính mình tạo ra (khi chưa được duyệt)',
  },
  {
    code: 'request:block',
    name: 'Khóa đề xuất',
    module: 'REQUEST',
    description: 'Khóa/tạm dừng xử lý đề xuất (dành cho quản lý/BGD)',
  },
  {
    code: 'request:delete',
    name: 'Xóa đề xuất',
    module: 'REQUEST',
    description:
      'Xóa đề xuất khỏi hệ thống (chỉ dành cho BGD và Quản trị viên)',
  },
  {
    code: 'request:receive',
    name: 'Tiếp nhận xử lý đề xuất',
    module: 'REQUEST',
    description: 'Xác nhận tiếp nhận xử lý khi đề xuất đã được phê duyệt',
  },
  {
    code: 'request:complete',
    name: 'Hoàn thành đề xuất',
    module: 'REQUEST',
    description:
      'Xác nhận hoàn tất thực hiện đề xuất (bàn giao thiết bị, thanh toán, cấp phát)',
  },

  // --- Phân hệ Báo cáo (REPORT) ---
  {
    code: 'report:export',
    name: 'Xuất báo cáo đề xuất',
    module: 'REPORT',
    description: 'Xuất dữ liệu đề xuất ra định dạng Excel hoặc JSON',
  },
  {
    code: 'report:view',
    name: 'Xem báo cáo thống kê',
    module: 'REPORT',
    description: 'Xem tổng hợp số liệu thống kê đề xuất',
  },

  // --- Phân hệ Người dùng (USER) ---
  {
    code: 'user:view',
    name: 'Xem danh sách nhân sự',
    module: 'USER',
    description: 'Xem thông tin cơ bản của nhân viên trong công ty',
  },
  {
    code: 'user:create',
    name: 'Thêm mới nhân sự',
    module: 'USER',
    description: 'Tạo tài khoản nhân sự mới trong hệ thống',
  },
  {
    code: 'user:update',
    name: 'Chỉnh sửa thông tin nhân sự',
    module: 'USER',
    description: 'Cập nhật phòng ban, chức vụ, thông tin nhân sự',
  },
  {
    code: 'user:delete',
    name: 'Xóa tài khoản nhân sự',
    module: 'USER',
    description: 'Xóa tài khoản nhân sự khỏi hệ thống',
  },

  // --- Phân hệ Phòng ban (DEPARTMENT) ---
  {
    code: 'department:view',
    name: 'Xem danh sách phòng ban',
    module: 'DEPARTMENT',
    description: 'Xem cơ cấu các phòng ban',
  },
  {
    code: 'department:manage',
    name: 'Quản trị phòng ban',
    module: 'DEPARTMENT',
    description: 'Thêm, sửa, xóa phòng ban và sơ đồ tổ chức',
  },

  // --- Phân hệ Loại đề xuất (REQUEST_TYPE) ---
  {
    code: 'request_type:view',
    name: 'Xem danh mục loại đề xuất',
    module: 'REQUEST_TYPE',
    description: 'Xem danh sách các loại đề xuất hiện có',
  },
  {
    code: 'request_type:manage',
    name: 'Quản trị loại đề xuất',
    module: 'REQUEST_TYPE',
    description: 'Thêm loại đề xuất mới, chỉnh sửa dynamic form schema',
  },

  // --- Phân hệ Phân quyền RBAC (RBAC) ---
  {
    code: 'rbac:view',
    name: 'Xem cấu hình phân quyền',
    module: 'RBAC',
    description: 'Xem danh sách vai trò và phân quyền của từng nhân sự',
  },
  {
    code: 'rbac:manage',
    name: 'Quản trị phân quyền',
    module: 'RBAC',
    description:
      'Tạo vai trò, gán quyền cho vai trò và phân quyền trực tiếp cho từng nhân sự',
  },

  // --- Phân hệ Tệp tin (FILE) ---
  {
    code: 'file:view',
    name: 'Xem tệp tin đính kèm',
    module: 'FILE',
    description: 'Xem tài liệu, hóa đơn, biên bản đính kèm của đề xuất',
  },
  {
    code: 'file:download',
    name: 'Tải tệp tin đính kèm',
    module: 'FILE',
    description: 'Tải tệp tin đính kèm về máy',
  },
  {
    code: 'file:export_doc',
    name: 'Xuất biểu mẫu Docx',
    module: 'FILE',
    description: 'Xuất biểu mẫu đề xuất định dạng Word/Docx',
  },

  // --- Phân hệ Đồng bộ (SYNC) ---
  {
    code: 'sync:manage',
    name: 'Quản trị đồng bộ HRM',
    module: 'SYNC',
    description: 'Chủ động kéo dữ liệu hoặc cấu hình webhook từ HRM',
  },
];

export const INITIAL_ROLES = [
  {
    code: SYSTEM_ROLES.ADMIN,
    name: 'Quản trị viên hệ thống (Admin)',
    description:
      'Toàn quyền quản trị hệ thống, người dùng, phân quyền và dữ liệu đề xuất',
    is_system: true,
    permissions: PERMISSION_DEFINITIONS.map((p) => p.code),
  },
  {
    code: SYSTEM_ROLES.BGD,
    name: 'Ban Giám Đốc (CEO / BGD)',
    description:
      'Toàn quyền giám sát, xem mọi đề xuất, phê duyệt cấp cao, hủy/xóa và xuất báo cáo',
    is_system: true,
    permissions: [
      'request:create',
      'request:view_all',
      'request:approve',
      'request:reject',
      'request:forward',
      'request:cancel',
      'request:block',
      'request:delete',
      'report:export',
      'report:view',
      'user:view',
      'department:view',
      'request_type:view',
      'file:view',
      'file:download',
      'file:export_doc',
    ],
  },
  {
    code: SYSTEM_ROLES.LEADER,
    name: 'Trưởng phòng / Quản lý',
    description:
      'Xem đề xuất toàn phòng ban, phê duyệt cấp quản lý trực tiếp, xuất báo cáo phòng ban',
    is_system: true,
    permissions: [
      'request:create',
      'request:view_dept',
      'request:view_own',
      'request:approve',
      'request:reject',
      'request:forward',
      'request:cancel',
      'report:export',
      'report:view',
      'user:view',
      'department:view',
      'request_type:view',
      'file:view',
      'file:download',
      'file:export_doc',
    ],
  },
  {
    code: SYSTEM_ROLES.SPECIALIST_ACCOUNTING,
    name: 'Chuyên viên Kế toán',
    description:
      'Phụ trách tiếp nhận, hoàn thành và xuất báo cáo các đề xuất tài chính kế toán',
    is_system: true,
    permissions: [
      'request:create',
      'request:view_dept',
      'request:view_own',
      'request:receive',
      'request:complete',
      'report:export',
      'report:view',
      'file:view',
      'file:download',
      'file:export_doc',
    ],
  },
  {
    code: SYSTEM_ROLES.SPECIALIST_HR,
    name: 'Chuyên viên Tổ chức - Nhân sự',
    description:
      'Phụ trách tiếp nhận, hoàn thành và xuất báo cáo các đề xuất nhân sự, tuyển dụng, đào tạo',
    is_system: true,
    permissions: [
      'request:create',
      'request:view_dept',
      'request:view_own',
      'request:receive',
      'request:complete',
      'report:export',
      'report:view',
      'user:view',
      'file:view',
      'file:download',
      'file:export_doc',
    ],
  },
  {
    code: SYSTEM_ROLES.SPECIALIST_ADMIN,
    name: 'Chuyên viên Hành chính',
    description:
      'Phụ trách tiếp nhận, hoàn thành các đề xuất văn phòng phẩm, trang thiết bị, xe',
    is_system: true,
    permissions: [
      'request:create',
      'request:view_dept',
      'request:view_own',
      'request:receive',
      'request:complete',
      'report:export',
      'report:view',
      'file:view',
      'file:download',
      'file:export_doc',
    ],
  },
  {
    code: SYSTEM_ROLES.STAFF,
    name: 'Nhân viên',
    description:
      'Tạo đề xuất cá nhân, theo dõi tiến độ và xem các đề xuất liên quan đến mình',
    is_system: true,
    permissions: [
      'request:create',
      'request:view_own',
      'request:cancel',
      'user:view',
      'department:view',
      'request_type:view',
      'file:view',
      'file:download',
      'file:export_doc',
    ],
  },
];
