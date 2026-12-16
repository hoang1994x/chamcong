/**
 * Danh mục chuẩn hóa tên phòng ban và định danh vai trò phê duyệt / theo dõi
 */

export const DEPARTMENT_NAMES = Object.freeze({
  BGD: 'BGĐ',
  TO_CHUC: 'Tổ chức',
  HANH_CHINH: 'HC',
  KE_TOAN: 'Kế Toán SX & DA',
  KE_TOAN_KD: 'KTKD & TC',
  KY_THUAT: 'Kỹ Thuật',
  CONG_DOAN: 'Công Đoàn',
});

export interface FunctionalDepartmentConfig {
  key: string;
  envKey: string;
  defaultName: string;
  aliases: string[];
  description: string;
}

/**
 * Cấu hình phòng ban chức năng nhận diện đồng bộ từ HRM
 * Hỗ trợ: Biến môi trường .env -> Tên mặc định -> Danh sách từ khóa/bí danh nhận diện (Fuzzy Aliases)
 */
export const FUNCTIONAL_DEPARTMENTS: Record<
  string,
  FunctionalDepartmentConfig
> = Object.freeze({
  BGD: {
    key: 'BGD',
    envKey: 'DEPT_BGD',
    defaultName: 'BGĐ',
    aliases: [
      'BGĐ',
      'BGD',
      'Ban Giám Đốc',
      'Ban Lãnh Đạo',
      'Ban Tổng Giám Đốc',
      'Hội đồng quản trị',
      'Tổng Giám Đốc',
    ],
    description: 'Ban Giám Đốc / Tổng Giám Đốc điều hành',
  },
  TO_CHUC: {
    key: 'TO_CHUC',
    envKey: 'DEPT_TO_CHUC',
    defaultName: 'Tổ chức',
    aliases: [
      'Tổ chức',
      'Phòng Tổ chức',
      'Nhân sự',
      'Phòng Nhân sự',
      'Tổ chức ',
    ],
    description: 'Bộ phận Tổ chức - Nhân sự',
  },
  HANH_CHINH: {
    key: 'HANH_CHINH',
    envKey: 'DEPT_HANH_CHINH',
    defaultName: 'HC',
    aliases: [
      'HC',
      'Hành chính',
      'Phòng Hành chính',
      'Phòng HC',
    ],
    description: 'Bộ phận Hành chính',
  },
  KE_TOAN_KD: {
    key: 'KE_TOAN_KD',
    envKey: 'DEPT_KE_TOAN_KD',
    defaultName: 'KTKD & TC',
    aliases: [
      'KTKD & TC',
      'Kế toán kinh doanh',
      'Kế toán KD',
      'KTKD',
    ],
    description: 'Bộ phận Kế toán Kinh doanh & Tài chính',
  },
  KE_TOAN: {
    key: 'KE_TOAN',
    envKey: 'DEPT_KE_TOAN',
    defaultName: 'Kế Toán SX & DA',
    aliases: [
      'Kế Toán SX & DA',
      'Kế toán',
      'Phòng Kế toán',
      'Tài chính - Kế toán',
      'Kế toán tài chính',
      'Kế toán sản xuất',
    ],
    description: 'Bộ phận Kế toán - Tài chính',
  },
  KY_THUAT: {
    key: 'KY_THUAT',
    envKey: 'DEPT_KY_THUAT',
    defaultName: 'Kỹ Thuật',
    aliases: [
      'Kỹ Thuật',
      'Phòng Kỹ Thuật',
      'Kỹ thuật công nghệ',
      'CNTT',
      'Kỹ thuật sản xuất',
    ],
    description: 'Bộ phận Kỹ thuật - Công nghệ',
  },
  CONG_DOAN: {
    key: 'CONG_DOAN',
    envKey: 'DEPT_CONG_DOAN',
    defaultName: 'Công Đoàn',
    aliases: ['Công Đoàn', 'Ban Chấp Hành Công Đoàn', 'Công đoàn cơ sở'],
    description: 'Tổ chức Công Đoàn',
  },
});

export interface WorkflowRoleIdentifierConfig {
  employeeCodes: string[];
  fallbackUserIds: number[];
  description: string;
}

