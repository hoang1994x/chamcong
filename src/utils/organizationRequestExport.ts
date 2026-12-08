import { prismaClient } from '../database/prisma/prisma.service';
import { formatPrismaRequest } from '../modules/requests/requests.service';
import { REQUEST_TYPE_CODES } from '../constants/requestTypes.constants';

const PAYMENT_REQUEST_EXPORT_CONFIG: Record<number, any> = {
  [REQUEST_TYPE_CODES.PAYMENT]: {
    template: 'payment_request/Mau05TT.docx',
  },
  [REQUEST_TYPE_CODES.UNION_PAYMENT]: {
    template: 'payment_request/Mau05TT.docx',
  },
  [REQUEST_TYPE_CODES.BUSINESS_PAYMENT]: {
    template: 'payment_request/Mau05TT.docx',
  },
};

const ADVANCE_MONEY_EXPORT_CONFIG: Record<number, any> = {
  [REQUEST_TYPE_CODES.ADVANCE_MONEY]: {
    template: 'advance_money/Mau03TT.docx',
    detailAlias: 'advanceMoneyRequest',
    detailKey: 'advance_request',
  },
  [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY]: {
    template: 'advance_money/Mau03TT.docx',
    detailAlias: 'businessAdvanceMoneyRequest',
    detailKey: 'business_advance_money_request',
  },
};

const ADVANCE_CLEARANCE_EXPORT_CONFIG: Record<number, any> = {
  [REQUEST_TYPE_CODES.ADVANCE_CLEARANCE]: {
    template: 'advance_clearance/Mau04TT.docx',
    detailAlias: 'advanceClearance',
    detailKey: 'advance_clearance_request',
    detailAliases: ['advanceClearanceRequest'],
  },
  [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE]: {
    template: 'advance_clearance/Mau04TT.docx',
    detailAlias: 'businessAdvanceClearance',
    detailKey: 'business_advance_clearance_request',
    detailAliases: ['businessAdvanceClearanceRequest'],
  },
};

const GENERAL_REQUEST_EXPORT_CONFIG: Record<number, any> = {
  [REQUEST_TYPE_CODES.LEAVE]: {
    template: 'leave_request/BMTC08.docx',
    detailAlias: 'leaveRegistration',
    detailKey: 'leave_registration',
  },
  [REQUEST_TYPE_CODES.RECRUITMENT]: {
    template: 'recruitment/BMTD01TC.docx',
    detailAlias: 'recruitmentRequest',
    detailKey: 'recruitment_request',
  },
  [REQUEST_TYPE_CODES.EXPRESS_DELIVERY]: {
    template: 'express_delivery/BMGH001.docx',
    detailAlias: 'expressDeliveryRequest',
    detailKey: 'express_delivery_request',
  },
  [REQUEST_TYPE_CODES.TRAINING]: {
    template: 'training_request/BMNS016.04.docx',
    detailAlias: 'trainingRequest',
    detailKey: 'training_request',
  },
};

const ORGANIZATION_EXPORT_CONFIG: Record<number, any> = {
  [REQUEST_TYPE_CODES.PROMOTION]: {
    template: 'promotion_request/BMTC02.docx',
    detailAlias: 'promotionRequest',
    detailKey: 'promotion_request',
  },
  [REQUEST_TYPE_CODES.TRANSFER]: {
    template: 'transfer_request/BMTC01.docx',
    detailAlias: 'transferRequest',
    detailKey: 'transfer_request',
  },
  [REQUEST_TYPE_CODES.RESIGNATION]: {
    template: 'resignation_request/BMTC07.docx',
    detailAlias: 'resignationRequest',
    detailKey: 'resignation_request',
  },
};

const REQUEST_EXPORT_CONFIG: Record<number, any> = {
  ...PAYMENT_REQUEST_EXPORT_CONFIG,
  ...ADVANCE_MONEY_EXPORT_CONFIG,
  ...ADVANCE_CLEARANCE_EXPORT_CONFIG,
  ...GENERAL_REQUEST_EXPORT_CONFIG,
  ...ORGANIZATION_EXPORT_CONFIG,
};

const toPlain = (value: any): any => {
  if (!value) return value;
  return typeof value.get === 'function' ? value.get({ plain: true }) : value;
};

const valueOf = (...values: any[]): any => {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
};

const normalizeParticipantText = (value: any): string => {
  if (value === undefined || value === null) return '';
  return String(value).trim();
};

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const replaceSplitPlaceholder = (
  xml: string,
  placeholder: string,
  replacement: string,
): string => {
  const betweenXmlTags = '(?:<[^>]+>)*';
  const pattern = new RegExp(
    placeholder.split('').map(escapeRegExp).join(betweenXmlTags),
    'g',
  );
  return xml.replace(pattern, replacement);
};

const getWordText = (xml: string): string => xml.replace(/<[^>]+>/g, '');

const hasParticipantCodePlaceholder = (row: string): boolean =>
  /\{employee_code_\d+\}/.test(getWordText(row));

