// Import các Form tạo mới đề nghị
import PaymentRequestForm from '../component/Form/PaymentRequestForm';
import AdvanceMoneyRequestForm from '../component/Form/AdvanceMoneyRequestForm';
import LeaveRequestForm from '../component/Form/LeaveRequestForm';
import SupplyStationeryForm from '../component/Form/SupplyStationeryForm';
import OverTimeRequestForm from '../component/Form/OverTimeRequestForm';
import TaskConfirm from '../component/Form/TaskConfirmForm';
import RecruitmentForm from '../component/Form/RecruitmentForm';
import MeetingRoomRequestForm from '../component/Form/MeetingRoomRequestForm';
import ExpressDeliveryForm from '../component/Form/ExpressDeliveryForm';
import OfficeEquipmentRepairForm from '../component/Form/OfficeEquipmentRepairForm';
import OfficeDocumentForm from '../component/Form/OfficeDocumentForm';
import OfficeEquipmentRequestForm from '../component/Form/OfficeEquipmentRequestForm';
import DocumentEditRequestForm from '../component/Form/DocumentEditRequestForm';
import AdvanceClearanceForm from '../component/Form/AdvanceClearanceForm';
import InvoiceRequestForm from '../component/Form/InvoiceRequestForm';
import UnionPaymentRequestForm from '../component/Form/UnionPaymentRequestForm';
import NotarizationRequetsForm from '../component/Form/NotarizationRequestForm';
import TrainingRequestForm from '../component/Form/TrainingRequestForm';
import VehicleRequestForm from '../component/Form/VehicleRequestForm';
import AdministrativeForm from '../component/Form/AdministrativeForm';
import LunchStopForm from '../component/Form/LunchStopForm';
import BusinessPaymentRequestForm from '../component/Form/BusinessPaymentRequestForm';
import BusinessAdvanceMoneyRequestForm from '../component/Form/BusinessAdvanceMoneyRequestForm';
import BusinessAdvanceClearanceForm from '../component/Form/BusinessAdvanceClearanceForm';
import PromotionRequestForm from '../component/Form/PromotionRequestForm';
import TransferRequestForm from '../component/Form/TransferRequestForm';
import ResignationRequestForm from '../component/Form/ResignationRequestForm';
import InnovationProposalForm from '../component/Form/InnovationProposalForm';

// Import các Component xem chi tiết đề nghị
import PaymentDetail from '../component/SharedComponent/DetailComponents/PaymentDetail';
import AdvanceMoneyDetail from '../component/SharedComponent/DetailComponents/AdvanceMoneyDetail';
import LeaveDetail from '../component/SharedComponent/DetailComponents/LeaveDetail';
import SupplyStationeryDetail from '../component/SharedComponent/DetailComponents/SupplyStationeryDetail';
import OverTimeRequestDetail from '../component/SharedComponent/DetailComponents/OverTimeDetail';
import TaskConfirmDetail from '../component/SharedComponent/DetailComponents/TaskConfirmDetail';
import RecruitmentDetail from '../component/SharedComponent/DetailComponents/RecuitmentDetail';
import MeetingRoomRequestDetail from '../component/SharedComponent/DetailComponents/MeetingRoomRequestDetail';
import ExpressDeliveryDetail from '../component/SharedComponent/DetailComponents/ExpressDeliveryDetail';
import OfficeEquipmentRepairDetail from '../component/SharedComponent/DetailComponents/OfficeEquipmentRepairDetail';
import OfficeDocumentDetail from '../component/SharedComponent/DetailComponents/OfficeDocumentDetail';
import OfficeEquipmentRequestDetail from '../component/SharedComponent/DetailComponents/SupplyOfficeEquipmentDetail';
import DocumentEditDetail from '../component/SharedComponent/DetailComponents/DocumentEditDetail';
import AdvanceClearanceDetail from '../component/SharedComponent/DetailComponents/AdvanceClearanceDetail';
import InvoiceRequestDetail from '../component/SharedComponent/DetailComponents/InvoiceRequestDetail';
import UnionPaymentDetail from '../component/SharedComponent/DetailComponents/UnionPaymentDetail';
import NotarizationRequestDetail from '../component/SharedComponent/DetailComponents/NotarizationRequestDetail';
import TrainingRequestDetail from '../component/SharedComponent/DetailComponents/TrainingRequestDetail';
import VehicleRequestDetail from '../component/SharedComponent/DetailComponents/VehicleRequestDetail';
import AdministrativeDetail from '../component/SharedComponent/DetailComponents/AdministrativeDetail';
import LunchStopDetail from '../component/SharedComponent/DetailComponents/LunchStopDetail';
import BusinessPaymentDetail from '../component/SharedComponent/DetailComponents/BusinessPaymentDetail';
import BusinessAdvanceMoneyDetail from '../component/SharedComponent/DetailComponents/BusinessAdvanceMoneyDetail';
import BusinessAdvanceClearanceDetail from '../component/SharedComponent/DetailComponents/BusinessAdvanceClearanceDetail';
import PromotionDetail from '../component/SharedComponent/DetailComponents/PromotionDetail';
import TransferDetail from '../component/SharedComponent/DetailComponents/TransferDetail';
import ResignationDetail from '../component/SharedComponent/DetailComponents/ResignationDetail';
import InnovationProposalDetail from '../component/SharedComponent/DetailComponents/InnovationProposalDetail';