const parseEnvCodes = (
  envVal: string | undefined,
  defaultCodes: string[],
): string[] => {
  if (!envVal) return defaultCodes;
  return envVal
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

/**
 * Cấu hình nhân sự phụ trách các quy trình phê duyệt & theo dõi (Approvers & Followers)
 * Hỗ trợ nạp động từ biến môi trường .env với giá trị fallback tương thích
 */
export const getWorkflowRoleIdentifiers = (): Record<
  string,
  WorkflowRoleIdentifierConfig
> => ({
  // Nhân sự duyệt chỉnh sửa tài liệu (Hoàng Sỹ Dương)
  DOCUMENT_SPECIALIST: {
    employeeCodes: parseEnvCodes(
      process.env.WORKFLOW_DOCUMENT_SPECIALIST_CODES,
      ['0088', '088'],
    ),
    fallbackUserIds: [88],
    description: 'Nhân sự phụ trách phê duyệt chỉnh sửa tài liệu',
  },

  // Nhân sự phụ trách văn thư / hành chính (Lê Thị Thu Hương)
  ADMIN_SPECIALIST: {
    employeeCodes: parseEnvCodes(process.env.WORKFLOW_ADMIN_SPECIALIST_CODES, [
      '0754',
    ]),
    fallbackUserIds: [754],
    description: 'Nhân sự phụ trách văn thư, chuyển phát, văn phòng phẩm',
  },

  // Người duyệt thanh toán/tạm ứng kinh doanh cấp 1 (Hà Đăng Thành)
  BUSINESS_APPROVER_1: {
    employeeCodes: parseEnvCodes(
      process.env.WORKFLOW_BUSINESS_APPROVER_1_CODES,
      ['0205'],
    ),
    fallbackUserIds: [205],
    description: 'Phê duyệt kinh doanh / dự án - Cấp 1',
  },

  // Người duyệt thanh toán/tạm ứng kinh doanh cấp 2 (Nguyễn Thị Phương Anh)
  BUSINESS_APPROVER_2: {
    employeeCodes: parseEnvCodes(
      process.env.WORKFLOW_BUSINESS_APPROVER_2_CODES,
      ['0962'],
    ),
    fallbackUserIds: [962],
    description: 'Phê duyệt kinh doanh / dự án - Cấp 2',
  },

  // Nhân sự phụ trách đào tạo (Nguyễn Thị Thanh Tuyền / Giang Phạm)
  TRAINING_SPECIALIST: {
    employeeCodes: parseEnvCodes(
      process.env.WORKFLOW_TRAINING_SPECIALIST_CODES,
      ['0952'],
    ),
    fallbackUserIds: [952],
    description: 'Nhân sự phụ trách đào tạo',
  },

  // Nhân sự phụ trách phòng họp (Vũ Thị Thu Trang)
  MEETING_ROOM_SPECIALIST: {
    employeeCodes: parseEnvCodes(
      process.env.WORKFLOW_MEETING_ROOM_SPECIALIST_CODES,
      ['1005'],
    ),
    fallbackUserIds: [1005],
    description: 'Nhân sự chuẩn bị phòng họp',
  },

  // Người phụ trách giám sát hành chính (Nguyễn Thị Thanh Tuyền)
  ADMIN_SUPERVISOR: {
    employeeCodes: parseEnvCodes(process.env.WORKFLOW_ADMIN_SUPERVISOR_CODES, [
      '0443',
    ]),
    fallbackUserIds: [443],
    description: 'Giám sát quy trình hành chính khác',
  },

  // Nhân sự theo dõi thanh toán công đoàn
  UNION_FOLLOWERS: {
    employeeCodes: parseEnvCodes(process.env.WORKFLOW_UNION_FOLLOWERS_CODES, [
      '0928',
      '0236',
    ]),
    fallbackUserIds: [],
    description: 'Người theo dõi đề nghị tiền công đoàn',
  },

  // Nhân sự theo dõi điều phối xe
  VEHICLE_FOLLOWERS: {
    employeeCodes: parseEnvCodes(process.env.WORKFLOW_VEHICLE_FOLLOWERS_CODES, [
      '0754',
      '0142',
    ]),
    fallbackUserIds: [],
    description: 'Người theo dõi đặt xe',
  },

  // Nhân sự phê duyệt điều phối xe
  VEHICLE_APPROVERS: {
    employeeCodes: parseEnvCodes(process.env.WORKFLOW_VEHICLE_APPROVERS_CODES, [
      '0443',
    ]),
    fallbackUserIds: [443],
    description: 'Người phê duyệt đặt xe',
  },

  // Nhân sự theo dõi nghỉ phép chế độ đặc biệt (thai sản, hiếu hỷ, dưỡng sức)
  SPECIAL_LEAVE_FOLLOWERS: {
    employeeCodes: parseEnvCodes(
      process.env.WORKFLOW_SPECIAL_LEAVE_FOLLOWERS_CODES,
      ['0443', '0958'],
    ),
    fallbackUserIds: [],
    description: 'Người theo dõi nghỉ phép chế độ đặc biệt',
  },
});

export const WORKFLOW_ROLE_IDENTIFIERS: Record<
  string,
  WorkflowRoleIdentifierConfig
> = new Proxy(
  {},
  {
    get(_target, prop: string) {
      return getWorkflowRoleIdentifiers()[prop];
    },
    ownKeys() {
      return Object.keys(getWorkflowRoleIdentifiers());
    },
    getOwnPropertyDescriptor(_target, prop: string) {
      const config = getWorkflowRoleIdentifiers()[prop];
      if (config) {
        return { configurable: true, enumerable: true, value: config };
      }
      return undefined;
    },
  },
);