export const prepareTrainingParticipantTable = (zip: any): boolean => {
  const documentFile = zip.file('word/document.xml');
  if (!documentFile) return false;

  const documentXml = documentFile.asText();
  const tables = [...documentXml.matchAll(/<w:tbl(?=[\s>])[\s\S]*?<\/w:tbl>/g)];
  const participantTable = tables.find((table: any) =>
    /\{employee_code_\d+\}/.test(getWordText(table[0])),
  );
  if (!participantTable) return false;

  const tableXml = participantTable[0];
  const rows = [...tableXml.matchAll(/<w:tr(?=[\s>])[\s\S]*?<\/w:tr>/g)];
  const participantRows = rows.filter((row: any) =>
    hasParticipantCodePlaceholder(row[0]),
  );
  if (participantRows.length === 0) return false;

  let dynamicRow = participantRows[0][0];
  dynamicRow = dynamicRow.replace(
    /(<w:t(?:\s[^>]*)?>)1(<\/w:t>)/,
    '$1{#participants}{participant_no}$2',
  );
  dynamicRow = replaceSplitPlaceholder(
    dynamicRow,
    '{employee_code_1}',
    '{employee_code}',
  );
  dynamicRow = replaceSplitPlaceholder(
    dynamicRow,
    '{employee_name_1}',
    '{employee_name}',
  );
  dynamicRow = replaceSplitPlaceholder(
    dynamicRow,
    '{employee_department_1}',
    '{employee_department}',
  );
  dynamicRow = replaceSplitPlaceholder(
    dynamicRow,
    '{employee_position_1}',
    '{employee_position}',
  );
  dynamicRow = replaceSplitPlaceholder(
    dynamicRow,
    '{employee_phone_number_1}',
    '{employee_phone_number}',
  );
  dynamicRow = replaceSplitPlaceholder(
    dynamicRow,
    '{employee_email_1}',
    '{employee_email}{/participants}',
  );

  const convertedTable = tableXml.replace(
    /<w:tr(?=[\s>])[\s\S]*?<\/w:tr>/g,
    (row: string) => {
      if (!hasParticipantCodePlaceholder(row)) return row;
      return row === participantRows[0][0] ? dynamicRow : '';
    },
  );

  zip.file('word/document.xml', documentXml.replace(tableXml, convertedTable));
  return true;
};

const normalizeRequestTypeId = (value: any): number | null => {
  if (value === undefined || value === null || value === '') return null;
  const requestTypeId = Number(value);
  return Number.isNaN(requestTypeId) ? null : requestTypeId;
};

export const getRequestTypeId = (request: any): number | null => {
  const plainRequest = toPlain(request) || {};
  const requestType = toPlain(plainRequest.requestType) || {};
  const candidates = [
    plainRequest.requestType_id,
    plainRequest.request_type_id,
    plainRequest.requestTypeId,
    plainRequest.request_type,
    requestType.id,
    requestType.requestType_id,
    requestType.request_type_id,
  ];

  for (const candidate of candidates) {
    const requestTypeId = normalizeRequestTypeId(candidate);
    if (requestTypeId !== null) return requestTypeId;
  }

  return null;
};

const formatDate = (value: any): string => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

