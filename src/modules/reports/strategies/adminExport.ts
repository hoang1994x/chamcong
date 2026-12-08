import * as path from 'path';
import * as ExcelJS from 'exceljs';
import {
  destinationPath,
  getStatusText,
  getLastApprovedAt,
  queryReportRequests,
  sendExcelFileResponse,
  ExportStrategyParams,
} from './reportHelpers';

/**
 * Xuất báo cáo văn phòng phẩm (Stationery)
 */
export const exportStationeryReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    supply_stationery: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data: any[] = [];
  filteredRequests.forEach((request: any) => {
    if (request.supplyStationeries && request.supplyStationeries.length > 0) {
      request.supplyStationeries.forEach((supply: any) => {
        data.push({
          createAt: request.createAt,
          requestName: request.requestName,
          requestor: request.requestor?.name || '',
          requestorDepartment: request.requestor?.department || '',
          productCode: supply.product_code || '',
          productName: supply.product_name || '',
          description: supply.description || '',
          quantity: supply.quantity || 0,
          unit: supply.unit || '',
          price: supply.price || 0,
          totalAmount: (supply.quantity || 0) * (supply.price || 0),
          status: request.status,
          user_employee_code: request.requestor?.employee_code || '',
          lastApprovedAt: getLastApprovedAt(request.approvers),
          isCompleted: request.isCompleted,
          completed_at: request.completed_at
            ? new Date(request.completed_at).toLocaleString('vi-VN')
            : '',
          completed_by: request.completer ? request.completer.name : '',
        });
      });
    }
  });

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const templatePath = path.join(
    destinationPath,
    'template/report/supply_stationery',
    'supply_stationery_report_template.xlsx',
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  const worksheet = workbook.getWorksheet(1)!;

  data.forEach((item, index) => {
    const row = worksheet.getRow(index + 2);
    row.getCell(1).value = item.createAt
      ? new Date(item.createAt).toLocaleString('vi-VN')
      : '';
    row.getCell(2).value = item.requestName || '';
    row.getCell(3).value = item.productCode || '';
    row.getCell(4).value = item.productName || '';
    row.getCell(5).value = item.description || '';
    row.getCell(6).value = item.quantity || 0;
    row.getCell(7).value = item.unit || '';
    row.getCell(8).value = item.price
      ? parseFloat(item.price).toLocaleString('vi-VN')
      : '';
    row.getCell(9).value = item.totalAmount
      ? parseFloat(item.totalAmount).toLocaleString('vi-VN')
      : '';
    row.getCell(10).value = getStatusText(item.status);
    row.getCell(11).value = item.requestor || '';
    row.getCell(12).value = item.user_employee_code || '';
    row.getCell(13).value = item.requestorDepartment || '';
    row.getCell(14).value = item.isCompleted || '';
    row.getCell(15).value = item.completed_at || '';
    row.getCell(16).value = item.completed_by || '';
    row.commit();
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/supply_stationery',
    'supply_stationery_report.xlsx',
  );
};

/**
 * Xuất báo cáo trang thiết bị văn phòng
 */
export const exportOfficeEquipmentReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    office_equipment_requests: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data: any[] = [];
  filteredRequests.forEach((request: any) => {
    if (
      request.officeEquipmentRequests &&
      request.officeEquipmentRequests.length > 0
    ) {
      request.officeEquipmentRequests.forEach((equipment: any) => {
        data.push({
          createAt: request.createAt,
          requestName: request.requestName,
          requestor: request.requestor?.name || '',
          requestorDepartment: request.requestor?.department || '',
          equipmentName: equipment.equipment_name || equipment.name || '',
          description: equipment.description || '',
          quantity: equipment.quantity || 0,
          unit: equipment.unit || '',
          reason: equipment.reason || '',
          status: request.status,
          user_employee_code: request.requestor?.employee_code || '',
          lastApprovedAt: getLastApprovedAt(request.approvers),
          isCompleted: request.isCompleted,
          completed_at: request.completed_at
            ? new Date(request.completed_at).toLocaleString('vi-VN')
            : '',
          completed_by: request.completer ? request.completer.name : '',
        });
      });
    }
  });

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const templatePath = path.join(
    destinationPath,
    'template/report/supply_stationery',
    'supply_stationery_report_template.xlsx',
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  const worksheet = workbook.getWorksheet(1)!;

  data.forEach((item, index) => {
    const row = worksheet.getRow(index + 2);
    row.getCell(1).value = item.createAt
      ? new Date(item.createAt).toLocaleString('vi-VN')
      : '';
    row.getCell(2).value = item.requestName || '';
    row.getCell(3).value = item.equipmentName || '';
    row.getCell(4).value = item.description || '';
    row.getCell(5).value = item.quantity || 0;
    row.getCell(6).value = item.unit || '';
    row.getCell(7).value = item.reason || '';
    row.getCell(8).value = getStatusText(item.status);
    row.getCell(9).value = item.requestor || '';
    row.getCell(10).value = item.user_employee_code || '';
    row.getCell(11).value = item.requestorDepartment || '';
    row.getCell(12).value = item.isCompleted || '';
    row.getCell(13).value = item.completed_at || '';
    row.getCell(14).value = item.completed_by || '';
    row.commit();
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/supply_office_equipment',
    'supply_office_equipment_report.xlsx',
  );
};

/**
 * Xuất báo cáo công tác văn thư
 */
export const exportOfficeDocumentReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    office_documents: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => ({
    createAt: request.createAt,
    requestName: request.requestName,
    documentType: request.officeDocumentRequest?.document_type || '',
    documentName: request.officeDocumentRequest?.document_name || '',
    issueDate: request.officeDocumentRequest?.issue_date || '',
    purpose: request.officeDocumentRequest?.purpose || '',
    approvedBy: request.officeDocumentRequest?.approved_by || '',
    sealType: request.officeDocumentRequest?.seal_type || '',
    otherRequirements: request.officeDocumentRequest?.other_requirements || '',
    status: request.status,
    requestor: request.requestor?.name || '',
    user_employee_code: request.requestor?.employee_code || '',
    requestorDepartment: request.requestor?.department || '',
    isCompleted: request.isCompleted,
    completedBy: request.completedBy?.name || '',
    lastApprovedAt: getLastApprovedAt(request.approvers),
    completed_at: request.completed_at
      ? new Date(request.completed_at).toLocaleString('vi-VN')
      : '',
    completed_by: request.completer ? request.completer.name : '',
  }));

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const templatePath = path.join(
    destinationPath,
    'template/report/office_document_request',
    'office_document_request_report_template.xlsx',
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  const worksheet = workbook.getWorksheet(1)!;

  data.forEach((item: any, index: number) => {
    const row = worksheet.getRow(index + 2);
    row.getCell(1).value = item.createAt
      ? new Date(item.createAt).toLocaleString('vi-VN')
      : '';
    row.getCell(2).value = item.requestName || '';
    row.getCell(3).value = item.documentType || '';
    row.getCell(4).value = item.documentName || '';
    row.getCell(5).value = item.issueDate
      ? new Date(item.issueDate).toLocaleDateString('vi-VN')
      : '';
    row.getCell(6).value = item.purpose || '';
    row.getCell(7).value = item.approvedBy || '';
    row.getCell(8).value = item.sealType || '';
    row.getCell(9).value = item.otherRequirements || '';
    row.getCell(10).value = getStatusText(item.status);
    row.getCell(11).value = item.requestor || '';
    row.getCell(12).value = item.user_employee_code || '';
    row.getCell(13).value = item.requestorDepartment || '';
    row.getCell(14).value = item.isCompleted || '';
    row.getCell(15).value = item.completed_at || '';
    row.getCell(16).value = item.completed_by || '';
    row.commit();
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/office_document_request',
    'office_document_request_report.xlsx',
  );
};

/**
 * Xuất báo cáo phòng họp
 */
export const exportMeetingRoomReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    meeting_room_requests: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => ({
    createAt: request.createAt
      ? new Date(request.createAt).toLocaleString('vi-VN')
      : '',
    lastApprovedAt: getLastApprovedAt(request.approvers),
    user_employee_code: request.requestor?.employee_code || '',
    requestor: request.requestor?.name || '',
    requestorDepartment: request.requestor?.department || '',
    requestName: request.requestName,
    usage_date: request.meetingRoomRequest?.usage_date || '',
    start_time: request.meetingRoomRequest?.start_time || '',
    end_time: request.meetingRoomRequest?.end_time || '',
    location: request.meetingRoomRequest?.location || '',
    room_name: request.meetingRoomRequest?.room_name || '',
    purpose: request.meetingRoomRequest?.purpose || '',
    participant_count: request.meetingRoomRequest?.participant_count || '',
    equipment_requirements:
      request.meetingRoomRequest?.equipment_requirements || '',
    additional_notes: request.meetingRoomRequest?.additional_notes || '',
    description: request.description || '',
    status: request.status,
    isCompleted: request.isCompleted,
    completed_at: request.completed_at
      ? new Date(request.completed_at).toLocaleString('vi-VN')
      : '',
    completed_by: request.completer ? request.completer.name : '',
  }));

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const templatePath = path.join(
    destinationPath,
    'template/report/express_delivery',
    'express_delivery_report_template.xlsx',
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  const worksheet = workbook.getWorksheet(1)!;

  data.forEach((item: any, index: number) => {
    const row = worksheet.getRow(index + 2);
    row.getCell(1).value = item.createAt;
    row.commit();
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/express_delivery',
    'express_delivery_report.xlsx',
  );
};

/**
 * Xuất báo cáo sao y công chứng
 */
export const exportNotarizationReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    notarization_requests: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => ({
    createAt: request.createAt
      ? new Date(request.createAt).toLocaleString('vi-VN')
      : '',
    lastApprovedAt: getLastApprovedAt(request.approvers),
    user_employee_code: request.requestor?.employee_code || '',
    requestor: request.requestor?.name || '',
    requestorDepartment: request.requestor?.department || '',
    requestName: request.requestName,
    document_type: request.notarizationRequest?.document_type || '',
    document_name: request.notarizationRequest?.document_name || '',
    copies: request.notarizationRequest?.copies || '',
    required_time: request.notarizationRequest?.required_time || '',
    purpose: request.notarizationRequest?.purpose || '',
    official_number: request.notarizationRequest?.official_number || '',
    other_requirements: request.notarizationRequest?.other_requirements || '',
    description: request.description || '',
    status: request.status,
    isCompleted: request.isCompleted,
    completed_at: request.completed_at
      ? new Date(request.completed_at).toLocaleString('vi-VN')
      : '',
    completed_by: request.completer ? request.completer.name : '',
  }));

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const templatePath = path.join(
    destinationPath,
    'template/report/express_delivery',
    'express_delivery_report_template.xlsx',
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  const worksheet = workbook.getWorksheet(1)!;

  data.forEach((item: any, index: number) => {
    const row = worksheet.getRow(index + 2);
    row.getCell(1).value = item.createAt;
    row.commit();
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/express_delivery',
    'express_delivery_report.xlsx',
  );
};

/**
 * Xuất báo cáo sửa chữa thiết bị
 */
export const exportEquipmentRepairReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    office_equipment_repair: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => ({
    createAt: request.createAt
      ? new Date(request.createAt).toLocaleString('vi-VN')
      : '',
    lastApprovedAt: getLastApprovedAt(request.approvers),
    user_employee_code: request.requestor?.employee_code || '',
    requestor: request.requestor?.name || '',
    requestorDepartment: request.requestor?.department || '',
    requestName: request.requestName,
    asset_name: request.officeEquipmentRepair?.asset_name || '',
    damage_description: request.officeEquipmentRepair?.damage_description || '',
    damage_location: request.officeEquipmentRepair?.damage_location || '',
    urgency_level: request.officeEquipmentRepair?.urgency_level || '',
    detected_at: request.officeEquipmentRepair?.detected_at || '',
    requester_phone: request.officeEquipmentRepair?.requester_phone || '',
    proposed_solution: request.officeEquipmentRepair?.proposed_solution || '',
    description: request.description || '',
    status: request.status,
    isCompleted: request.isCompleted,
    completed_at: request.completed_at
      ? new Date(request.completed_at).toLocaleString('vi-VN')
      : '',
    completed_by: request.completer ? request.completer.name : '',
  }));

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const templatePath = path.join(
    destinationPath,
    'template/report/express_delivery',
    'express_delivery_report_template.xlsx',
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  const worksheet = workbook.getWorksheet(1)!;

  data.forEach((item: any, index: number) => {
    const row = worksheet.getRow(index + 2);
    row.getCell(1).value = item.createAt;
    row.commit();
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/express_delivery',
    'express_delivery_report.xlsx',
  );
};

/**
 * Xuất báo cáo hành chính khác
 */
export const exportAdministrativeReport = async ({
  where,
  status,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    administrative_requests: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => ({
    createAt: request.createAt
      ? new Date(request.createAt).toLocaleString('vi-VN')
      : '',
    lastApprovedAt: getLastApprovedAt(request.approvers),
    user_employee_code: request.requestor?.employee_code || '',
    requestor: request.requestor?.name || '',
    requestorDepartment: request.requestor?.department || '',
    requestName: request.requestName,
    purpose: request.administrativeRequest?.purpose || '',
    detailed_content: request.administrativeRequest?.detailed_content || '',
    completion_time: request.administrativeRequest?.completion_time || '',
    description: request.description || '',
    status: request.status,
    isCompleted: request.isCompleted,
    completed_at: request.completed_at
      ? new Date(request.completed_at).toLocaleString('vi-VN')
      : '',
    completed_by: request.completer ? request.completer.name : '',
  }));

  return res.status(200).send({ result: data });
};

/**
 * Xuất báo cáo đặt xe
 */
export const exportVehicleReport = async ({
  where,
  status,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    vehicle_requests: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => ({
    createAt: request.createAt
      ? new Date(request.createAt).toLocaleString('vi-VN')
      : '',
    lastApprovedAt: getLastApprovedAt(request.approvers),
    user_employee_code: request.requestor?.employee_code || '',
    requestor: request.requestor?.name || '',
    requestorDepartment: request.requestor?.department || '',
    requestName: request.requestName,
    reason: request.vehicleRequest?.reason || '',
    route: request.vehicleRequest?.route || '',
    estimated_km: request.vehicleRequest?.estimated_km || '',
    pickup_location: request.vehicleRequest?.pickup_location || '',
    dropoff_location: request.vehicleRequest?.dropoff_location || '',
    departure_time: request.vehicleRequest?.departure_time || '',
    return_time: request.vehicleRequest?.return_time || '',
    driver_option: request.vehicleRequest?.driver_option || '',
    participant_count: request.vehicleRequest?.participant_count || '',
    description: request.description || '',
    status: request.status,
    isCompleted: request.isCompleted,
    completed_at: request.completed_at
      ? new Date(request.completed_at).toLocaleString('vi-VN')
      : '',
    completed_by: request.completer ? request.completer.name : '',
  }));

  return res.status(200).send({ result: data });
};