// Import các Component động dự phòng cho loại đề nghị mới từ DB
import DynamicFormRenderer from '../component/Form/DynamicFormRenderer';
import DynamicDetailViewer from '../component/SharedComponent/DetailComponents/DynamicDetailViewer';

import { REQUEST_TYPE_CODES } from '../constants/requestTypes.constants';

/**
 * Bảng ánh xạ Form tạo mới theo mã loại đề nghị
 */
export const REQUEST_FORM_REGISTRY = {
    [REQUEST_TYPE_CODES.PAYMENT]: PaymentRequestForm,
    [REQUEST_TYPE_CODES.ADVANCE_MONEY]: AdvanceMoneyRequestForm,
    [REQUEST_TYPE_CODES.LEAVE]: LeaveRequestForm,
    [REQUEST_TYPE_CODES.STATIONERY]: SupplyStationeryForm,
    [REQUEST_TYPE_CODES.OVERTIME]: OverTimeRequestForm,
    [REQUEST_TYPE_CODES.TASK_CONFIRM]: TaskConfirm,
    [REQUEST_TYPE_CODES.RECRUITMENT]: RecruitmentForm,
    [REQUEST_TYPE_CODES.MEETING_ROOM]: MeetingRoomRequestForm,
    [REQUEST_TYPE_CODES.EXPRESS_DELIVERY]: ExpressDeliveryForm,
    [REQUEST_TYPE_CODES.EQUIPMENT_REPAIR]: OfficeEquipmentRepairForm,
    [REQUEST_TYPE_CODES.OFFICE_DOCUMENT]: OfficeDocumentForm,
    [REQUEST_TYPE_CODES.OFFICE_EQUIPMENT]: OfficeEquipmentRequestForm,
    [REQUEST_TYPE_CODES.DOCUMENT_EDIT]: DocumentEditRequestForm,
    [REQUEST_TYPE_CODES.ADVANCE_CLEARANCE]: AdvanceClearanceForm,
    [REQUEST_TYPE_CODES.INVOICE]: InvoiceRequestForm,
    [REQUEST_TYPE_CODES.UNION_PAYMENT]: UnionPaymentRequestForm,
    [REQUEST_TYPE_CODES.NOTARIZATION]: NotarizationRequetsForm,
    [REQUEST_TYPE_CODES.TRAINING]: TrainingRequestForm,
    [REQUEST_TYPE_CODES.VEHICLE]: VehicleRequestForm,
    [REQUEST_TYPE_CODES.ADMINISTRATIVE]: AdministrativeForm,
    [REQUEST_TYPE_CODES.LUNCH_STOP]: LunchStopForm,
    [REQUEST_TYPE_CODES.BUSINESS_PAYMENT]: BusinessPaymentRequestForm,
    [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY]: BusinessAdvanceMoneyRequestForm,
    [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE]: BusinessAdvanceClearanceForm,
    [REQUEST_TYPE_CODES.PROMOTION]: PromotionRequestForm,
    [REQUEST_TYPE_CODES.TRANSFER]: TransferRequestForm,
    [REQUEST_TYPE_CODES.RESIGNATION]: ResignationRequestForm,
    [REQUEST_TYPE_CODES.INNOVATION]: InnovationProposalForm,
};

