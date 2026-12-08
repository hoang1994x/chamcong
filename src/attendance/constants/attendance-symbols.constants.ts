/**
 * Quy chuẩn Ký hiệu chấm công & Lỗi chấm công chính thức của Công ty
 * Tham chiếu trực tiếp từ file: Kí hiệu chấm công.xlsx (Sheet 1 & Sheet 2)
 */

export type LeaveTypeCode =
  | 'ANNUAL'
  | 'UNPAID'
  | 'SICK'
  | 'MATERNITY'
  | 'RECOVERY'
  | 'REGIME'
  | 'CHILDCARE'
  | 'COMP'
  | 'COMP_OT'
  | 'STOP_WORK'
  | 'FLEX_SAT'
  | 'HOLIDAY'
  | 'OTHER';

export type WorkConfirmCode = 'CT' | 'HN' | 'BN' | 'HB' | 'TX' | 'H';

export interface AttendanceSymbolSpec {
  code: string;
  halfCode?: string | null;
  label: string;
  group: 'WORK' | 'LEAVE_PAID' | 'LEAVE_UNPAID' | 'SYSTEM';
  paid: boolean;
  workUnit: number;
}

export const ATTENDANCE_SYMBOLS: AttendanceSymbolSpec[] = [
  // Nhóm ngày công làm việc
  { code: '1', label: 'Đủ công', group: 'WORK', paid: true, workUnit: 1 },
  { code: '0.5', label: 'Nửa công', group: 'WORK', paid: true, workUnit: 0.5 },
  { code: 'HN', label: 'Làm việc tại Hà Nội', group: 'WORK', paid: true, workUnit: 1 },
  { code: 'BN', label: 'Làm việc tại Bắc Ninh', group: 'WORK', paid: true, workUnit: 1 },
  { code: 'HB', label: 'Làm việc tại Hòa Bình', group: 'WORK', paid: true, workUnit: 1 },
  { code: 'TX', halfCode: '1/2TX', label: 'Làm việc từ xa', group: 'WORK', paid: true, workUnit: 1 },
  { code: 'H', halfCode: '1/2H', label: 'Học tập', group: 'WORK', paid: true, workUnit: 1 },
  { code: 'CT', label: 'Công tác', group: 'WORK', paid: true, workUnit: 1 },
  { code: 'X', halfCode: '1/2X', label: 'Thứ 7 làm việc linh hoạt', group: 'LEAVE_PAID', paid: true, workUnit: 1 },

  // Nhóm nghỉ hưởng lương / phép / chế độ
  { code: 'P', halfCode: '1/2P', label: 'Nghỉ phép', group: 'LEAVE_PAID', paid: true, workUnit: 0 },
  { code: 'NL', label: 'Nghỉ lễ', group: 'LEAVE_PAID', paid: true, workUnit: 0 },
  { code: 'NB', label: 'Nghỉ bù', group: 'LEAVE_PAID', paid: true, workUnit: 0 },
  { code: 'NBLT', label: 'Nghỉ bù làm thêm', group: 'LEAVE_PAID', paid: true, workUnit: 0 },
  { code: 'CĐ', label: 'Nghỉ chế độ (hiếu, hỷ…)', group: 'LEAVE_PAID', paid: true, workUnit: 0 },
  { code: 'Cn', label: 'Nghỉ chế độ con nhỏ', group: 'LEAVE_UNPAID', paid: false, workUnit: 0 },

  // Nhóm nghỉ BHXH / ngừng việc / không lương
  { code: 'N', label: 'Nghỉ ngừng việc', group: 'LEAVE_UNPAID', paid: false, workUnit: 0 },
  { code: 'Ro', label: 'Nghỉ không lương', group: 'LEAVE_UNPAID', paid: false, workUnit: 0 },
  { code: 'Ô', label: 'Nghỉ ốm', group: 'LEAVE_UNPAID', paid: false, workUnit: 0 },
  { code: 'TS', halfCode: '1/2TS', label: 'Nghỉ thai sản', group: 'LEAVE_UNPAID', paid: false, workUnit: 0 },
  { code: 'DS', label: 'Nghỉ dưỡng sức', group: 'LEAVE_UNPAID', paid: false, workUnit: 0 },

  // Ký hiệu hệ thống (không trùng với 19 nhóm công ty)
  { code: 'CN', label: 'Chủ nhật / Cuối tuần', group: 'SYSTEM', paid: false, workUnit: 0 },
  { code: 'V', label: 'Vắng mặt không đề nghị', group: 'SYSTEM', paid: false, workUnit: 0 },
  { code: '-', label: 'Chưa tới / Nghỉ theo ca', group: 'SYSTEM', paid: false, workUnit: 0 },
];

export const ATTENDANCE_ERROR_RULES = [
  {
    code: 'MISSING_PUNCH',
    title: '1. Không chấm công đủ',
    description:
      'Không chấm giờ đến hoặc giờ về, hoặc không chấm cả giờ đến và giờ về.',
  },
  {
    code: 'ABSENT_NO_REQUEST',
    title: '2. Nghỉ không đề nghị',
    description: 'Nghỉ nhưng không làm đề nghị trên DK Request.',
  },
  {
    code: 'LATE_OR_EARLY_NO_REQUEST',
    title: '3. Đi muộn / về sớm không phép',
    description:
      'Chấm công đi làm muộn hoặc về sớm không có lý do được phê duyệt trên DK Request.',
  },
];

