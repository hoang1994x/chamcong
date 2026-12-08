import { prismaClient } from '../../../database/prisma/prisma.service';
import { REQUEST_TYPE_CODES } from '../../../constants/requestTypes.constants';

const setProp = (request: any, key: string, value: any) => {
  if (typeof request?.setDataValue === 'function') {
    request.setDataValue(key, value);
  } else if (request && typeof request === 'object') {
    request[key] = value;
  }
};

const mapDriverOptionToLabel = (val: any): string | null => {
  if (!val) return null;
  if (val === 'T__l_i') return 'Tự lái';
  if (val === 'Thu__ng__i_l_i') return 'Thuê người lái';
  if (val === 'Thu__xe___T_i_x_') return 'Thuê xe + Tài xế';
  return String(val);
};

export const DETAIL_LOADERS: Record<
  number,
  (requestId: any, request: any) => Promise<void>
> = {
  [REQUEST_TYPE_CODES.PAYMENT]: async (requestId, request) => {
    const data = await prismaClient.payment_request.findFirst({
      where: { request_id: Number(requestId) },
    });
    const customLabel = (request?.form_data as any)?.payment_type_label;
    setProp(
      request,
      'paymentRegistration',
      data
        ? {
            ...data,
            ...(customLabel ? { payment_type: customLabel } : {}),
          }
        : null,
    );
  },

  [REQUEST_TYPE_CODES.ADVANCE_MONEY]: async (requestId, request) => {
    const data = await prismaClient.advance_money_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'advance_request', data);
  },

  [REQUEST_TYPE_CODES.LEAVE]: async (requestId, request) => {
    const data = await prismaClient.leave_registrations.findFirst({
      where: { request_id: Number(requestId) },
      include: {
        users: {
          select: { id: true, name: true, avatar: true },
        },
      },
    });
    if (data) {
      const { users, ...rest } = data as any;
      setProp(request, 'leaveRegistration', {
        ...rest,
        handoverUser: users || null,
      });
    } else {
      setProp(request, 'leaveRegistration', null);
    }
  },

  [REQUEST_TYPE_CODES.STATIONERY]: async (requestId, request) => {
    const data = await prismaClient.supply_stationery.findMany({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'supplyStationery', data);
  },

  [REQUEST_TYPE_CODES.OVERTIME]: async (requestId, request) => {
    const data = await prismaClient.overtime_registrations.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'overtimeRegistration', data);
  },

  [REQUEST_TYPE_CODES.TASK_CONFIRM]: async (requestId, request) => {
    const data = await prismaClient.task_registrations.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'taskRegistration', data);
  },

  [REQUEST_TYPE_CODES.RECRUITMENT]: async (requestId, request) => {
    const data = await prismaClient.recruitment_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'recruitmentRequest', data);
  },

  [REQUEST_TYPE_CODES.MEETING_ROOM]: async (requestId, request) => {
    const data = await prismaClient.meeting_room_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'meetingRoomRequest', data);
  },

  [REQUEST_TYPE_CODES.EXPRESS_DELIVERY]: async (requestId, request) => {
    const data = await prismaClient.express_delivery_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'expressDeliveryRequest', data);
  },

  [REQUEST_TYPE_CODES.EQUIPMENT_REPAIR]: async (requestId, request) => {
    const data = await prismaClient.office_equipment_repair.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'officeEquipmentRepair', data);
  },

  [REQUEST_TYPE_CODES.OFFICE_DOCUMENT]: async (requestId, request) => {
    const data = await prismaClient.office_documents.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'officeDocumentRequest', data);
  },

  [REQUEST_TYPE_CODES.OFFICE_EQUIPMENT]: async (requestId, request) => {
    const data = await prismaClient.office_equipment_requests.findMany({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'officeEquipmentRequest', data);
  },

  [REQUEST_TYPE_CODES.DOCUMENT_EDIT]: async (requestId, request) => {
    const data = await prismaClient.document_edit_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'documentEditRequest', data);
  },

  [REQUEST_TYPE_CODES.ADVANCE_CLEARANCE]: async (requestId, request) => {
    const data = await prismaClient.advance_clearances.findFirst({
      where: { request_id: Number(requestId) },
      include: {
        advance_clearance_vouchers: {
          select: {
            id: true,
            voucher_number: true,
            voucher_date: true,
            amount: true,
            created_at: true,
            updated_at: true,
          },
        },
        advance_clearance_spendings: {
          select: {
            id: true,
            document_number: true,
            spending_date: true,
            amount: true,
            created_at: true,
            updated_at: true,
          },
        },
      },
    });
    if (data) {
      const {
        advance_clearance_vouchers,
        advance_clearance_spendings,
        ...rest
      } = data as any;
      setProp(request, 'advanceClearanceRequest', {
        ...rest,
        vouchers: advance_clearance_vouchers || [],
        spendings: advance_clearance_spendings || [],
      });
    } else {
      setProp(request, 'advanceClearanceRequest', null);
    }
  },

  [REQUEST_TYPE_CODES.INVOICE]: async (requestId, request) => {
    const data = await prismaClient.invoice_requests.findFirst({
      where: { request_id: Number(requestId) },
      include: {
        invoice_items: {
          select: {
            id: true,
            product_code: true,
            product_name: true,
            batch_number: true,
            quantity: true,
            unit_price: true,
            unit: true,
            tax_rate: true,
            notes: true,
            created_at: true,
          },
        },
      },
    });
    if (data) {
      const { invoice_items, ...rest } = data as any;
      setProp(request, 'invoiceRequest', {
        ...rest,
        items: invoice_items || [],
      });
    } else {
      setProp(request, 'invoiceRequest', null);
    }
  },

  [REQUEST_TYPE_CODES.UNION_PAYMENT]: async (requestId, request) => {
    const data = await prismaClient.union_payment_request.findFirst({
      where: { request_id: Number(requestId) },
    });
    const customLabel = (request?.form_data as any)?.payment_type_label;
    setProp(
      request,
      'unionPaymentRequest',
      data
        ? {
            ...data,
            ...(customLabel ? { payment_type: customLabel } : {}),
          }
        : null,
    );
  },

  [REQUEST_TYPE_CODES.NOTARIZATION]: async (requestId, request) => {
    const data = await prismaClient.notarization_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'notarizationRequest', data);
  },

  [REQUEST_TYPE_CODES.TRAINING]: async (requestId, request) => {
    const data = await prismaClient.training_request.findFirst({
      where: { request_id: Number(requestId) },
      include: {
        training_participants: {
          select: {
            id: true,
            employee_code: true,
            employee_name: true,
            position: true,
            department: true,
            phone_number: true,
            email: true,
            created_at: true,
          },
        },
      },
    });
    if (data) {
      const { training_participants, ...rest } = data as any;
      setProp(request, 'trainingRequest', {
        ...rest,
        participants: training_participants || [],
      });
    } else {
      setProp(request, 'trainingRequest', null);
    }
  },

  [REQUEST_TYPE_CODES.VEHICLE]: async (requestId, request) => {
    const data = await prismaClient.vehicle_requests.findFirst({
      where: { request_id: Number(requestId) },
      include: {
        vehicle_passengers: {
          select: {
            id: true,
            full_name: true,
            department: true,
            phone: true,
            notes: true,
            created_at: true,
          },
        },
      },
    });
    if (data) {
      const { vehicle_passengers, ...rest } = data as any;
      const customDriverLabel = (request?.form_data as any)?.driver_option_label;
      setProp(request, 'vehicleRequest', {
        ...rest,
        driver_option:
          customDriverLabel || mapDriverOptionToLabel(rest.driver_option),
        passengers: vehicle_passengers || [],
      });
    } else {
      setProp(request, 'vehicleRequest', null);
    }
  },

  [REQUEST_TYPE_CODES.ADMINISTRATIVE]: async (requestId, request) => {
    const data = await prismaClient.administrative_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'administrativeRequest', data);
  },

  [REQUEST_TYPE_CODES.LUNCH_STOP]: async (requestId, request) => {
    const data = await prismaClient.lunch_stop_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'lunchStopRequest', data);
  },

  [REQUEST_TYPE_CODES.BUSINESS_PAYMENT]: async (requestId, request) => {
    const data = await prismaClient.business_payment_request.findFirst({
      where: { request_id: Number(requestId) },
    });
    const customLabel = (request?.form_data as any)?.payment_type_label;
    setProp(
      request,
      'businessPaymentRegistration',
      data
        ? {
            ...data,
            ...(customLabel ? { payment_type: customLabel } : {}),
          }
        : null,
    );
  },

  [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY]: async (requestId, request) => {
    const data = await prismaClient.business_advance_money_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'businessAdvanceMoneyRequest', data);
  },

  [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE]: async (
    requestId,
    request,
  ) => {
    const data = await prismaClient.business_advance_clearances.findFirst({
      where: { request_id: Number(requestId) },
      include: {
        business_advance_clearance_vouchers: {
          select: {
            id: true,
            voucher_number: true,
            voucher_date: true,
            amount: true,
            created_at: true,
            updated_at: true,
          },
        },
        business_advance_clearance_spendings: {
          select: {
            id: true,
            document_number: true,
            spending_date: true,
            amount: true,
            created_at: true,
            updated_at: true,
          },
        },
      },
    });
    if (data) {
      const {
        business_advance_clearance_vouchers,
        business_advance_clearance_spendings,
        ...rest
      } = data as any;
      setProp(request, 'businessAdvanceClearanceRequest', {
        ...rest,
        vouchers: business_advance_clearance_vouchers || [],
        spendings: business_advance_clearance_spendings || [],
      });
    } else {
      setProp(request, 'businessAdvanceClearanceRequest', null);
    }
  },

  [REQUEST_TYPE_CODES.PROMOTION]: async (requestId, request) => {
    const data = await prismaClient.promotion_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'promotionRequest', data);
  },

  [REQUEST_TYPE_CODES.TRANSFER]: async (requestId, request) => {
    const data = await prismaClient.transfer_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'transferRequest', data);
  },

  [REQUEST_TYPE_CODES.RESIGNATION]: async (requestId, request) => {
    const data = await prismaClient.resignation_requests.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'resignationRequest', data);
  },

  [REQUEST_TYPE_CODES.INNOVATION]: async (requestId, request) => {
    const data = await prismaClient.innovation_proposals.findFirst({
      where: { request_id: Number(requestId) },
    });
    setProp(request, 'innovationProposal', data);
  },
};

export const attachRequestSpecificRegistration = async (
  request: any,
  requestId: any,
  requestTypeId: any,
) => {
  const loader = DETAIL_LOADERS[Number(requestTypeId)];
  if (loader) {
    await loader(requestId, request);
  }

  if (request.form_data) {
    setProp(request, 'formData', request.form_data);
  }
};
