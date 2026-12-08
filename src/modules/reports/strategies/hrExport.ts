import * as path from 'path';
import * as ExcelJS from 'exceljs';
import {
  destinationPath,
  getStatusText,
  queryReportRequests,
  sendExcelFileResponse,
  ExportStrategyParams,
} from './reportHelpers';

/**
 * Xuất báo cáo nghỉ phép
 */
export const exportLeaveReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    leave_registrations: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => ({
    createAt: request.createAt,
    requestName: request.requestName,
    startTime: request.leaveRegistration?.start_time || null,
    endTime: request.leaveRegistration?.end_time || null,
    leaveHours: request.leaveRegistration?.hours || null,
    requestor: request.requestor?.name || null,
    requestorDepartment: request.requestor?.department || null,
    reason: request.leaveRegistration?.reason || null,
    description: request.description || '',
    status: request.status,
    user_employee_code: request.requestor?.employee_code || null,
    requestor_position: request.requestor?.position || null,
  }));

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const templatePath = path.join(
    destinationPath,
    'template/report/leave_request',
    'leave_request_report_template.xlsx',
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  const worksheet = workbook.getWorksheet(1)!;

  data.forEach((item: any, index: number) => {
    const row = worksheet.getRow(index + 2);
    row.getCell(1).value = item.user_employee_code || '';
    row.getCell(2).value = item.requestor || '';
    row.getCell(3).value = item.requestor_position || '';
    row.getCell(4).value = item.requestorDepartment || '';
    row.getCell(5).value = item.startTime
      ? new Date(item.startTime).toLocaleString('vi-VN')
      : '';
    row.getCell(6).value = item.endTime
      ? new Date(item.endTime).toLocaleString('vi-VN')
      : '';
    row.getCell(7).value = item.leaveHours || '';
    row.getCell(8).value = item.reason || '';
    row.getCell(9).value = item.description || '';
    row.getCell(10).value = getStatusText(item.status);
    row.commit();
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/leave_request',
    'leave_request_report.xlsx',
  );
};

/**
 * Xuất báo cáo làm thêm giờ (Overtime)
 */
export const exportOvertimeReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    overtime_registrations: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => ({
    createAt: request.createAt,
    requestName: request.requestName,
    startTime: request.overtimeRegistration?.start_time || null,
    endTime: request.overtimeRegistration?.end_time || null,
    overtimeHours: request.overtimeRegistration?.hours || null,
    workContent: request.overtimeRegistration?.reason || '',
    description: request.description || '',
    status: request.status,
    requestor: request.requestor?.name || '',
    requestorDepartment: request.requestor?.department || '',
    user_employee_code: request.requestor?.employee_code || null,
    requestor_position: request.requestor?.position || null,
  }));

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const templatePath = path.join(
    destinationPath,
    'template/report/overtime_request',
    'overtime_request_report_template.xlsx',
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  const worksheet = workbook.getWorksheet(1)!;

  data.forEach((item: any, index: number) => {
    const row = worksheet.getRow(index + 2);
    row.getCell(1).value = item.user_employee_code || '';
    row.getCell(2).value = item.requestor || '';
    row.getCell(3).value = item.requestor_position || '';
    row.getCell(4).value = item.requestorDepartment || '';
    row.getCell(5).value = item.startTime
      ? new Date(item.startTime).toLocaleString('vi-VN')
      : '';
    row.getCell(6).value = item.endTime
      ? new Date(item.endTime).toLocaleString('vi-VN')
      : '';
    row.getCell(7).value = item.overtimeHours || '';
    row.getCell(8).value = item.workContent || '';
    row.getCell(9).value = item.description || '';
    row.getCell(10).value = getStatusText(item.status);
    row.commit();
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/overtime_request',
    'overtime_request_report.xlsx',
  );
};
