import { REQUEST_TYPE_CODES } from '../../../constants/requestTypes.constants';
import {
  createPaymentDetail,
  createAdvanceMoneyDetail,
  createAdvanceClearanceDetail,
  createInvoiceDetail,
  createUnionPaymentDetail,
  createBusinessPaymentDetail,
  createBusinessAdvanceMoneyDetail,
  createBusinessAdvanceClearanceDetail,
} from './accountingStrategies';
import {
  createLeaveDetail,
  createOvertimeDetail,
  createTaskConfirmDetail,
  createRecruitmentDetail,
  createTrainingDetail,
  createPromotionDetail,
  createTransferDetail,
  createResignationDetail,
} from './hrStrategies';
import {
  createStationeryDetail,
  createMeetingRoomDetail,
  createExpressDeliveryDetail,
  createEquipmentRepairDetail,
  createOfficeDocumentDetail,
  createOfficeEquipmentDetail,
  createDocumentEditDetail,
  createNotarizationDetail,
  createVehicleDetail,
  createAdministrativeDetail,
  createLunchStopDetail,
} from './adminStrategies';
import { createInnovationDetail } from './innovationStrategies';
import { createGenericJsonDetail } from './genericStrategy';
import { attachRequestSpecificRegistration } from './detailLoader';

export const REQUEST_DETAIL_STRATEGIES: Record<
  number,
  (ctx: any) => Promise<void>
> = {
  // Nhóm Kế toán
  [REQUEST_TYPE_CODES.PAYMENT]: createPaymentDetail,
  [REQUEST_TYPE_CODES.ADVANCE_MONEY]: createAdvanceMoneyDetail,
  [REQUEST_TYPE_CODES.ADVANCE_CLEARANCE]: createAdvanceClearanceDetail,
  [REQUEST_TYPE_CODES.INVOICE]: createInvoiceDetail,
  [REQUEST_TYPE_CODES.UNION_PAYMENT]: createUnionPaymentDetail,
  [REQUEST_TYPE_CODES.BUSINESS_PAYMENT]: createBusinessPaymentDetail,
  [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY]: createBusinessAdvanceMoneyDetail,
  [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE]:
    createBusinessAdvanceClearanceDetail,

  // Nhóm Nhân sự
  [REQUEST_TYPE_CODES.LEAVE]: createLeaveDetail,
  [REQUEST_TYPE_CODES.OVERTIME]: createOvertimeDetail,
  [REQUEST_TYPE_CODES.TASK_CONFIRM]: createTaskConfirmDetail,
  [REQUEST_TYPE_CODES.RECRUITMENT]: createRecruitmentDetail,
  [REQUEST_TYPE_CODES.TRAINING]: createTrainingDetail,
  [REQUEST_TYPE_CODES.PROMOTION]: createPromotionDetail,
  [REQUEST_TYPE_CODES.TRANSFER]: createTransferDetail,
  [REQUEST_TYPE_CODES.RESIGNATION]: createResignationDetail,

  // Nhóm Hành chính & Văn phòng
  [REQUEST_TYPE_CODES.STATIONERY]: createStationeryDetail,
  [REQUEST_TYPE_CODES.MEETING_ROOM]: createMeetingRoomDetail,
  [REQUEST_TYPE_CODES.EXPRESS_DELIVERY]: createExpressDeliveryDetail,
  [REQUEST_TYPE_CODES.EQUIPMENT_REPAIR]: createEquipmentRepairDetail,
  [REQUEST_TYPE_CODES.OFFICE_DOCUMENT]: createOfficeDocumentDetail,
  [REQUEST_TYPE_CODES.OFFICE_EQUIPMENT]: createOfficeEquipmentDetail,
  [REQUEST_TYPE_CODES.DOCUMENT_EDIT]: createDocumentEditDetail,
  [REQUEST_TYPE_CODES.NOTARIZATION]: createNotarizationDetail,
  [REQUEST_TYPE_CODES.VEHICLE]: createVehicleDetail,
  [REQUEST_TYPE_CODES.ADMINISTRATIVE]: createAdministrativeDetail,
  [REQUEST_TYPE_CODES.LUNCH_STOP]: createLunchStopDetail,

  // Nhóm Kỹ thuật & Sáng kiến
  [REQUEST_TYPE_CODES.INNOVATION]: createInnovationDetail,
};

export const executeRequestDetailStrategy = async ({
  numericRequestTypeId,
  request,
  requestData,
  data,
  approvers,
  innovationProposalData,
  transaction,
}: any) => {
  const strategy = REQUEST_DETAIL_STRATEGIES[numericRequestTypeId];
  if (strategy) {
    await strategy({
      request,
      requestData,
      data,
      approvers,
      innovationProposalData,
      transaction,
    });
  } else {
    await createGenericJsonDetail({
      request,
      data,
      transaction,
    });
  }
};

export { attachRequestSpecificRegistration };
