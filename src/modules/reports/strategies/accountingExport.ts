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
 * Xuất báo cáo đề nghị thanh toán
 */
export const exportPaymentReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    payment_request: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => {
    const approvers: Record<string, string> = {};
    for (let step = 1; step <= 4; step++) {
      const approver = request.approvers?.find((a: any) => a.step === step);
      approvers[`approver${step}Name`] = approver?.approver?.name || '';
      approvers[`approver${step}Status`] = approver?.status || '';
    }

    return {
      createAt: request.createAt,
      requestName: request.requestName,
      paymentType: request.paymentRequest?.payment_type || null,
      paymentContent: request.paymentRequest?.payment_content || null,
      payTo: request.paymentRequest?.pay_to || null,
      amount: request.paymentRequest?.amount || null,
      dueDate: request.paymentRequest?.due_date || null,
      bankName: request.paymentRequest?.bank_name || null,
      bankAccountNumber: request.paymentRequest?.bank_account_number || null,
      beneficiaryName: request.paymentRequest?.beneficiary_name || null,
      status: request.status,
      requestor: request.requestor?.name || null,
      requestorDepartment: request.requestor?.department || null,
      ...approvers,
    };
  });

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const templatePath = path.join(
    destinationPath,
    'template/report/payment_request',
    'payment_request_report_template.xlsx',
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  const worksheet = workbook.getWorksheet(1)!;

  data.forEach((item: any, index: number) => {
    const row = worksheet.getRow(index + 2);
    const basicCells = [
      item.createAt ? new Date(item.createAt).toLocaleString('vi-VN') : '',
      item.requestName || '',
      item.paymentType === 'invoice'
        ? 'Có hóa đơn'
        : item.paymentType === 'no_invoice'
          ? 'Không hóa đơn'
          : item.paymentType || '',
      item.paymentContent || '',
      item.payTo || '',
      item.amount ? parseFloat(item.amount).toLocaleString('vi-VN') : '',
      item.dueDate ? new Date(item.dueDate).toLocaleDateString('vi-VN') : '',
      item.bankName || '',
      item.bankAccountNumber || '',
      item.beneficiaryName || '',
      getStatusText(item.status),
      item.requestor || '',
      item.requestorDepartment || '',
    ];

    basicCells.forEach((value, colIndex) => {
      row.getCell(colIndex + 1).value = value;
    });

    for (let step = 1; step <= 4; step++) {
      const nameCol = 12 + step * 2;
      const statusCol = nameCol + 1;
      row.getCell(nameCol).value = item[`approver${step}Name`] || '';
      row.getCell(statusCol).value = getStatusText(
        item[`approver${step}Status`],
      );
    }
    row.commit();
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/payment_request',
    'payment_request_report.xlsx',
  );
};

/**
 * Xuất báo cáo đề nghị tạm ứng tiền
 */
export const exportAdvanceMoneyReport = async ({
  where,
  status,
  isExportJson,
  res,
}: ExportStrategyParams) => {
  const requests = await queryReportRequests(where, {
    advance_money_requests: true,
  });
  let filteredRequests = requests;
  if (status !== 'all') {
    filteredRequests = requests.filter((r: any) => r.status === status);
  }

  const data = filteredRequests.map((request: any) => {
    const approvers: Record<string, string> = {};
    for (let step = 1; step <= 4; step++) {
      const approver = request.approvers?.find((a: any) => a.step === step);
      approvers[`approver${step}Name`] = approver?.approver?.name || '';
      approvers[`approver${step}Status`] = approver?.status || '';
    }

    return {
      createAt: request.createAt,
      requestName: request.requestName,
      advanceType: request.advanceMoneyRequest?.advance_type || null,
      advanceContent: request.advanceMoneyRequest?.advance_content || null,
      payTo: request.advanceMoneyRequest?.pay_to || null,
      amount: request.advanceMoneyRequest?.amount || null,
      paymentMethod: request.advanceMoneyRequest?.payment_method || null,
      bankName: request.advanceMoneyRequest?.bank_name || null,
      bankAccountNumber:
        request.advanceMoneyRequest?.bank_account_number || null,
      beneficiaryName: request.advanceMoneyRequest?.beneficiary_name || null,
      status: request.status,
      requestor: request.requestor?.name || null,
      requestorDepartment: request.requestor?.department || null,
      ...approvers,
    };
  });

  if (isExportJson) {
    return res.status(200).send({ result: data });
  }

  const templatePath = path.join(
    destinationPath,
    'template/report/advance_request',
    'advance_request_report_template.xlsx',
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  const worksheet = workbook.getWorksheet(1)!;

  data.forEach((item: any, index: number) => {
    const row = worksheet.getRow(index + 2);
    const basicCells = [
      item.createAt ? new Date(item.createAt).toLocaleString('vi-VN') : '',
      item.requestName || '',
      item.advanceContent || '',
      item.payTo || '',
      item.amount ? parseFloat(item.amount).toLocaleString('vi-VN') : '',
      item.paymentMethod === 'cash'
        ? 'Tiền mặt'
        : item.paymentMethod === 'transfer'
          ? 'Chuyển khoản'
          : item.paymentMethod || '',
      item.bankName || '',
      item.bankAccountNumber || '',
      item.beneficiaryName || '',
      getStatusText(item.status),
      item.requestor || '',
      item.requestorDepartment || '',
    ];

    basicCells.forEach((value, colIndex) => {
      row.getCell(colIndex + 1).value = value;
    });

    for (let step = 1; step <= 4; step++) {
      const nameCol = 11 + step * 2;
      const statusCol = nameCol + 1;
      row.getCell(nameCol).value = item[`approver${step}Name`] || '';
      row.getCell(statusCol).value = getStatusText(
        item[`approver${step}Status`],
      );
    }
    row.commit();
  });

  return await sendExcelFileResponse(
    res,
    workbook,
    'output/report/advance_request',
    'advance_request_report.xlsx',
  );
};
