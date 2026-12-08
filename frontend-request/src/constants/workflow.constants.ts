/**
 * Bảng mã và nhãn các loại người phê duyệt (Approver Types)
 */
export const APPROVER_TYPES = [
    {
        value: 'DIRECT_MANAGER',
        label: 'Quản lý trực tiếp (Trưởng bộ phận của người tạo đơn)',
        shortLabel: 'Quản lý trực tiếp',
        desc: 'Tự động lấy cấp quản lý trực tiếp theo phòng ban của nhân viên',
    },
    {
        value: 'DEPARTMENT_LEADER',
        label: 'Trưởng phòng của người tạo đơn',
        shortLabel: 'Trưởng phòng đơn vị',
        desc: 'Trưởng phòng của bộ phận nhân viên đang công tác',
    },
    {
        value: 'FUNCTIONAL_LEADER',
        label: 'Trưởng phòng ban chuyên trách',
        shortLabel: 'Trưởng phòng chuyên trách',
        desc: 'Trưởng phòng của một phòng ban cụ thể (Kế toán, Tổ chức, Kỹ thuật...)',
    },
    {
        value: 'CEO',
        label: 'Ban Giám Đốc / Tổng Giám Đốc (CEO)',
        shortLabel: 'Ban Giám Đốc (CEO)',
        desc: 'Cấp lãnh đạo cao nhất phê duyệt đơn',
    },
    {
        value: 'ROLE',
        label: 'Theo Vai trò trong hệ thống (RBAC)',
        shortLabel: 'Theo Vai trò (RBAC)',
        desc: 'Bất kỳ nhân sự nào sở hữu vai trò được chỉ định',
    },
    {
        value: 'SPECIFIC_USER',
        label: 'Chỉ định đích danh một nhân viên',
        shortLabel: 'Nhân sự chỉ định',
        desc: 'Chọn cụ thể một cá nhân cố định làm người duyệt',
    },
];

/**
 * Danh sách phòng ban chức năng chuẩn hóa
 */
export const STANDARD_DEPARTMENTS = [
    'Kế toán',
    'Tổ chức',
    'Kỹ Thuật',
    'Kinh doanh',
    'BGĐ',
    'ĐBCL',
    'Công đoàn',
    'CLPC',
    'KHTH',
    'Marketing',
];

/**
 * Lấy nhãn hiển thị ngắn gọn của loại người duyệt
 */
export const getApproverTypeShortLabel = (type) => {
    const found = APPROVER_TYPES.find((t) => t.value === type);
    return found ? found.shortLabel : type || 'Chưa xác định';
};

/**
 * Định dạng chuỗi tóm tắt trình tự các bước duyệt
 */
export const formatWorkflowSummary = (steps = []) => {
    if (!Array.isArray(steps) || steps.length === 0) {
        return 'Chưa cấu hình';
    }
    return steps
        .map((s) => s.title || getApproverTypeShortLabel(s.approver_type))
        .join(' ➔ ');
};
