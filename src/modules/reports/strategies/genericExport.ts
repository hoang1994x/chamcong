import * as ExcelJS from 'exceljs';
import {
  getStatusText,
  getLastApprovedAt,
  queryReportRequests,
  sendExcelFileResponse,
  ExportStrategyParams,
} from './reportHelpers';

/**
 * Xuất báo cáo động thông minh cho các loại đề xuất mới từ DB hoặc chưa có template riêng
 */
export const exportGenericReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where);

  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => {
    let parsedFormData: Record<string, any> = {};
    if (request.form_data) {
      parsedFormData =
        typeof request.form_data === 'string'
          ? JSON.parse(request.form_data)
          : request.form_data;
    }

    const approvers: Record<string, string> = {};
    for (let step = 1; step <= 4; step++) {
      const approver = request.approvers?.find((a: any) => a.step === step);
      approvers[`approver${step}Name`] = approver?.approver?.name || '';
      approvers[`approver${step}Status`] = approver?.status || '';
    }

    return {
      createAt: request.createAt,
      requestName: request.requestName,
      status: request.status,
      statusText: getStatusText(request.status),
      requestor: request.requestor?.name || '',
      user_employee_code: request.requestor?.employee_code || '',
      requestorDepartment: request.requestor?.department || '',
      lastApprovedAt: getLastApprovedAt(request.approvers),
      description: request.description || '',
      ...approvers,
      ...parsedFormData,
    };
  });

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Báo cáo');

  const dynamicKeys = new Set<string>();
  data.forEach((item: any) => {
    Object.keys(item).forEach((k) => {
      if (
        ![
          'createAt',
          'requestName',
          'status',
          'statusText',
          'requestor',
          'user_employee_code',
          'requestorDepartment',
          'lastApprovedAt',
          'description',
          'approver1Name',
          'approver1Status',
          'approver2Name',
          'approver2Status',
          'approver3Name',
          'approver3Status',
          'approver4Name',
          'approver4Status',
        ].includes(k)
      ) {
        dynamicKeys.add(k);
      }
    });
  });

  const columns: Partial<ExcelJS.Column>[] = [
    { header: 'Thời gian', key: 'createAt', width: 22 },
    { header: 'Tên yêu cầu', key: 'requestName', width: 35 },
    { header: 'Người tạo', key: 'requestor', width: 22 },
    { header: 'Mã NV', key: 'user_employee_code', width: 14 },
    { header: 'Phòng ban', key: 'requestorDepartment', width: 22 },
    { header: 'Trạng thái', key: 'statusText', width: 16 },
    { header: 'Duyệt lần cuối', key: 'lastApprovedAt', width: 22 },
    { header: 'Ghi chú/Mô tả', key: 'description', width: 30 },
  ];

  dynamicKeys.forEach((key) => {
    columns.push({ header: key, key: key, width: 22 });
  });

  worksheet.columns = columns;

  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

  data.forEach((item: any) => {
    const rowValues = {
      ...item,
      createAt: item.createAt
        ? new Date(item.createAt).toLocaleString('vi-VN')
        : '',
    };
    worksheet.addRow(rowValues);
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/generic',
    `report_request_type_${where.requestType_id || 'data'}.xlsx`,
  );
};