/**
 * Bảng ánh xạ Component chi tiết theo mã loại đề nghị
 */
export const REQUEST_DETAIL_REGISTRY = {
    [REQUEST_TYPE_CODES.PAYMENT]: PaymentDetail,
    [REQUEST_TYPE_CODES.ADVANCE_MONEY]: AdvanceMoneyDetail,
    [REQUEST_TYPE_CODES.LEAVE]: LeaveDetail,
    [REQUEST_TYPE_CODES.STATIONERY]: SupplyStationeryDetail,
    [REQUEST_TYPE_CODES.OVERTIME]: OverTimeRequestDetail,
    [REQUEST_TYPE_CODES.TASK_CONFIRM]: TaskConfirmDetail,
    [REQUEST_TYPE_CODES.RECRUITMENT]: RecruitmentDetail,
    [REQUEST_TYPE_CODES.MEETING_ROOM]: MeetingRoomRequestDetail,
    [REQUEST_TYPE_CODES.EXPRESS_DELIVERY]: ExpressDeliveryDetail,
    [REQUEST_TYPE_CODES.EQUIPMENT_REPAIR]: OfficeEquipmentRepairDetail,
    [REQUEST_TYPE_CODES.OFFICE_DOCUMENT]: OfficeDocumentDetail,
    [REQUEST_TYPE_CODES.OFFICE_EQUIPMENT]: OfficeEquipmentRequestDetail,
    [REQUEST_TYPE_CODES.DOCUMENT_EDIT]: DocumentEditDetail,
    [REQUEST_TYPE_CODES.ADVANCE_CLEARANCE]: AdvanceClearanceDetail,
    [REQUEST_TYPE_CODES.INVOICE]: InvoiceRequestDetail,
    [REQUEST_TYPE_CODES.UNION_PAYMENT]: UnionPaymentDetail,
    [REQUEST_TYPE_CODES.NOTARIZATION]: NotarizationRequestDetail,
    [REQUEST_TYPE_CODES.TRAINING]: TrainingRequestDetail,
    [REQUEST_TYPE_CODES.VEHICLE]: VehicleRequestDetail,
    [REQUEST_TYPE_CODES.ADMINISTRATIVE]: AdministrativeDetail,
    [REQUEST_TYPE_CODES.LUNCH_STOP]: LunchStopDetail,
    [REQUEST_TYPE_CODES.BUSINESS_PAYMENT]: BusinessPaymentDetail,
    [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY]: BusinessAdvanceMoneyDetail,
    [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE]: BusinessAdvanceClearanceDetail,
    [REQUEST_TYPE_CODES.PROMOTION]: PromotionDetail,
    [REQUEST_TYPE_CODES.TRANSFER]: TransferDetail,
    [REQUEST_TYPE_CODES.RESIGNATION]: ResignationDetail,
    [REQUEST_TYPE_CODES.INNOVATION]: InnovationProposalDetail,
};

/**
 * Helper lấy Form component theo ID (tự động fallback sang DynamicFormRenderer nếu chưa có form tĩnh)
 */
export const getRequestFormComponent = (requestTypeId) => {
    return REQUEST_FORM_REGISTRY[Number(requestTypeId)] || DynamicFormRenderer;
};

/**
 * Helper lấy Detail component theo ID (tự động fallback sang DynamicDetailViewer nếu chưa có view tĩnh)
 */
export const getRequestDetailComponent = (requestTypeId) => {
    return REQUEST_DETAIL_REGISTRY[Number(requestTypeId)] || DynamicDetailViewer;
};
