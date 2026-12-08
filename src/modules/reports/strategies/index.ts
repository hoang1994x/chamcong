import { REQUEST_TYPE_CODES } from '../../../constants/requestTypes.constants';
import {
  exportPaymentReport,
  exportAdvanceMoneyReport,
} from './accountingExport';
import { exportLeaveReport, exportOvertimeReport } from './hrExport';
import {
  exportStationeryReport,
  exportOfficeEquipmentReport,
  exportOfficeDocumentReport,
  exportMeetingRoomReport,
  exportNotarizationReport,
  exportEquipmentRepairReport,
  exportAdministrativeReport,
  exportVehicleReport,
} from './adminExport';
import { exportGenericReport } from './genericExport';
import { ExportStrategyParams } from './reportHelpers';

/**
 * Bảng ánh xạ hàm xuất báo cáo theo mã loại đề nghị
 */
export const EXPORT_STRATEGIES: Record<
  number,
  (params: ExportStrategyParams) => Promise<any>
> = {
  [REQUEST_TYPE_CODES.PAYMENT]: exportPaymentReport,
  [REQUEST_TYPE_CODES.ADVANCE_MONEY]: exportAdvanceMoneyReport,
  [REQUEST_TYPE_CODES.LEAVE]: exportLeaveReport,
  [REQUEST_TYPE_CODES.STATIONERY]: exportStationeryReport,
  [REQUEST_TYPE_CODES.OVERTIME]: exportOvertimeReport,
  [REQUEST_TYPE_CODES.OFFICE_DOCUMENT]: exportOfficeDocumentReport,
  [REQUEST_TYPE_CODES.MEETING_ROOM]: exportMeetingRoomReport,
  [REQUEST_TYPE_CODES.OFFICE_EQUIPMENT]: exportOfficeEquipmentReport,
  [REQUEST_TYPE_CODES.NOTARIZATION]: exportNotarizationReport,
  [REQUEST_TYPE_CODES.EQUIPMENT_REPAIR]: exportEquipmentRepairReport,
  [REQUEST_TYPE_CODES.ADMINISTRATIVE]: exportAdministrativeReport,
  [REQUEST_TYPE_CODES.VEHICLE]: exportVehicleReport,
};

/**
 * Điều phối xử lý xuất báo cáo, tự động fallback sang exportGenericReport cho các loại mới từ DB
 */
export const handleExportReport = async ({
  requestTypeId,
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams & { requestTypeId: number }) => {
  const strategy =
    EXPORT_STRATEGIES[Number(requestTypeId)] || exportGenericReport;
  return await strategy({ where, status, isExportJson, res });
};
