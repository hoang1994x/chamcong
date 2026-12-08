/**
 * Bảng mã chuẩn định danh loại đề nghị (Request Type Codes)
 * Dùng thay thế toàn bộ magic numbers (1, 2, 3... 34) trong dự án.
 */
export const REQUEST_TYPE_CODES = Object.freeze({
  PAYMENT: 1, // Đề nghị thanh toán
  ADVANCE_MONEY: 2, // Đề nghị tạm ứng
  LEAVE: 3, // Đề nghị xin nghỉ
  STATIONERY: 4, // Đề nghị cung ứng văn phòng phẩm
  OVERTIME: 7, // Đăng ký làm thêm giờ
  TASK_CONFIRM: 8, // Xác nhận công việc
  RECRUITMENT: 9, // Đề nghị tuyển dụng
  MEETING_ROOM: 14, // Chuẩn bị phòng họp
  EXPRESS_DELIVERY: 15, // Đề nghị chuyển phát nhanh
  EQUIPMENT_REPAIR: 16, // Sửa chữa thiết bị văn phòng
  OFFICE_DOCUMENT: 17, // Đề nghị hỗ trợ công tác văn thư
  OFFICE_EQUIPMENT: 18, // Đề nghị trang thiết bị văn phòng
  DOCUMENT_EDIT: 19, // Đề nghị chỉnh sửa tài liệu
  ADVANCE_CLEARANCE: 20, // Quyết toán tạm ứng
  INVOICE: 21, // Đề nghị xuất hóa đơn
  UNION_PAYMENT: 22, // Thanh toán tiền công đoàn
  NOTARIZATION: 23, // Đề nghị công chứng, sao y
  TRAINING: 24, // Đề nghị đào tạo
  VEHICLE: 25, // Đề nghị đặt xe
  ADMINISTRATIVE: 26, // Đề nghị hành chính khác
  LUNCH_STOP: 27, // Đề nghị dừng ăn trưa
  BUSINESS_PAYMENT: 28, // Thanh toán tiền kinh doanh/dự án
  BUSINESS_ADVANCE_MONEY: 29, // Ứng tiền kinh doanh/dự án
  BUSINESS_ADVANCE_CLEARANCE: 30, // Quyết toán tạm ứng kinh doanh/dự án
  PROMOTION: 31, // Đề nghị bổ nhiệm
  TRANSFER: 32, // Đề nghị thuyên chuyển
  RESIGNATION: 33, // Đơn xin thôi việc
  INNOVATION: 34, // Sáng kiến cải tiến
});

export interface RequestTypeMetadataItem {
  code: string;
  id: number;
  name: string;
  path: string;
  departmentName: string;
  detailAlias: string;
  detailKey: string;
}

/**
 * Metadata chi tiết của từng loại đề nghị
 */