const formatDateTime = (value: any): string => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const dateText = formatDate(date);
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = date.getSeconds();
  if (hours === 0 && minutes === 0 && seconds === 0) return dateText;
  return `${dateText} ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
};

const parseNumericValue = (value: any): number => {
  if (value === undefined || value === null || value === '') return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const raw = String(value).trim();
  if (!raw) return 0;
  const normalized = raw.replace(/[^\d,.-]/g, '');
  const dotCount = (normalized.match(/\./g) || []).length;
  const commaCount = (normalized.match(/,/g) || []).length;

  if (dotCount > 0 && commaCount > 0) {
    const lastDot = normalized.lastIndexOf('.');
    const lastComma = normalized.lastIndexOf(',');
    const valueText =
      lastComma > lastDot
        ? normalized.replace(/\./g, '').replace(',', '.')
        : normalized.replace(/,/g, '');
    const parsed = Number(valueText);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  if (dotCount > 1) {
    const parsed = Number(normalized.replace(/\./g, ''));
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  if (commaCount > 1) {
    const parsed = Number(normalized.replace(/,/g, ''));
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  if (commaCount === 1) {
    const [integerPart, decimalPart] = normalized.split(',');
    const valueText =
      decimalPart.length === 3 && integerPart
        ? `${integerPart}${decimalPart}`
        : `${integerPart}.${decimalPart}`;
    const parsed = Number(valueText);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  if (dotCount === 1) {
    const [integerPart, decimalPart] = normalized.split('.');
    const valueText =
      decimalPart.length === 3 && integerPart
        ? `${integerPart}${decimalPart}`
        : normalized;
    const parsed = Number(valueText);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  const parsed = Number(normalized);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const formatAmount = (value: any): string => {
  if (value === undefined || value === null || value === '') return '';
  const number = parseNumericValue(value);
  if (Number.isNaN(number)) return String(value);
  return new Intl.NumberFormat('vi-VN').format(number);
};

const splitDate = (value: any) => {
  const formatted = formatDate(value);
  const [day = '', month = '', year = ''] = formatted.split('/');
  return { day, month, year, formatted };
};

const VIETNAMESE_DIGITS = [
  'không',
  'một',
  'hai',
  'ba',
  'bốn',
  'năm',
  'sáu',
  'bảy',
  'tám',
  'chín',
];

const VIETNAMESE_NUMBER_UNITS = [
  '',
  'nghìn',
  'triệu',
  'tỷ',
  'nghìn tỷ',
  'triệu tỷ',
];

const capitalizeFirst = (value: string): string =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : '';

const readVietnameseTriple = (value: number, readFull: boolean): string => {
  const hundred = Math.floor(value / 100);
  const ten = Math.floor((value % 100) / 10);
  const unit = value % 10;
  const words: string[] = [];

  if (hundred > 0 || readFull) {
    words.push(VIETNAMESE_DIGITS[hundred], 'trăm');
  }

  if (ten > 1) {
    words.push(VIETNAMESE_DIGITS[ten], 'mươi');
    if (unit === 1) words.push('mốt');
    else if (unit === 5) words.push('lăm');
    else if (unit > 0) words.push(VIETNAMESE_DIGITS[unit]);
  } else if (ten === 1) {
    words.push('mười');
    if (unit === 5) words.push('lăm');
    else if (unit > 0) words.push(VIETNAMESE_DIGITS[unit]);
  } else if (unit > 0) {
    if (hundred > 0 || readFull) words.push('lẻ');
    words.push(VIETNAMESE_DIGITS[unit]);
  }

  return words.join(' ');
};

const numberToVietnameseCurrency = (value: any): string => {
  const number = parseNumericValue(value);
  if (Number.isNaN(number)) return '';

  const isNegative = number < 0;
  let integerPart = Math.floor(Math.abs(number));
  if (integerPart === 0) return 'Không đồng';

  const groups: number[] = [];
  while (integerPart > 0) {
    groups.push(integerPart % 1000);
    integerPart = Math.floor(integerPart / 1000);
  }

  const words: string[] = [];
  for (let index = groups.length - 1; index >= 0; index -= 1) {
    const group = groups[index];
    if (!group) continue;

    const readFull = index < groups.length - 1;
    words.push(readVietnameseTriple(group, readFull));
    if (VIETNAMESE_NUMBER_UNITS[index]) {
      words.push(VIETNAMESE_NUMBER_UNITS[index]);
    }
  }

  const result = `${isNegative ? 'âm ' : ''}${words.join(' ')} đồng`;
  return capitalizeFirst(result.replace(/\s+/g, ' ').trim());
};

const formatAttachments = (attachments: any): string => {
  if (!attachments) return '';
  if (typeof attachments === 'string') return attachments;
  if (!Array.isArray(attachments)) return '';
  return attachments
    .map((attachment) => {
      const item = toPlain(attachment) || {};
      return valueOf(item.file_name, item.name);
    })
    .filter(Boolean)
    .join('\n');
};

const getPaymentDetail = (request: any): any => {
  const plainRequest = toPlain(request) || {};
  return (
    toPlain(plainRequest.paymentRequest) ||
    toPlain(plainRequest.paymentRegistration) ||
    toPlain(plainRequest.payment_request) ||
    toPlain(plainRequest.unionPaymentRequest) ||
    toPlain(plainRequest.union_payment_request) ||
    toPlain(plainRequest.businessPaymentRequest) ||
    toPlain(plainRequest.businessPaymentRegistration) ||
    toPlain(plainRequest.business_payment_request) ||
    {}
  );
};

const getApproverNameByStep = (request: any, step: number): string => {
  const plainRequest = toPlain(request) || {};
  const approver = (plainRequest.approvers || []).find(
    (item: any) => Number(item.step) === step,
  );
  return valueOf(toPlain(approver)?.approver?.name);
};

const getRequestDetail = (request: any, requestTypeId: number | null): any => {
  const config =
    requestTypeId !== null ? REQUEST_EXPORT_CONFIG[requestTypeId] : null;
  if (!config || !request) return {};
  const plainRequest = toPlain(request);
  const detailKeys = [
    config.detailAlias,
    config.detailKey,
    ...(config.detailAliases || []),
  ].filter(Boolean);

  for (const key of detailKeys) {
    const detailRecord = plainRequest?.[key];
    if (detailRecord) {
      return toPlain(detailRecord)?.details || toPlain(detailRecord) || {};
    }
  }

  return toPlain(plainRequest?.details) || {};
};

const buildBaseData = (request: any, detail: any) => {
  const plainRequest = toPlain(request) || {};
  const requestor = toPlain(plainRequest.requestor) || {};
  const createdDate = splitDate(plainRequest.createAt || detail.date);
  return {
    request_name: valueOf(plainRequest.requestName),
    request_description: valueOf(plainRequest.description),
    date: valueOf(detail.date, createdDate.formatted),
    day: valueOf(detail.day, createdDate.day),
    month: valueOf(detail.month, createdDate.month),
    year: valueOf(detail.year, createdDate.year),
    request_department: valueOf(
      detail.request_department,
      detail.department,
      requestor.department,
    ),
    requester_name: valueOf(detail.requester_name, requestor.name),
    requester_position: valueOf(detail.requester_position, requestor.position),
  };
};

const buildPaymentData = (request: any, explicitData: any = {}) => {
  const plainRequest = toPlain(request) || {};
  const requestor = toPlain(plainRequest.requestor) || {};
  const paymentDetail = {
    ...getPaymentDetail(plainRequest),
    ...explicitData,
  };
  const createdDate = splitDate(
    valueOf(
      paymentDetail.date,
      plainRequest.createAt,
      paymentDetail.created_at,
    ),
  );
  const amount = valueOf(paymentDetail.amount);

  return {
    department: valueOf(
      paymentDetail.department,
      paymentDetail.request_department,
      requestor.department,
    ),
    day: valueOf(paymentDetail.day, createdDate.day),
    month: valueOf(paymentDetail.month, createdDate.month),
    year: valueOf(paymentDetail.year, createdDate.year),
    userName: valueOf(
      paymentDetail.userName,
      paymentDetail.user_name,
      requestor.name,
    ),
    payment_content: valueOf(paymentDetail.payment_content),
    pay_to: valueOf(paymentDetail.pay_to),
    amount: valueOf(paymentDetail.amount_formatted, formatAmount(amount)),
    amount_text: valueOf(
      paymentDetail.amount_text,
      numberToVietnameseCurrency(amount),
    ),
    due_date: valueOf(
      paymentDetail.due_date_text,
      formatDate(paymentDetail.due_date),
    ),
    attachments: valueOf(
      paymentDetail.attachments_text,
      formatAttachments(paymentDetail.attachments || plainRequest.attachments),
    ),
    bank_name: valueOf(paymentDetail.bank_name),
    bank_account_number: valueOf(paymentDetail.bank_account_number),
    beneficiary_name: valueOf(paymentDetail.beneficiary_name),
    department_head: valueOf(
      paymentDetail.department_head,
      getApproverNameByStep(plainRequest, 1),
    ),
  };
};

const sumAmounts = (items: any, field = 'amount'): number => {
  if (!Array.isArray(items)) return 0;
  return items.reduce((total, item) => {
    const plainItem = toPlain(item) || {};
    return total + parseNumericValue(plainItem[field]);
  }, 0);
};

const buildAdvanceMoneyData = (request: any, detail: any) => {
  const plainRequest = toPlain(request) || {};
  const requestor = toPlain(plainRequest.requestor) || {};
  const createdDate = splitDate(
    valueOf(detail.date, plainRequest.createAt, detail.created_at),
  );
  const amount = valueOf(detail.amount);

  return {
    department: valueOf(
      detail.department,
      detail.request_department,
      requestor.department,
    ),
    day: valueOf(detail.day, createdDate.day),
    month: valueOf(detail.month, createdDate.month),
    year: valueOf(detail.year, createdDate.year),
    userName: valueOf(detail.userName, detail.user_name, requestor.name),
    address: valueOf(detail.address),
    amount: valueOf(detail.amount_formatted, formatAmount(amount)),
    amount_text: valueOf(
      detail.amount_text,
      numberToVietnameseCurrency(amount),
    ),
    reason: valueOf(detail.reason, plainRequest.description),
    due_date: valueOf(detail.due_date_text, formatDate(detail.due_date)),
    bank_name: valueOf(detail.bank_name),
    bank_account_number: valueOf(detail.bank_account_number),
    beneficiary_name: valueOf(detail.beneficiary_name),
    department_head: valueOf(
      detail.department_head,
      getApproverNameByStep(plainRequest, 1),
    ),
  };
};

const CLEARANCE_EMPTY_TEXT = '................';
const CLEARANCE_EMPTY_AMOUNT = '........................';
const MIN_ADVANCE_CLEARANCE_ROWS = 3;

const hasDisplayValue = (value: any): boolean =>
  value !== undefined && value !== null && value !== '';

const formatClearanceDate = (value: any): string =>
  hasDisplayValue(value) ? formatDate(value) : CLEARANCE_EMPTY_TEXT;

const formatClearanceAmount = (item: any): string => {
  const plainItem = toPlain(item) || {};
  return valueOf(
    plainItem.amount_formatted,
    hasDisplayValue(plainItem.amount) ? formatAmount(plainItem.amount) : '',
    CLEARANCE_EMPTY_AMOUNT,
  );
};

const splitLegacyClearanceLines = (value: any): string[] => {
  if (!hasDisplayValue(value)) return [];
  return String(value)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^bằng chữ/i.test(line));
};

const padClearanceRows = (
  rows: any[],
  minRows: number,
  createEmptyRow: (idx: number) => any,
) => {
  const paddedRows = [...rows];
  while (paddedRows.length < minRows) {
    paddedRows.push(createEmptyRow(paddedRows.length));
  }
  return paddedRows;
};

const buildVoucherRows = (vouchers: any[], detail: any) => {
  const voucherRows = Array.isArray(vouchers)
    ? vouchers.map((voucher) => {
        const plainVoucher = toPlain(voucher) || {};
        return {
          voucher_description: `Phiếu chi số: ${valueOf(
            plainVoucher.voucher_number,
            CLEARANCE_EMPTY_TEXT,
          )}..........ngày ${formatClearanceDate(plainVoucher.voucher_date)}`,
          voucher_amount: formatClearanceAmount(plainVoucher),
        };
      })
    : [];

  if (!voucherRows.length) {
    const descriptions = splitLegacyClearanceLines(detail.advance);
    const amounts = splitLegacyClearanceLines(detail.advanamont);
    descriptions.forEach((description, index) => {
      voucherRows.push({
        voucher_description: description,
        voucher_amount: valueOf(amounts[index], CLEARANCE_EMPTY_AMOUNT),
      });
    });
  }

  return padClearanceRows(voucherRows, MIN_ADVANCE_CLEARANCE_ROWS, () => ({
    voucher_description: `Phiếu chi số: ${CLEARANCE_EMPTY_TEXT}..........ngày ${CLEARANCE_EMPTY_TEXT}`,
    voucher_amount: CLEARANCE_EMPTY_AMOUNT,
  }));
};

const buildSpendingRows = (spendings: any[], detail: any) => {
  const spendingRows = Array.isArray(spendings)
    ? spendings.map((spending, index) => {
        const plainSpending = toPlain(spending) || {};
        return {
          spending_description: `${index + 1}. Chứng từ số ${valueOf(
            plainSpending.document_number,
            CLEARANCE_EMPTY_TEXT,
          )} ngày ${formatClearanceDate(plainSpending.spending_date)}`,
          spending_amount: formatClearanceAmount(plainSpending),
        };
      })
    : [];

  if (!spendingRows.length) {
    const descriptions = splitLegacyClearanceLines(detail.pay);
    const amounts = splitLegacyClearanceLines(detail.payamont);
    descriptions.forEach((description, index) => {
      spendingRows.push({
        spending_description: description,
        spending_amount: valueOf(amounts[index], CLEARANCE_EMPTY_AMOUNT),
      });
    });
  }

  return padClearanceRows(
    spendingRows,
    MIN_ADVANCE_CLEARANCE_ROWS,
    (index) => ({
      spending_description: `${index + 1}. Chứng từ số ${CLEARANCE_EMPTY_TEXT} ngày ${CLEARANCE_EMPTY_TEXT}`,
      spending_amount: CLEARANCE_EMPTY_AMOUNT,
    }),
  );
};

const buildAdvanceClearanceData = (request: any, detail: any) => {
  const plainRequest = toPlain(request) || {};
  const requestor = toPlain(plainRequest.requestor) || {};
  const createdDate = splitDate(
    valueOf(detail.date, plainRequest.createAt, detail.created_at),
  );
  const vouchers = (detail.vouchers || []).map(toPlain);
  const spendings = (detail.spendings || []).map(toPlain);
  const unspentAmount = parseNumericValue(detail.unspent_amount);
  const voucherAmount = valueOf(detail.total_voucher_amount)
    ? parseNumericValue(detail.total_voucher_amount)
    : sumAmounts(vouchers);
  const spendingAmount = valueOf(detail.total_spending_amount)
    ? parseNumericValue(detail.total_spending_amount)
    : sumAmounts(spendings);
  const totalAdvanceAmount = unspentAmount + voucherAmount;
  const positiveAmount = Math.max(totalAdvanceAmount - spendingAmount, 0);
  const negativeAmount = Math.max(spendingAmount - totalAdvanceAmount, 0);

  return {
    department: valueOf(
      detail.department,
      detail.request_department,
      requestor.department,
    ),
    day: valueOf(detail.day, createdDate.day),
    month: valueOf(detail.month, createdDate.month),
    year: valueOf(detail.year, createdDate.year),
    name: valueOf(
      detail.name,
      detail.userName,
      detail.user_name,
      requestor.name,
    ),
    unspent_amount: valueOf(
      detail.unspent_amount_formatted,
      formatAmount(unspentAmount),
    ),
    total_voucher_amount: valueOf(
      detail.total_voucher_amount_formatted,
      formatAmount(voucherAmount),
    ),
    advance: valueOf(detail.advance, 'Bằng chữ: '),
    advanamont: valueOf(
      detail.advanamont,
      detail.advance_amount_text,
      numberToVietnameseCurrency(voucherAmount),
    ),
    total_spending_amount: valueOf(
      detail.total_spending_amount_formatted,
      formatAmount(spendingAmount),
    ),
    pay: valueOf(detail.pay, 'Bằng chữ: '),
    payamont: valueOf(
      detail.payamont,
      detail.spending_amount_text,
      numberToVietnameseCurrency(spendingAmount),
    ),
    positive_amount: valueOf(
      detail.positive_amount_formatted,
      formatAmount(positiveAmount),
    ),
    negative_amount: valueOf(
      detail.negative_amount_formatted,
      formatAmount(negativeAmount),
    ),
    voucher_rows: buildVoucherRows(vouchers, detail),
    spending_rows: buildSpendingRows(spendings, detail),
    department_head: valueOf(
      detail.department_head,
      getApproverNameByStep(plainRequest, 1),
    ),
  };
};

const buildExpressDeliveryData = (request: any, detail: any) => {
  const plainRequest = toPlain(request) || {};
  const requestor = toPlain(plainRequest.requestor) || {};

  return {
    recipient_name: valueOf(detail.recipient_name),
    recipient_phone: valueOf(detail.recipient_phone),
    receiving_unit: valueOf(detail.receiving_unit),
    receiving_address: valueOf(detail.receiving_address),
    name: valueOf(detail.name, requestor.name),
    department: valueOf(detail.department, requestor.department),
    item_type: valueOf(detail.item_type),
    item_weight: valueOf(detail.item_weight),
    delivery_method: valueOf(detail.delivery_method),
    express_reason: valueOf(detail.express_reason),
    expected_receive_date: formatDate(detail.expected_receive_date),
  };
};

const buildTrainingData = (request: any, detail: any) => {
  const plainRequest = toPlain(request) || {};
  const requestor = toPlain(plainRequest.requestor) || {};
  const createdDate = splitDate(
    valueOf(detail.date, plainRequest.createAt, detail.created_at),
  );
  const participants = Array.isArray(detail.participants)
    ? detail.participants.map(toPlain)
    : [];
  const participantData: Record<string, any> = {};

  const normalizedParticipants = participants.map(
    (participant: any, index: number) => {
      const position = index + 1;
      const normalizedParticipant = {
        participant_no: position,
        employee_code: normalizeParticipantText(participant.employee_code),
        employee_name: normalizeParticipantText(participant.employee_name),
        employee_department: normalizeParticipantText(participant.department),
        employee_position: normalizeParticipantText(participant.position),
        employee_phone_number: normalizeParticipantText(
          participant.phone_number,
        ),
        employee_email: normalizeParticipantText(participant.email),
      };

      participantData[`employee_code_${position}`] =
        normalizedParticipant.employee_code;
      participantData[`employee_name_${position}`] =
        normalizedParticipant.employee_name;
      participantData[`employee_department_${position}`] =
        normalizedParticipant.employee_department;
      participantData[`employee_position_${position}`] =
        normalizedParticipant.employee_position;
      participantData[`employee_phone_number_${position}`] =
        normalizedParticipant.employee_phone_number;
      participantData[`employee_email_${position}`] =
        normalizedParticipant.employee_email;
      return normalizedParticipant;
    },
  );

  return {
    name: valueOf(detail.name, requestor.name),
    department: valueOf(detail.department, requestor.department),
    course_name: valueOf(detail.course_name),
    training_provider: valueOf(detail.training_provider),
    start_time: valueOf(
      detail.start_time_text,
      formatDateTime(detail.start_time),
    ),
    end_time: valueOf(detail.end_time_text, formatDateTime(detail.end_time)),
    session_count: valueOf(detail.session_count),
    budget: valueOf(detail.budget_formatted, formatAmount(detail.budget)),
    training_mode: valueOf(detail.training_mode),
    training_location_type: valueOf(detail.training_location_type),
    trainer_type: valueOf(detail.trainer_type),
    necessity: valueOf(detail.necessity),
    training_goal: valueOf(detail.training_goal),
    day: valueOf(detail.day, createdDate.day),
    month: valueOf(detail.month, createdDate.month),
    year: valueOf(detail.year, createdDate.year),
    participants: normalizedParticipants,
    ...participantData,
  };
};

const buildRecruitmentData = (request: any, detail: any) => {
  const plainRequest = toPlain(request) || {};
  const requestor = toPlain(plainRequest.requestor) || {};
  const createdDate = splitDate(
    valueOf(detail.date, plainRequest.createAt, detail.created_at),
  );

  return {
    department: valueOf(
      detail.department,
      detail.request_department,
      requestor.department,
    ),
    day: valueOf(detail.day, createdDate.day),
    month: valueOf(detail.month, createdDate.month),
    year: valueOf(detail.year, createdDate.year),
    userName: valueOf(detail.userName, detail.user_name, requestor.name),
    requesterPosition: valueOf(
      detail.requesterPosition,
      detail.requester_position,
      requestor.position,
    ),
    position: valueOf(detail.position),
    quantity: valueOf(detail.quantity),
    probation_start_date: formatDate(detail.probation_start_date),
    probation_salary: valueOf(
      detail.probation_salary_formatted,
      formatAmount(detail.probation_salary),
    ),
    official_salary: valueOf(
      detail.official_salary_formatted,
      formatAmount(detail.official_salary),
    ),
    recruitment_reason: valueOf(detail.recruitment_reason),
    education_level: valueOf(detail.education_level),
    foreign_language: valueOf(detail.foreign_language),
    computer_skill: valueOf(detail.computer_skill),
    contract_type: valueOf(detail.contract_type),
    gender: valueOf(detail.gender),
    age_range: valueOf(detail.age_range),
    major: valueOf(detail.major),
    experience: valueOf(detail.experience),
    other_requirements: valueOf(detail.other_requirements),
    work_location: valueOf(detail.work_location),
    working_hours: valueOf(detail.working_hours),
    job_description: valueOf(detail.job_description),
  };
};

const buildLeaveData = (request: any, detail: any) => {
  const plainRequest = toPlain(request) || {};
  const requestor = toPlain(plainRequest.requestor) || {};
  const createdDate = splitDate(
    valueOf(detail.date, plainRequest.createAt, detail.created_at),
  );
  const handoverUser = toPlain(detail.handoverUser) || {};

  return {
    department: valueOf(detail.department, requestor.department),
    day: valueOf(detail.day, createdDate.day),
    month: valueOf(detail.month, createdDate.month),
    year: valueOf(detail.year, createdDate.year),
    userName: valueOf(detail.userName, detail.user_name, requestor.name),
    requesterPosition: valueOf(
      detail.requesterPosition,
      detail.requester_position,
      requestor.position,
    ),
    start_time: formatDateTime(detail.start_time),
    end_time: formatDateTime(detail.end_time),
    hours: valueOf(detail.hours),
    hours_text: valueOf(detail.hours_text),
    reason: valueOf(detail.reason),
    handover_user: valueOf(detail.handover_user, handoverUser.name),
  };
};

const buildPromotionData = (request: any, detail: any) => ({
  ...buildBaseData(request, detail),
  promoted_employee_name: valueOf(
    detail.promoted_employee_name,
    detail.employee_name,
  ),
  current_position: valueOf(detail.current_position, detail.position),
  current_position_months: valueOf(detail.current_position_months),
  current_position_years: valueOf(detail.current_position_years),
  current_position_from_date: formatDate(detail.current_position_from_date),
  current_position_to_date: formatDate(detail.current_position_to_date),
  promoted_position: valueOf(detail.promoted_position, detail.new_position),
  promotion_reason: valueOf(detail.promotion_reason, detail.reason),
  promotion_duration: valueOf(detail.promotion_duration),
  upper_manager_opinion: valueOf(detail.upper_manager_opinion),
  organization_opinion: valueOf(detail.organization_opinion),
  ceo_opinion: valueOf(detail.ceo_opinion),
});

const buildTransferData = (request: any, detail: any) => ({
  ...buildBaseData(request, detail),
  employee_name: valueOf(detail.employee_name),
  joined_date: formatDate(detail.joined_date),
  current_position: valueOf(detail.current_position),
  from_department: valueOf(detail.from_department),
  to_department: valueOf(detail.to_department),
  transfer_position: valueOf(detail.transfer_position, detail.to_position),
  transfer_time: valueOf(
    detail.transfer_time,
    formatDate(detail.transfer_date),
  ),
  transfer_reason: valueOf(detail.transfer_reason, detail.reason),
  from_department_opinion: valueOf(detail.from_department_opinion),
  from_upper_manager_opinion: valueOf(detail.from_upper_manager_opinion),
  to_department_opinion: valueOf(detail.to_department_opinion),
  to_upper_manager_opinion: valueOf(detail.to_upper_manager_opinion),
  organization_opinion: valueOf(detail.organization_opinion),
  ceo_opinion: valueOf(detail.ceo_opinion),
});

const buildResignationData = (request: any, detail: any) => ({
  ...buildBaseData(request, detail),
  recipient_department: valueOf(detail.recipient_department),
  employee_name: valueOf(detail.employee_name),
  employee_code: valueOf(detail.employee_code),
  department: valueOf(detail.department, detail.request_department),
  position: valueOf(detail.position, detail.current_position),
  joined_date: formatDate(detail.joined_date),
  resignation_date: formatDate(detail.resignation_date),
  resignation_reason: valueOf(detail.resignation_reason, detail.reason),
  total_shares: valueOf(detail.total_shares),
  common_shares: valueOf(detail.common_shares),
  seniority_preferred_shares: valueOf(detail.seniority_preferred_shares),
  long_term_preferred_shares: valueOf(detail.long_term_preferred_shares),
  repurchase_requested_shares: valueOf(detail.repurchase_requested_shares),
  other_request: valueOf(detail.other_request),
});

export const buildOrganizationExportData = (
  request: any,
  explicitData: any = {},
) => {
  const plainRequest = toPlain(request) || {};
  const requestTypeId = getRequestTypeId(plainRequest);
  const detail = {
    ...getRequestDetail(plainRequest, requestTypeId),
    ...explicitData,
  };

  switch (requestTypeId) {
    case REQUEST_TYPE_CODES.PAYMENT:
    case REQUEST_TYPE_CODES.UNION_PAYMENT:
    case REQUEST_TYPE_CODES.BUSINESS_PAYMENT:
      return buildPaymentData(plainRequest, detail);
    case REQUEST_TYPE_CODES.ADVANCE_MONEY:
    case REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY:
      return buildAdvanceMoneyData(plainRequest, detail);
    case REQUEST_TYPE_CODES.ADVANCE_CLEARANCE:
    case REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE:
      return buildAdvanceClearanceData(plainRequest, detail);
    case REQUEST_TYPE_CODES.LEAVE:
      return buildLeaveData(plainRequest, detail);
    case REQUEST_TYPE_CODES.RECRUITMENT:
      return buildRecruitmentData(plainRequest, detail);
    case REQUEST_TYPE_CODES.EXPRESS_DELIVERY:
      return buildExpressDeliveryData(plainRequest, detail);
    case REQUEST_TYPE_CODES.TRAINING:
      return buildTrainingData(plainRequest, detail);
    case REQUEST_TYPE_CODES.PROMOTION:
      return buildPromotionData(plainRequest, detail);
    case REQUEST_TYPE_CODES.TRANSFER:
      return buildTransferData(plainRequest, detail);
    case REQUEST_TYPE_CODES.RESIGNATION:
      return buildResignationData(plainRequest, detail);
    default:
      return explicitData;
  }
};

export const fetchOrganizationRequestForExport = async (
  requestId: number | string,
) => {
  const numId = Number(requestId);
  if (Number.isNaN(numId)) return null;

  const raw = await prismaClient.requests.findUnique({
    where: { id: numId },
    include: {
      users_requests_requestor_idTousers: {
        select: { id: true, name: true, position: true, department: true },
      },
      requesttypes: {
        select: { id: true, name: true, path: true, despartmentName: true },
      },
      payment_request: true,
      union_payment_request: true,
      business_payment_request: true,
      leave_registrations: {
        include: {
          users: {
            select: { id: true, name: true },
          },
        },
      },
      advance_money_requests: true,
      business_advance_money_requests: true,
      advance_clearances: {
        include: {
          advance_clearance_vouchers: true,
          advance_clearance_spendings: true,
        },
      },
      business_advance_clearances: {
        include: {
          business_advance_clearance_vouchers: true,
          business_advance_clearance_spendings: true,
        },
      },
      express_delivery_requests: true,
      recruitment_requests: true,
      training_request: {
        include: {
          training_participants: {
            orderBy: { id: 'asc' },
          },
        },
      },
      request_attachments: true,
      request_approvers: {
        select: {
          id: true,
          user_id: true,
          status: true,
          step: true,
          approved_at: true,
          users: {
            select: { name: true },
          },
        },
      },
      promotion_requests: true,
      transfer_requests: true,
      resignation_requests: true,
    },
  });

  if (!raw) return null;

  const formatted: any = formatPrismaRequest(raw);

  formatted.businessPaymentRequest = Array.isArray(raw.business_payment_request)
    ? raw.business_payment_request[0] || null
    : raw.business_payment_request;

  const leaveReg = Array.isArray(raw.leave_registrations)
    ? raw.leave_registrations[0] || null
    : raw.leave_registrations;
  if (leaveReg) {
    const { users, ...leaveRest } = leaveReg as any;
    formatted.leaveRegistration = {
      ...leaveRest,
      handoverUser: users || null,
    };
  } else {
    formatted.leaveRegistration = null;
  }

  formatted.businessAdvanceMoneyRequest = Array.isArray(
    raw.business_advance_money_requests,
  )
    ? raw.business_advance_money_requests[0] || null
    : raw.business_advance_money_requests;

  const advClear = Array.isArray(raw.advance_clearances)
    ? raw.advance_clearances[0] || null
    : raw.advance_clearances;
  if (advClear) {
    const {
      advance_clearance_vouchers,
      advance_clearance_spendings,
      ...advRest
    } = advClear as any;
    formatted.advanceClearance = {
      ...advRest,
      vouchers: advance_clearance_vouchers || [],
      spendings: advance_clearance_spendings || [],
    };
  } else {
    formatted.advanceClearance = null;
  }

  const busAdvClear = Array.isArray(raw.business_advance_clearances)
    ? raw.business_advance_clearances[0] || null
    : raw.business_advance_clearances;
  if (busAdvClear) {
    const {
      business_advance_clearance_vouchers,
      business_advance_clearance_spendings,
      ...busAdvRest
    } = busAdvClear as any;
    formatted.businessAdvanceClearance = {
      ...busAdvRest,
      vouchers: business_advance_clearance_vouchers || [],
      spendings: business_advance_clearance_spendings || [],
    };
  } else {
    formatted.businessAdvanceClearance = null;
  }

  formatted.expressDeliveryRequest = Array.isArray(
    raw.express_delivery_requests,
  )
    ? raw.express_delivery_requests[0] || null
    : raw.express_delivery_requests;

  formatted.recruitmentRequest = Array.isArray(raw.recruitment_requests)
    ? raw.recruitment_requests[0] || null
    : raw.recruitment_requests;

  const trainReq = Array.isArray(raw.training_request)
    ? raw.training_request[0] || null
    : raw.training_request;
  if (trainReq) {
    const { training_participants, ...trainRest } = trainReq as any;
    formatted.trainingRequest = {
      ...trainRest,
      participants: training_participants || [],
    };
  } else {
    formatted.trainingRequest = null;
  }

  formatted.promotionRequest = Array.isArray(raw.promotion_requests)
    ? raw.promotion_requests[0] || null
    : raw.promotion_requests;

  formatted.transferRequest = Array.isArray(raw.transfer_requests)
    ? raw.transfer_requests[0] || null
    : raw.transfer_requests;

  formatted.resignationRequest = Array.isArray(raw.resignation_requests)
    ? raw.resignation_requests[0] || null
    : raw.resignation_requests;

  return formatted;
};

export const getOrganizationTemplate = (
  requestTypeId: number | string | null,
): string | undefined => {
  return REQUEST_EXPORT_CONFIG[Number(requestTypeId)]?.template;
};
