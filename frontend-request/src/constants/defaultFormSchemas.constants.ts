import { REQUEST_TYPE_CODES, getRequestTypeByPath } from './requestTypes.constants';

export interface FormFieldSchema {
    name: string;
    label: string;
    type: 'text' | 'textarea' | 'number' | 'date' | 'datetime' | 'select' | 'checkbox' | 'table';
    required: boolean;
    placeholder?: string;
    options?: string[] | string;
    isSystemField?: boolean;
}

/**
 * Danh mục đầy đủ các trường nhập liệu hiện có trong 28 biểu mẫu đề nghị chuẩn (Built-in Forms).
 * Khi mở "Sửa Form" trên một loại đề nghị đã có mà DB chưa lưu form_schema riêng,
 * hệ thống tự động nạp danh sách trường chuẩn này để người quản trị xem, chỉnh sửa hoặc thêm trường mới.
 */
export const DEFAULT_REQUEST_TYPE_SCHEMAS: Record<number, FormFieldSchema[]> = {
    [REQUEST_TYPE_CODES.PAYMENT]: [
        { name: 'payment_type', label: 'Loại thanh toán', type: 'select', required: true, options: ['Có hóa đơn', 'Không hóa đơn'], isSystemField: true },
        { name: 'payment_content', label: 'Nội dung thanh toán', type: 'textarea', required: true, isSystemField: true },
        { name: 'pay_to', label: 'Thanh toán cho đối tượng', type: 'text', required: true, isSystemField: true },
        { name: 'amount', label: 'Số tiền thanh toán', type: 'number', required: true, isSystemField: true },
        { name: 'currency', label: 'Loại tiền tệ', type: 'select', required: true, options: ['VND', 'USD', 'EUR', 'CNY', 'JPY'], isSystemField: true },
        { name: 'due_date', label: 'Thời hạn thanh toán', type: 'date', required: false, isSystemField: true },
        {
            name: 'bank_name',
            label: 'Ngân hàng thụ hưởng (Danh mục 60+ ngân hàng VietQR + thêm mới)',
            type: 'select',
            required: false,
            options: [],
            isSystemField: true,
        },
        { name: 'bank_account_number', label: 'Số tài khoản ngân hàng', type: 'text', required: false, isSystemField: true },
        { name: 'beneficiary_name', label: 'Chủ tài khoản thụ hưởng', type: 'text', required: false, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.ADVANCE_MONEY]: [
        { name: 'reason', label: 'Lý do tạm ứng', type: 'select', required: true, options: ['Tạm ứng tiền mua vật tư', 'Tạm ứng lương'], isSystemField: true },
        { name: 'address', label: 'Đơn vị / Địa chỉ nhận', type: 'text', required: true, isSystemField: true },
        { name: 'amount', label: 'Số tiền tạm ứng', type: 'number', required: true, isSystemField: true },
        { name: 'currency', label: 'Loại tiền tệ', type: 'select', required: true, options: ['VND', 'USD', 'EUR'], isSystemField: true },
        { name: 'due_date', label: 'Thời hạn hoàn ứng', type: 'date', required: false, isSystemField: true },
        {
            name: 'bank_name',
            label: 'Ngân hàng nhận tạm ứng (Danh mục 60+ ngân hàng VietQR + thêm mới)',
            type: 'select',
            required: false,
            options: [],
            isSystemField: true,
        },
        { name: 'bank_account_number', label: 'Số tài khoản', type: 'text', required: false, isSystemField: true },
        { name: 'beneficiary_name', label: 'Tên chủ tài khoản', type: 'text', required: false, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.LEAVE]: [
        {
            name: 'reason',
            label: 'Lý do xin nghỉ',
            type: 'select',
            required: true,
            options: [
                'Nghỉ phép năm',
                'Nghỉ không hưởng lương',
                'Nghỉ ngừng việc',
                'Nghỉ ốm',
                'Nghỉ sinh con',
                'Nghỉ chế độ đám cưới',
                'Nghỉ chế độ đám tang',
                'Nghỉ chế độ vợ đẻ',
                'Nghỉ chế độ con nhỏ',
                'Nghỉ con ốm',
                'Nghỉ dưỡng sức',
                'Nghỉ thai sản',
                'Nghỉ khám thai',
                'Nghỉ bù',
                'Nghỉ bù làm thêm',
                'Nghỉ thứ Bảy theo chính sách làm việc linh hoạt',
            ],
            isSystemField: true,
        },
        { name: 'start_time', label: 'Thời gian bắt đầu nghỉ', type: 'date', required: true, isSystemField: true },
        { name: 'end_time', label: 'Thời gian kết thúc nghỉ', type: 'date', required: true, isSystemField: true },
        { name: 'hoursText', label: 'Tổng thời gian nghỉ (Giờ / Ngày)', type: 'text', required: true, isSystemField: true },
        { name: 'handover_user_id', label: 'Nhân sự nhận bàn giao công việc', type: 'text', required: false, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.STATIONERY]: [
        { name: 'supply_stationery', label: 'Bảng danh mục Văn phòng phẩm (Mã VPP, Tên, ĐVT, Số lượng, Đơn giá, Mục đích)', type: 'table', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.OVERTIME]: [
        { name: 'start_time', label: 'Thời gian bắt đầu làm thêm', type: 'date', required: true, isSystemField: true },
        { name: 'end_time', label: 'Thời gian kết thúc làm thêm', type: 'date', required: true, isSystemField: true },
        { name: 'hoursText', label: 'Số giờ đăng ký làm thêm', type: 'text', required: true, isSystemField: true },
        { name: 'reason', label: 'Nội dung công việc làm thêm', type: 'textarea', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.TASK_CONFIRM]: [
        { name: 'start_time', label: 'Thời gian bắt đầu công việc', type: 'date', required: true, isSystemField: true },
        { name: 'end_time', label: 'Thời gian kết thúc công việc', type: 'date', required: true, isSystemField: true },
        { name: 'hoursText', label: 'Tổng thời gian xác nhận', type: 'text', required: true, isSystemField: true },
        { name: 'reason', label: 'Lý do & Nội dung xác nhận công việc', type: 'textarea', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.RECRUITMENT]: [
        { name: 'position', label: 'Vị trí tuyển dụng', type: 'text', required: true, isSystemField: true },
        { name: 'quantity', label: 'Số lượng cần tuyển', type: 'number', required: true, isSystemField: true },
        { name: 'probation_start_date', label: 'Thời gian dự kiến nhận việc', type: 'date', required: true, isSystemField: true },
        { name: 'probation_salary_text', label: 'Mức lương thử việc đề xuất', type: 'text', required: true, isSystemField: true },
        { name: 'official_salary_text', label: 'Mức lương chính thức đề xuất', type: 'text', required: true, isSystemField: true },
        {
            name: 'recruitment_reason',
            label: 'Lý do tuyển dụng',
            type: 'select',
            required: true,
            options: ['Thay thế', 'Bổ sung', 'Thêm mới'],
            isSystemField: true,
        },
        {
            name: 'education_level',
            label: 'Trình độ học vấn',
            type: 'select',
            required: true,
            options: ['Tốt nghiệp THCS', 'Tốt nghiệp THPT', 'Trung cấp', 'Cao đẳng', 'Đại học', 'Thạc sĩ', 'Tiến sĩ'],
            isSystemField: true,
        },
        { name: 'major', label: 'Chuyên ngành đào tạo', type: 'text', required: true, isSystemField: true },
        {
            name: 'foreign_language',
            label: 'Ngoại ngữ',
            type: 'select',
            required: true,
            options: [
                'Không yêu cầu',
                'Tiếng Anh cơ bản',
                'Tiếng Anh giao tiếp',
                'Tiếng Anh thành thạo',
                'Tiếng Trung',
                'Tiếng Nhật',
                'Tiếng Hàn',
            ],
            isSystemField: true,
        },
        {
            name: 'computer_skill',
            label: 'Tin học',
            type: 'select',
            required: true,
            options: ['Không yêu cầu', 'Tin học cơ bản', 'Lập trình'],
            isSystemField: true,
        },
        { name: 'experience', label: 'Yêu cầu kinh nghiệm', type: 'text', required: true, isSystemField: true },
        {
            name: 'contract_type',
            label: 'Loại hợp đồng lao động',
            type: 'select',
            required: true,
            options: ['HĐ Lao động', 'HĐ thuê khoán', 'HĐ thời vụ'],
            isSystemField: true,
        },
        {
            name: 'gender',
            label: 'Giới tính',
            type: 'select',
            required: true,
            options: ['Nam', 'Nữ', 'Không yêu cầu'],
            isSystemField: true,
        },
        { name: 'age_range', label: 'Độ tuổi', type: 'text', required: true, isSystemField: true },
        { name: 'work_location', label: 'Địa điểm làm việc', type: 'text', required: true, isSystemField: true },
        {
            name: 'working_hours',
            label: 'Thời gian làm việc',
            type: 'select',
            required: true,
            options: ['Hành chính', 'Theo Ca', 'Thoả thuận'],
            isSystemField: true,
        },
    ],
    [REQUEST_TYPE_CODES.MEETING_ROOM]: [
        { name: 'usage_date', label: 'Ngày sử dụng phòng họp', type: 'date', required: true, isSystemField: true },
        { name: 'start_time', label: 'Giờ bắt đầu', type: 'text', required: true, isSystemField: true },
        { name: 'end_time', label: 'Giờ kết thúc', type: 'text', required: true, isSystemField: true },
        {
            name: 'location',
            label: 'Cơ sở / Khu vực',
            type: 'select',
            required: true,
            options: ['Văn Phòng Hà Nội', 'Nhà Máy Bắc Ninh'],
            isSystemField: true,
        },
        {
            name: 'room_name',
            label: 'Tên phòng họp đăng ký',
            type: 'select',
            required: true,
            options: [
                'Phòng khách VP',
                'Phòng họp VP',
                'Phòng họp tầng 1 BN',
                'Phòng họp tầng 2 BN',
                'Hội trường tầng 3 BN',
            ],
            isSystemField: true,
        },
        {
            name: 'purpose',
            label: 'Nội dung / Mục đích cuộc họp',
            type: 'select',
            required: true,
            options: ['Họp nội bộ', 'Họp đối tác', 'Tiếp khách', 'Phỏng vấn'],
            isSystemField: true,
        },
        { name: 'participant_count', label: 'Số lượng người tham dự', type: 'number', required: true, isSystemField: true },
        {
            name: 'equipment_requirements',
            label: 'Yêu cầu thiết bị phòng họp',
            type: 'select',
            required: false,
            options: ['Máy chiếu', 'Micro', 'Loa', 'Bảng viết', 'Laptop', 'Máy in', 'Điều hòa', 'Không cần'],
            isSystemField: true,
        },
    ],
    [REQUEST_TYPE_CODES.EXPRESS_DELIVERY]: [
        {
            name: 'item_type',
            label: 'Loại bưu phẩm / Hàng hóa',
            type: 'select',
            required: true,
            options: ['Giấy tờ', 'Hàng hoá không phải chất lỏng', 'Hàng Hoá là chất lỏng'],
            isSystemField: true,
        },
        {
            name: 'item_weight',
            label: 'Khối lượng / Trọng lượng',
            type: 'select',
            required: true,
            options: ['Dưới 1kg', 'Từ 1kg - dưới 3kg', 'Từ 3kg - dưới 5kg', 'Trên 5kg'],
            isSystemField: true,
        },
        {
            name: 'delivery_method',
            label: 'Hình thức vận chuyển',
            type: 'select',
            required: true,
            options: ['Gửi thông thường', 'Gửi hỏa tốc', 'Gửi đảm bảo', 'Gửi đi nước ngoài'],
            isSystemField: true,
        },
        { name: 'receiving_unit', label: 'Đơn vị nhận', type: 'text', required: true, isSystemField: true },
        { name: 'receiving_address', label: 'Địa chỉ nhận bưu phẩm', type: 'textarea', required: true, isSystemField: true },
        { name: 'recipient_name', label: 'Họ tên người nhận', type: 'text', required: true, isSystemField: true },
        { name: 'recipient_phone', label: 'Số điện thoại người nhận', type: 'text', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.EQUIPMENT_REPAIR]: [
        { name: 'asset_name', label: 'Tên thiết bị / Tài sản hư hỏng', type: 'text', required: true, isSystemField: true },
        { name: 'damage_description', label: 'Mô tả tình trạng hư hỏng', type: 'textarea', required: true, isSystemField: true },
        { name: 'damage_location', label: 'Vị trí đặt thiết bị', type: 'text', required: true, isSystemField: true },
        {
            name: 'urgency_level',
            label: 'Mức độ khẩn cấp',
            type: 'select',
            required: true,
            options: ['Khẩn cấp ( Xử lý ngay)', 'Ảnh hưởng nhẹ ( Xử lý trong 1-5 ngày)', 'Chưa cần gấp'],
            isSystemField: true,
        },
        { name: 'detected_at', label: 'Thời điểm phát hiện', type: 'date', required: true, isSystemField: true },
        { name: 'requester_phone', label: 'Số điện thoại liên hệ', type: 'text', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.OFFICE_DOCUMENT]: [
        {
            name: 'document_type',
            label: 'Loại văn bản / Hồ sơ',
            type: 'select',
            required: true,
            options: [
                'Quyết định',
                'Công văn',
                'Thông báo',
                'Tờ trình',
                'Văn bản sao y',
                'Hợp đồng',
                'Báo cáo',
                'Hồ sơ',
                'Biên bản',
                'Ủy quyền',
                'Phiếu kiểm nghiệm',
                'Phiếu mua hàng',
            ],
            isSystemField: true,
        },
        { name: 'document_name', label: 'Tên văn bản / Tài liệu', type: 'text', required: true, isSystemField: true },
        { name: 'issue_date', label: 'Ngày ban hành', type: 'date', required: true, isSystemField: true },
        { name: 'copy_count', label: 'Số bản đóng dấu / phát hành', type: 'number', required: true, isSystemField: true },
        {
            name: 'purpose',
            label: 'Mục đích sử dụng',
            type: 'select',
            required: true,
            options: ['Ban hành nội bộ', 'Đối tác yêu cầu', 'Nộp cơ quan nhà nước'],
            isSystemField: true,
        },
        {
            name: 'approved_by',
            label: 'Người ký duyệt văn bản',
            type: 'select',
            required: true,
            options: ['Văn bản ngoài Công ty', 'Tổng Giám đốc'],
            isSystemField: true,
        },
        {
            name: 'seal_type',
            label: 'Loại con dấu sử dụng',
            type: 'select',
            required: true,
            options: ['Dấu tròn Công ty', 'Dấu chức danh', 'Dấu chữ kí', 'Dấu sao y'],
            isSystemField: true,
        },
    ],
    [REQUEST_TYPE_CODES.OFFICE_EQUIPMENT]: [
        { name: 'office_equipment_request', label: 'Bảng danh mục Trang thiết bị văn phòng (Tên thiết bị, ĐVT, Số lượng, Đơn giá, Lý do trang bị)', type: 'table', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.DOCUMENT_EDIT]: [
        {
            name: 'type',
            label: 'Loại yêu cầu tài liệu',
            type: 'select',
            required: true,
            options: ['Chỉnh sửa nội dung', 'Biên soạn mới', 'Gia hạn', 'Thu hồi', 'Khác'],
            isSystemField: true,
        },
        { name: 'document_name', label: 'Tên quy trình / Tài liệu', type: 'text', required: true, isSystemField: true },
        { name: 'reason', label: 'Lý do biên soạn / chỉnh sửa tài liệu', type: 'textarea', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.ADVANCE_CLEARANCE]: [
        { name: 'advance_amount', label: 'Số tiền đã tạm ứng', type: 'number', required: true, isSystemField: true },
        { name: 'spent_amount', label: 'Số tiền thực tế đã chi', type: 'number', required: true, isSystemField: true },
        { name: 'clearance_items', label: 'Bảng kê chi tiết chứng từ quyết toán tạm ứng', type: 'table', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.INVOICE]: [
        { name: 'customer_name', label: 'Tên đơn vị / Khách hàng mua hàng', type: 'text', required: true, isSystemField: true },
        { name: 'customer_tax_code', label: 'Mã số thuế', type: 'text', required: true, isSystemField: true },
        { name: 'customer_address', label: 'Địa chỉ xuất hóa đơn', type: 'text', required: true, isSystemField: true },
        { name: 'invoice_items', label: 'Danh mục mặt hàng xuất hóa đơn (Mã hàng, Tên hàng, ĐVT, Số lượng, Đơn giá, Thuế suất)', type: 'table', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.UNION_PAYMENT]: [
        { name: 'payment_type', label: 'Loại chi công đoàn', type: 'select', required: true, options: ['Có hóa đơn', 'Không hóa đơn'], isSystemField: true },
        { name: 'payment_content', label: 'Nội dung đề nghị chi công đoàn', type: 'textarea', required: true, isSystemField: true },
        { name: 'pay_to', label: 'Đoàn viên / Đơn vị thụ hưởng', type: 'text', required: true, isSystemField: true },
        { name: 'amount', label: 'Số tiền đề nghị chi', type: 'number', required: true, isSystemField: true },
        { name: 'bank_name', label: 'Ngân hàng nhận (Danh mục 60+ ngân hàng VietQR + thêm mới)', type: 'select', required: false, options: [], isSystemField: true },
        { name: 'bank_account_number', label: 'Số tài khoản', type: 'text', required: false, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.NOTARIZATION]: [
        {
            name: 'document_type',
            label: 'Loại tài liệu công chứng / sao y',
            type: 'select',
            required: true,
            options: ['Sao y nội bộ', 'Công chứng cơ quan có thẩm quyền'],
            isSystemField: true,
        },
        { name: 'document_name', label: 'Tên văn bản cần công chứng', type: 'text', required: true, isSystemField: true },
        { name: 'copies', label: 'Số lượng bản sao y', type: 'number', required: true, isSystemField: true },
        { name: 'required_time', label: 'Thời hạn cần lấy', type: 'date', required: true, isSystemField: true },
        { name: 'purpose', label: 'Mục đích sử dụng bản công chứng', type: 'textarea', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.TRAINING]: [
        { name: 'course_name', label: 'Tên khóa học / Chương trình đào tạo', type: 'text', required: true, isSystemField: true },
        { name: 'training_provider', label: 'Đơn vị tổ chức đào tạo', type: 'text', required: true, isSystemField: true },
        { name: 'start_time', label: 'Ngày bắt đầu đào tạo', type: 'date', required: true, isSystemField: true },
        { name: 'end_time', label: 'Ngày kết thúc đào tạo', type: 'date', required: true, isSystemField: true },
        { name: 'session_count', label: 'Thời lượng / Số buổi học', type: 'number', required: true, isSystemField: true },
        { name: 'budgetText', label: 'Kinh phí đào tạo dự kiến', type: 'text', required: true, isSystemField: true },
        { name: 'training_mode', label: 'Hình thức đào tạo', type: 'select', required: true, options: ['Trực tiếp (Offline)', 'Trực tuyến (Online)', 'Kết hợp (Hybrid)'], isSystemField: true },
        { name: 'training_location_type', label: 'Địa điểm tổ chức đào tạo', type: 'select', required: true, options: ['Bên trong', 'Bên ngoài', 'Tại bộ phận'], isSystemField: true },
        { name: 'trainer_type', label: 'Loại giảng viên', type: 'select', required: true, options: ['Giảng viên nội bộ', 'Giảng viên bên ngoài'], isSystemField: true },
        { name: 'necessity', label: 'Sự cần thiết của khóa đào tạo', type: 'textarea', required: true, isSystemField: true },
        { name: 'training_goal', label: 'Mục tiêu & Kết quả đạt được sau đào tạo', type: 'textarea', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.VEHICLE]: [
        { name: 'reason', label: 'Mục đích công tác / Sử dụng xe', type: 'textarea', required: true, isSystemField: true },
        { name: 'route', label: 'Lộ trình di chuyển', type: 'text', required: true, isSystemField: true },
        { name: 'pickup_location', label: 'Điểm đón', type: 'text', required: true, isSystemField: true },
        { name: 'dropoff_location', label: 'Điểm đến', type: 'text', required: true, isSystemField: true },
        { name: 'departure_time', label: 'Thời gian khởi hành', type: 'date', required: true, isSystemField: true },
        { name: 'return_time', label: 'Thời gian dự kiến về', type: 'date', required: false, isSystemField: true },
        { name: 'passenger_count', label: 'Số người đi', type: 'number', required: false, isSystemField: true },
        { name: 'driver_option', label: 'Phương án lái xe', type: 'select', required: false, options: ['Tự lái', 'Thuê người lái', 'Thuê xe + Tài xế'], isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.ADMINISTRATIVE]: [
        { name: 'subject', label: 'Hạng mục hành chính yêu cầu hỗ trợ', type: 'text', required: true, isSystemField: true },
        { name: 'details', label: 'Nội dung chi tiết yêu cầu', type: 'textarea', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.LUNCH_STOP]: [
        { name: 'from_date', label: 'Tạm dừng ăn trưa từ ngày', type: 'date', required: true, isSystemField: true },
        { name: 'to_date', label: 'Đến hết ngày', type: 'date', required: true, isSystemField: true },
        { name: 'reason', label: 'Lý do báo dừng ăn trưa', type: 'textarea', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.BUSINESS_PAYMENT]: [
        { name: 'payment_type', label: 'Loại thanh toán kinh doanh / dự án', type: 'select', required: true, options: ['Có hóa đơn', 'Không hóa đơn'], isSystemField: true },
        { name: 'payment_content', label: 'Nội dung thanh toán', type: 'textarea', required: true, isSystemField: true },
        { name: 'pay_to', label: 'Đơn vị / Đối tác thụ hưởng', type: 'text', required: true, isSystemField: true },
        { name: 'amount', label: 'Số tiền thanh toán', type: 'number', required: true, isSystemField: true },
        { name: 'due_date', label: 'Hạn thanh toán', type: 'date', required: false, isSystemField: true },
        { name: 'bank_name', label: 'Ngân hàng thụ hưởng (Danh mục 60+ ngân hàng VietQR + thêm mới)', type: 'select', required: false, options: [], isSystemField: true },
        { name: 'bank_account_number', label: 'Số tài khoản', type: 'text', required: false, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY]: [
        { name: 'reason', label: 'Lý do tạm ứng kinh doanh / dự án', type: 'select', required: true, options: ['Tạm ứng tiền mua vật tư', 'Tạm ứng lương'], isSystemField: true },
        { name: 'address', label: 'Đơn vị / Địa điểm triển khai', type: 'text', required: true, isSystemField: true },
        { name: 'amount', label: 'Số tiền tạm ứng', type: 'number', required: true, isSystemField: true },
        { name: 'due_date', label: 'Thời hạn quyết toán', type: 'date', required: false, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE]: [
        { name: 'advance_amount', label: 'Số tiền đã tạm ứng dự án', type: 'number', required: true, isSystemField: true },
        { name: 'spent_amount', label: 'Số tiền thực chi', type: 'number', required: true, isSystemField: true },
        { name: 'clearance_items', label: 'Bảng kê chi tiết quyết toán kinh doanh / dự án', type: 'table', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.PROMOTION]: [
        { name: 'promoted_employee_name', label: 'Họ tên nhân sự được đề nghị bổ nhiệm', type: 'text', required: true, isSystemField: true },
        { name: 'current_position', label: 'Chức danh hiện tại', type: 'text', required: true, isSystemField: true },
        { name: 'promoted_position', label: 'Chức danh đề nghị bổ nhiệm', type: 'text', required: true, isSystemField: true },
        { name: 'promotion_duration', label: 'Thời hạn bổ nhiệm', type: 'text', required: false, isSystemField: true },
        { name: 'promotion_reason', label: 'Đánh giá năng lực & Lý do bổ nhiệm', type: 'textarea', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.TRANSFER]: [
        { name: 'employee_name', label: 'Họ tên nhân sự thuyên chuyển', type: 'text', required: true, isSystemField: true },
        { name: 'current_position', label: 'Vị trí hiện tại', type: 'text', required: true, isSystemField: true },
        { name: 'from_department', label: 'Bộ phận hiện tại', type: 'text', required: true, isSystemField: true },
        { name: 'transfer_position', label: 'Vị trí / Bộ phận chuyển đến', type: 'text', required: true, isSystemField: true },
        { name: 'transfer_time', label: 'Thời gian bắt đầu điều chuyển', type: 'date', required: true, isSystemField: true },
        { name: 'transfer_reason', label: 'Lý do điều chuyển công tác', type: 'textarea', required: true, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.RESIGNATION]: [
        { name: 'employee_name', label: 'Họ và tên nhân sự xin thôi việc', type: 'text', required: true, isSystemField: true },
        { name: 'employee_code', label: 'Mã nhân viên', type: 'text', required: false, isSystemField: true },
        { name: 'department', label: 'Phòng ban công tác', type: 'text', required: true, isSystemField: true },
        { name: 'position', label: 'Chức vụ', type: 'text', required: true, isSystemField: true },
        { name: 'joined_date', label: 'Ngày vào công ty', type: 'date', required: false, isSystemField: true },
        { name: 'resignation_date', label: 'Ngày dự kiến nghỉ việc chính thức', type: 'date', required: true, isSystemField: true },
        { name: 'resignation_reason', label: 'Lý do xin thôi việc', type: 'textarea', required: true, isSystemField: true },
        { name: 'shares_count', label: 'Số cổ phần đang nắm giữ (nếu có)', type: 'text', required: false, isSystemField: true },
        { name: 'other_request', label: 'Đề xuất / Kiến nghị khác khi bàn giao', type: 'textarea', required: false, isSystemField: true },
    ],
    [REQUEST_TYPE_CODES.INNOVATION]: [
        { name: 'innovation_name', label: 'Tên sáng kiến / Giải pháp cải tiến', type: 'text', required: true, isSystemField: true },
        { name: 'implementer', label: 'Cá nhân / Nhóm thực hiện', type: 'text', required: false, isSystemField: true },
        { name: 'expected_benefit', label: 'Hiệu quả & Lợi ích dự kiến mang lại', type: 'textarea', required: true, isSystemField: true },
        { name: 'expected_cost', label: 'Chi phí dự kiến thực hiện', type: 'text', required: true, isSystemField: true },
        { name: 'implementation_time', label: 'Thời gian dự kiến áp dụng', type: 'text', required: true, isSystemField: true },
        { name: 'description', label: 'Mô tả hiện trạng & Nội dung giải pháp', type: 'textarea', required: false, isSystemField: true },
    ],
};

/**
 * Tìm danh sách trường chuẩn (Built-in Fields) của một loại đề nghị dựa theo ID hoặc đường dẫn Path
 */
export function getBuiltInFieldsForRequestType(requestTypeOrId: any): FormFieldSchema[] {
    if (!requestTypeOrId) return [];

    let numericId = typeof requestTypeOrId === 'object'
        ? Number(requestTypeOrId.id || requestTypeOrId.requestTypeId)
        : Number(requestTypeOrId);

    if ((!numericId || !DEFAULT_REQUEST_TYPE_SCHEMAS[numericId]) && typeof requestTypeOrId === 'object') {
        const path = requestTypeOrId.path || requestTypeOrId.requestTypePath;
        if (path) {
            const meta = getRequestTypeByPath(path);
            if (meta?.id) {
                numericId = meta.id;
            }
        }
    }

    const builtIn = DEFAULT_REQUEST_TYPE_SCHEMAS[numericId];
    return Array.isArray(builtIn) ? builtIn.map((f) => ({ ...f, isSystemField: true })) : [];
}

/**
 * Lấy danh sách toàn bộ các trường hiệu lực của một loại đề nghị:
 * - Nếu DB đã có form_schema: kết hợp các trường chuẩn (đánh dấu isSystemField) và các trường tùy chỉnh đã lưu.
 * - Nếu DB chưa có form_schema (null): trả về toàn bộ các trường chuẩn của form đó để hiển thị trong bảng Settings & Modal Sửa Form.
 */
export function getEffectiveFormFields(requestType: any): FormFieldSchema[] {
    if (!requestType) return [];

    const builtInFields = getBuiltInFieldsForRequestType(requestType);
    const builtInKeySet = new Set(builtInFields.map((f) => f.name));

    let dbFields: FormFieldSchema[] = [];
    if (requestType.form_schema) {
        try {
            const parsed =
                typeof requestType.form_schema === 'string'
                    ? JSON.parse(requestType.form_schema)
                    : requestType.form_schema;
            if (Array.isArray(parsed?.fields)) {
                dbFields = parsed.fields.map((f: any) => ({
                    ...f,
                    name: f.name || f.key,
                    isSystemField: f.isSystemField ?? builtInKeySet.has(f.name || f.key),
                }));
            }
        } catch {
            dbFields = [];
        }
    }

    if (dbFields.length > 0) {
        return dbFields;
    }

    return builtInFields;
}

/**
 * Lấy các trường tùy chỉnh bổ sung (Custom Extra Fields) mà Admin đã thêm mới vào một biểu mẫu chuẩn
 */
export function getCustomExtraFields(requestType: any): FormFieldSchema[] {
    const allFields = getEffectiveFormFields(requestType);
    const builtInFields = getBuiltInFieldsForRequestType(requestType);
    if (builtInFields.length === 0) {
        return allFields;
    }
    const builtInKeySet = new Set(builtInFields.map((f) => f.name));
    return allFields.filter((f) => !builtInKeySet.has(f.name));
}