export const REQUEST_TYPE_METADATA: Record<number, RequestTypeMetadataItem> =
  Object.freeze({
    [REQUEST_TYPE_CODES.PAYMENT]: {
      code: 'PAYMENT',
      id: 1,
      name: 'Đề nghị thanh toán',
      path: '/payment-request',
      departmentName: 'Kế toán',
      detailAlias: 'paymentRequest',
      detailKey: 'payment_request',
    },
    [REQUEST_TYPE_CODES.ADVANCE_MONEY]: {
      code: 'ADVANCE_MONEY',
      id: 2,
      name: 'Đề nghị tạm ứng',
      path: '/advance-money-request',
      departmentName: 'Kế toán',
      detailAlias: 'advanceMoneyRequest',
      detailKey: 'advance_request',
    },
    [REQUEST_TYPE_CODES.LEAVE]: {
      code: 'LEAVE',
      id: 3,
      name: 'Đề nghị xin nghỉ',
      path: '/leave-request',
      departmentName: 'Tổ chức',
      detailAlias: 'leaveRegistration',
      detailKey: 'leave_registration',
    },
    [REQUEST_TYPE_CODES.STATIONERY]: {
      code: 'STATIONERY',
      id: 4,
      name: 'Đề nghị cung ứng VPP',
      path: '/supply-stationery',
      departmentName: 'Tổ chức',
      detailAlias: 'supplyStationery',
      detailKey: 'supply_stationery',
    },
    [REQUEST_TYPE_CODES.OVERTIME]: {
      code: 'OVERTIME',
      id: 7,
      name: 'Đăng ký làm thêm giờ',
      path: '/overtime-request',
      departmentName: 'Tổ chức',
      detailAlias: 'overtimeRegistration',
      detailKey: 'overtime_registration',
    },
    [REQUEST_TYPE_CODES.TASK_CONFIRM]: {
      code: 'TASK_CONFIRM',
      id: 8,
      name: 'Xác nhận công việc',
      path: '/task-confirm',
      departmentName: 'Tổ chức',
      detailAlias: 'taskRegistration',
      detailKey: 'task_registration',
    },
    [REQUEST_TYPE_CODES.RECRUITMENT]: {
      code: 'RECRUITMENT',
      id: 9,
      name: 'Đề nghị tuyển dụng',
      path: '/recruitment-request',
      departmentName: 'Tổ chức',
      detailAlias: 'recruitmentRequest',
      detailKey: 'recruitment_request',
    },
    [REQUEST_TYPE_CODES.MEETING_ROOM]: {
      code: 'MEETING_ROOM',
      id: 14,
      name: 'Chuẩn bị phòng họp',
      path: '/meeting-room-request',
      departmentName: 'Tổ chức',
      detailAlias: 'meetingRoomRequest',
      detailKey: 'meeting_room_request',
    },
    [REQUEST_TYPE_CODES.EXPRESS_DELIVERY]: {
      code: 'EXPRESS_DELIVERY',
      id: 15,
      name: 'Đề nghị chuyển phát nhanh',
      path: '/express-delivery-request',
      departmentName: 'Tổ chức',
      detailAlias: 'expressDeliveryRequest',
      detailKey: 'express_delivery_request',
    },
    [REQUEST_TYPE_CODES.EQUIPMENT_REPAIR]: {
      code: 'EQUIPMENT_REPAIR',
      id: 16,
      name: 'Sửa chữa thiết bị VP',
      path: '/office-equipment-repair',
      departmentName: 'Tổ chức',
      detailAlias: 'officeEquipmentRepair',
      detailKey: 'office_equipment_repair',
    },
    [REQUEST_TYPE_CODES.OFFICE_DOCUMENT]: {
      code: 'OFFICE_DOCUMENT',
      id: 17,
      name: 'Công tác văn thư',
      path: '/office-document-request',
      departmentName: 'Tổ chức',
      detailAlias: 'officeDocumentRequest',
      detailKey: 'office_document_request',
    },
    [REQUEST_TYPE_CODES.OFFICE_EQUIPMENT]: {
      code: 'OFFICE_EQUIPMENT',
      id: 18,
      name: 'Đề nghị trang thiết bị VP',
      path: '/office-equipment-request',
      departmentName: 'Tổ chức',
      detailAlias: 'officeEquipmentRequest',
      detailKey: 'office_equipment_request',
    },
    [REQUEST_TYPE_CODES.DOCUMENT_EDIT]: {
      code: 'DOCUMENT_EDIT',
      id: 19,
      name: 'Chỉnh sửa tài liệu',
      path: '/document-edit-request',
      departmentName: 'Tổ chức',
      detailAlias: 'documentEditRequest',
      detailKey: 'document_edit_request',
    },
    [REQUEST_TYPE_CODES.ADVANCE_CLEARANCE]: {
      code: 'ADVANCE_CLEARANCE',
      id: 20,
      name: 'Quyết toán tạm ứng',
      path: '/advance-clearance-request',
      departmentName: 'Kế toán',
      detailAlias: 'advanceClearance',
      detailKey: 'advance_clearance_request',
    },
    [REQUEST_TYPE_CODES.INVOICE]: {
      code: 'INVOICE',
      id: 21,
      name: 'Đề nghị xuất hóa đơn',
      path: '/invoice-request',
      departmentName: 'Kế toán',
      detailAlias: 'invoiceRequest',
      detailKey: 'invoice_request',
    },
    [REQUEST_TYPE_CODES.UNION_PAYMENT]: {
      code: 'UNION_PAYMENT',
      id: 22,
      name: 'Tiền công đoàn',
      path: '/union-payment-request',
      departmentName: 'Công đoàn',
      detailAlias: 'unionPaymentRequest',
      detailKey: 'union_payment_request',
    },
    [REQUEST_TYPE_CODES.NOTARIZATION]: {
      code: 'NOTARIZATION',
      id: 23,
      name: 'Đề nghị công chứng, sao y',
      path: '/notarization-request',
      departmentName: 'Tổ chức',
      detailAlias: 'notarizationRequest',
      detailKey: 'notarization_request',
    },
    [REQUEST_TYPE_CODES.TRAINING]: {
      code: 'TRAINING',
      id: 24,
      name: 'Đề nghị đào tạo',
      path: '/training-request',
      departmentName: 'Tổ chức',
      detailAlias: 'trainingRequest',
      detailKey: 'training_request',
    },
    [REQUEST_TYPE_CODES.VEHICLE]: {
      code: 'VEHICLE',
      id: 25,
      name: 'Đề nghị đặt xe',
      path: '/vehicle-request',
      departmentName: 'Tổ chức',
      detailAlias: 'vehicleRequest',
      detailKey: 'vehicle_request',
    },
    [REQUEST_TYPE_CODES.ADMINISTRATIVE]: {
      code: 'ADMINISTRATIVE',
      id: 26,
      name: 'Hành chính khác',
      path: '/administrative-request',
      departmentName: 'Tổ chức',
      detailAlias: 'administrativeRequest',
      detailKey: 'administrative_request',
    },
    [REQUEST_TYPE_CODES.LUNCH_STOP]: {
      code: 'LUNCH_STOP',
      id: 27,
      name: 'Đề nghị dừng ăn trưa',
      path: '/lunch-stop-request',
      departmentName: 'Tổ chức',
      detailAlias: 'lunchStopRequest',
      detailKey: 'lunch_stop_request',
    },
    [REQUEST_TYPE_CODES.BUSINESS_PAYMENT]: {
      code: 'BUSINESS_PAYMENT',
      id: 28,
      name: 'Thanh toán kinh doanh/dự án',
      path: '/business-payment-request',
      departmentName: 'Kế toán',
      detailAlias: 'businessPaymentRequest',
      detailKey: 'business_payment_request',
    },
    [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY]: {
      code: 'BUSINESS_ADVANCE_MONEY',
      id: 29,
      name: 'Ứng tiền kinh doanh/dự án',
      path: '/business-advance-money-request',
      departmentName: 'Kế toán',
      detailAlias: 'businessAdvanceMoneyRequest',
      detailKey: 'business_advance_money_request',
    },
    [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE]: {
      code: 'BUSINESS_ADVANCE_CLEARANCE',
      id: 30,
      name: 'Quyết toán tạm ứng KD/DA',
      path: '/business-advance-clearance-request',
      departmentName: 'Kế toán',
      detailAlias: 'businessAdvanceClearance',
      detailKey: 'business_advance_clearance_request',
    },
    [REQUEST_TYPE_CODES.PROMOTION]: {
      code: 'PROMOTION',
      id: 31,
      name: 'Đề nghị bổ nhiệm',
      path: '/promotion-request',
      departmentName: 'Tổ chức',
      detailAlias: 'promotionRequest',
      detailKey: 'promotion_request',
    },
    [REQUEST_TYPE_CODES.TRANSFER]: {
      code: 'TRANSFER',
      id: 32,
      name: 'Đề nghị thuyên chuyển',
      path: '/transfer-request',
      departmentName: 'Tổ chức',
      detailAlias: 'transferRequest',
      detailKey: 'transfer_request',
    },
    [REQUEST_TYPE_CODES.RESIGNATION]: {
      code: 'RESIGNATION',
      id: 33,
      name: 'Đơn xin thôi việc',
      path: '/resignation-request',
      departmentName: 'Tổ chức',
      detailAlias: 'resignationRequest',
      detailKey: 'resignation_request',
    },
    [REQUEST_TYPE_CODES.INNOVATION]: {
      code: 'INNOVATION',
      id: 34,
      name: 'Sáng kiến cải tiến',
      path: '/innovation-proposal',
      departmentName: 'Kỹ Thuật',
      detailAlias: 'innovationProposal',
      detailKey: 'innovation_proposal',
    },
  });

export const getRequestTypeById = (id: number | string) => {
  const numericId = Number(id);
  return REQUEST_TYPE_METADATA[numericId] || null;
};

export const getRequestTypeByCode = (code: string) => {
  if (!code) return null;
  const upperCode = String(code)
    .toUpperCase()
    .trim() as keyof typeof REQUEST_TYPE_CODES;
  const foundId = REQUEST_TYPE_CODES[upperCode];
  return foundId ? REQUEST_TYPE_METADATA[foundId] : null;
};

export const getRequestTypeByPath = (path: string) => {
  if (!path) return null;
  const cleanPath = String(path)
    .replace(/^\/+|\/+$/g, '')
    .trim()
    .toLowerCase();
  return (
    Object.values(REQUEST_TYPE_METADATA).find((meta) => {
      const metaClean = meta.path
        .replace(/^\/+|\/+$/g, '')
        .trim()
        .toLowerCase();
      return metaClean === cleanPath;
    }) || null
  );
};