export function detectLeaveTypeFromReason(reason?: string | null): LeaveTypeCode {
  const lower = String(reason || '').toLowerCase().trim();
  if (!lower) return 'ANNUAL';

  if (lower.includes('nghỉ bù làm thêm') || lower.includes('nblt')) {
    return 'COMP_OT';
  }
  if (lower.includes('nghỉ bù') || lower === 'nb') {
    return 'COMP';
  }
  if (lower.includes('dưỡng sức')) {
    return 'RECOVERY';
  }
  if (lower.includes('con nhỏ') || lower.includes('con ốm')) {
    return 'CHILDCARE';
  }
  if (
    lower.includes('đám cưới') ||
    lower.includes('đám tang') ||
    lower.includes('hiếu') ||
    lower.includes('hỷ') ||
    lower.includes('vợ đẻ') ||
    lower.includes('chế độ')
  ) {
    return 'REGIME';
  }
  if (
    lower.includes('thai sản') ||
    lower.includes('sinh con') ||
    lower.includes('khám thai')
  ) {
    return 'MATERNITY';
  }
  if (lower.includes('ngừng việc')) {
    return 'STOP_WORK';
  }
  if (
    lower.includes('linh hoạt') ||
    lower.includes('thứ 7') ||
    lower.includes('thứ bảy')
  ) {
    return 'FLEX_SAT';
  }
  if (
    lower.includes('không lương') ||
    lower.includes('không hưởng lương') ||
    lower.includes('khong luong') ||
    lower.includes('việc riêng')
  ) {
    return 'UNPAID';
  }
  if (lower.includes('ốm') || lower.includes('bệnh') || lower.includes('khám')) {
    return 'SICK';
  }
  return 'ANNUAL';
}

export function resolveLeaveSymbol(
  leaveType?: string | null,
  isHalfDay = false,
): string {
  const lt = String(leaveType || 'ANNUAL').trim().toUpperCase();
  switch (lt) {
    case 'UNPAID':
    case 'KP':
    case 'RO':
      return 'Ro';
    case 'SICK':
    case 'O':
    case 'Ô':
      return 'Ô';
    case 'MATERNITY':
    case 'TS':
      return isHalfDay ? '1/2TS' : 'TS';
    case 'RECOVERY':
    case 'DS':
      return 'DS';
    case 'REGIME':
    case 'CD':
    case 'CĐ':
      return 'CĐ';
    case 'CHILDCARE':
    case 'CN':
      return 'Cn';
    case 'COMP':
    case 'NB':
      return 'NB';
    case 'COMP_OT':
    case 'NBLT':
      return 'NBLT';
    case 'STOP_WORK':
    case 'NG':
    case 'N':
      return 'N';
    case 'FLEX_SAT':
    case 'X':
      return isHalfDay ? '1/2X' : 'X';
    case 'HOLIDAY':
    case 'NL':
    case 'L':
      return 'NL';
    case 'ANNUAL':
    case 'P':
    default:
      return isHalfDay ? '1/2P' : 'P';
  }
}

export function isPaidLeaveType(leaveType?: string | null): boolean {
  const lt = String(leaveType || 'ANNUAL').trim().toUpperCase();
  return ['ANNUAL', 'P', 'REGIME', 'CĐ', 'CD', 'COMP', 'NB', 'COMP_OT', 'NBLT', 'FLEX_SAT', 'X', 'HOLIDAY', 'NL', 'L'].includes(lt);
}

export function detectWorkConfirmCode(reason?: string | null): WorkConfirmCode {
  const lower = String(reason || '').toLowerCase().trim();
  if (lower.includes('hà nội') || lower.includes('ha noi')) return 'HN';
  if (lower.includes('bắc ninh') || lower.includes('bac ninh')) return 'BN';
  if (lower.includes('hòa bình') || lower.includes('hoà bình') || lower.includes('hoa binh')) return 'HB';
  if (
    lower.includes('từ xa') ||
    lower.includes('tu xa') ||
    lower.includes('wfh') ||
    lower.includes('remote') ||
    lower.includes('online')
  ) {
    return 'TX';
  }
  if (
    lower.includes('học tập') ||
    lower.includes('hoc tap') ||
    lower.includes('đào tạo') ||
    lower.includes('dao tao') ||
    lower.includes('đi học')
  ) {
    return 'H';
  }
  return 'CT';
}

export function resolveWorkConfirmSymbol(
  workCode?: string | null,
  isHalfDay = false,
): string {
  const raw = String(workCode || 'CT').trim().toUpperCase();
  const normalized: WorkConfirmCode = ['HN', 'BN', 'HB', 'TX', 'H', 'CT'].includes(raw)
    ? (raw as WorkConfirmCode)
    : 'CT';
  if (isHalfDay) {
    if (normalized === 'TX') return '1/2TX';
    if (normalized === 'H') return '1/2H';
    return `0.5/${normalized}`;
  }
  return normalized;
}
