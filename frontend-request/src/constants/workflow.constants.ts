/**
 * Bảng mã và nhãn các loại người phê duyệt (Approver Types)
 */
export const APPROVER_TYPES = [
    {
        value: 'REPORTING_LINE',
        label: '★ Tuyến báo cáo trực tiếp (Theo Sơ đồ Vị trí)',
        shortLabel: 'Tuyến báo cáo',
        desc: 'Đi theo tuyến báo cáo reports_to bậc 1/2/3 (VD: CNTT nhảy thẳng Trưởng phòng KT, bỏ qua Phó phòng)',
    },
    {
        value: 'REPORTING_CHAIN_UNTIL_RANK',
        label: '★ Leo tuyến báo cáo đến Cấp bậc (VD: đến Trưởng phòng)',
        shortLabel: 'Leo tuyến đến cấp bậc',
        desc: 'Tự động sinh đủ các cấp từ người tạo lên đến cấp bậc mục tiêu (1 bước duy nhất cho mọi phòng)',
    },
    {
        value: 'ANCESTOR_UNIT_HEAD',
        label: '★ Lãnh đạo Đơn vị cấp trên (Phòng / Khối / Nhà máy / Chi nhánh)',
        shortLabel: 'Lãnh đạo Khối / Nhà máy',
        desc: 'Đi ngược cây tổ chức tìm Trưởng phòng, Phó GĐ Nhà máy hoặc GĐ Khối (hỗ trợ kiêm nhiệm)',
    },
    {
        value: 'POSITION_CODE',
        label: '★ Theo Vị trí định biên (Không phụ thuộc đổi người)',
        shortLabel: 'Vị trí định biên',
        desc: 'Luôn lấy người đang ngồi chiếc ghế được chọn (thay cho hardcode cá nhân)',
    },
    {
        value: 'FUNCTIONAL_UNIT_HEAD',
        label: '★ Lãnh đạo Khối/Phòng chức năng (Theo nhãn)',
        shortLabel: 'Lãnh đạo chức năng',
        desc: 'Tìm người đứng đầu đơn vị gắn nhãn chức năng (KE_TOAN, TO_CHUC, KY_THUAT, BGD...)',
    },
    {
        value: 'FINANCIAL_APPROVER',
        label: '★ Duyệt theo Hạn mức Tài chính (Leo tuyến)',
        shortLabel: 'Hạn mức tài chính',
        desc: 'Tự động leo tuyến báo cáo tới cấp đầu tiên có hạn mức duyệt >= số tiền đề nghị',
    },
    {
        value: 'DIRECT_MANAGER',
        label: 'Quản lý trực tiếp (Trưởng bộ phận của người tạo đơn)',
        shortLabel: 'Quản lý trực tiếp',
        desc: 'Ưu tiên lấy tuyến báo cáo bậc 1 trong sơ đồ tổ chức, tự fallback theo phòng ban cũ',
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

export const ORG_UNIT_TYPES = [
    { value: 'TEAM', label: 'Tổ / Nhóm (TEAM)' },
    { value: 'SECTION', label: 'Mảng / Bộ phận (SECTION)' },
    { value: 'DEPARTMENT', label: 'Phòng / Ban (DEPARTMENT)' },
    { value: 'DIVISION', label: 'Khối (DIVISION)' },
    { value: 'FACTORY', label: 'Nhà máy (FACTORY)' },
    { value: 'BRANCH', label: 'Chi nhánh (BRANCH)' },
    { value: 'COMPANY', label: 'Công ty (COMPANY)' },
];

export const ORG_FUNCTIONAL_TAGS = [
    { value: 'BGD', label: 'BGD — Ban Giám đốc / Tổng Giám đốc' },
    { value: 'TO_CHUC', label: 'TO_CHUC — Tổ chức / Hành chính / Nhân sự' },
    { value: 'KE_TOAN', label: 'KE_TOAN — Kế toán / Tài chính' },
    { value: 'KY_THUAT', label: 'KY_THUAT — Kỹ thuật / CNTT / Cơ điện' },
    { value: 'SAN_XUAT', label: 'SAN_XUAT — Khối Sản xuất / Nhà máy' },
    { value: 'KINH_DOANH', label: 'KINH_DOANH — Khối Kinh doanh' },
    { value: 'CONG_DOAN', label: 'CONG_DOAN — Công đoàn' },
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
