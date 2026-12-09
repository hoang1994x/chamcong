/**
 * Quy chuẩn Ký hiệu chấm công & Lỗi chấm công chính thức của Công ty
 * Tham chiếu trực tiếp từ file: Kí hiệu chấm công.xlsx
 */

export interface AttendanceSymbolItem {
  code: string;
  label: string;
  halfCode: string | null;
}

export interface AttendanceSymbolGroup {
  title: string;
  items: AttendanceSymbolItem[];
}

export interface AttendanceErrorRule {
  code: string;
  title: string;
  description: string;
}

export const ATTENDANCE_SYMBOL_GROUPS: AttendanceSymbolGroup[] = [
  {
    title: 'Ngày công & Làm việc ngoài nhà máy / Từ xa',
    items: [
      { code: '1', label: 'Đủ công', halfCode: null },
      { code: '0.5', label: 'Nửa công', halfCode: null },
      { code: 'HN', label: 'Làm việc tại Hà Nội', halfCode: null },
      { code: 'BN', label: 'Làm việc tại Bắc Ninh', halfCode: null },
      { code: 'HB', label: 'Làm việc tại Hòa Bình', halfCode: null },
      { code: 'TX', label: 'Làm việc từ xa', halfCode: '1/2TX' },
      { code: 'H', label: 'Học tập', halfCode: '1/2H' },
      { code: 'CT', label: 'Công tác', halfCode: null },
      { code: 'X', label: 'Thứ 7 làm việc linh hoạt', halfCode: '1/2X' },
    ],
  },
  {
    title: 'Nghỉ phép, Lễ & Chế độ',
    items: [
      { code: 'P', label: 'Nghỉ phép', halfCode: '1/2P' },
      { code: 'NL', label: 'Nghỉ lễ', halfCode: null },
      { code: 'NB', label: 'Nghỉ bù', halfCode: null },
      { code: 'NBLT', label: 'Nghỉ bù làm thêm', halfCode: null },
      { code: 'CĐ', label: 'Nghỉ chế độ (hiếu, hỷ…)', halfCode: null },
      { code: 'Cn', label: 'Nghỉ chế độ con nhỏ', halfCode: null },
    ],
  },
  {
    title: 'Nghỉ BHXH, Ngừng việc & Không lương',
    items: [
      { code: 'N', label: 'Nghỉ ngừng việc', halfCode: null },
      { code: 'Ro', label: 'Nghỉ không lương', halfCode: null },
      { code: 'Ô', label: 'Nghỉ ốm', halfCode: null },
      { code: 'TS', label: 'Nghỉ thai sản', halfCode: '1/2TS' },
      { code: 'DS', label: 'Nghỉ dưỡng sức', halfCode: null },
    ],
  },
];

export const ATTENDANCE_ERROR_RULES: AttendanceErrorRule[] = [
  {
    code: '1',
    title: 'Không chấm công đủ',
    description: 'Không chấm giờ đến hoặc giờ về hoặc không chấm cả giờ đến và giờ về.',
  },
  {
    code: '2',
    title: 'Nghỉ không có đề nghị',
    description: 'Nghỉ nhưng không làm đề nghị trên DK Request.',
  },
  {
    code: '3',
    title: 'Đi muộn / Về sớm không phép',
    description: 'Chấm công đi làm muộn hoặc về sớm không có lý do được phê duyệt trên DK Request.',
  },
];

export function getLeaveTypeLabel(leaveType?: string | null, timeRange?: string | null): string {
  const lt = String(leaveType || 'ANNUAL').trim().toUpperCase();
  const isHalf = String(timeRange || 'FULL_DAY').toUpperCase() !== 'FULL_DAY';
  const suffix = isHalf
    ? timeRange === 'MORNING'
      ? 'Buổi sáng (0.5 ngày)'
      : 'Buổi chiều (0.5 ngày)'
    : 'Cả ngày (1.0 ngày)';

  let label = isHalf ? 'Nghỉ phép (1/2P)' : 'Nghỉ phép (P)';
  if (lt === 'UNPAID' || lt === 'RO' || lt === 'KP') label = 'Nghỉ không lương (Ro)';
  else if (lt === 'SICK' || lt === 'Ô' || lt === 'O') label = 'Nghỉ ốm (Ô)';
  else if (lt === 'MATERNITY' || lt === 'TS') label = isHalf ? 'Nghỉ thai sản (1/2TS)' : 'Nghỉ thai sản (TS)';
  else if (lt === 'RECOVERY' || lt === 'DS') label = 'Nghỉ dưỡng sức (DS)';
  else if (lt === 'REGIME' || lt === 'CĐ' || lt === 'CD') label = 'Nghỉ chế độ hiếu, hỷ… (CĐ)';
  else if (lt === 'CHILDCARE' || lt === 'CN') label = 'Nghỉ chế độ con nhỏ (Cn)';
  else if (lt === 'COMP' || lt === 'NB') label = 'Nghỉ bù (NB)';
  else if (lt === 'COMP_OT' || lt === 'NBLT') label = 'Nghỉ bù làm thêm (NBLT)';
  else if (lt === 'STOP_WORK' || lt === 'N' || lt === 'NG') label = 'Nghỉ ngừng việc (N)';
  else if (lt === 'FLEX_SAT' || lt === 'X') label = isHalf ? 'Thứ 7 làm việc linh hoạt (1/2X)' : 'Thứ 7 làm việc linh hoạt (X)';
  else if (lt === 'HOLIDAY' || lt === 'NL') label = 'Nghỉ lễ (NL)';

  return `${label} - ${suffix}`;
}

export function getWorkConfirmLabel(workCode?: string | null, timeRange?: string | null): string {
  const code = String(workCode || 'CT').trim().toUpperCase();
  const isHalf = String(timeRange || 'FULL_DAY').toUpperCase() !== 'FULL_DAY';
  const map: Record<string, string> = {
    HN: 'Làm việc tại Hà Nội (HN)',
    BN: 'Làm việc tại Bắc Ninh (BN)',
    HB: 'Làm việc tại Hòa Bình (HB)',
    TX: isHalf ? 'Làm việc từ xa (1/2TX)' : 'Làm việc từ xa (TX)',
    H: isHalf ? 'Học tập (1/2H)' : 'Học tập (H)',
    CT: 'Công tác (CT)',
  };
  const prefix = map[code] || `Công tác / Xác nhận CV (${code})`;
  const rangeStr = isHalf
    ? timeRange === 'MORNING'
      ? 'Buổi sáng (4.0 giờ)'
      : 'Buổi chiều (4.0 giờ)'
    : 'Cả ngày (8.0 giờ)';
  return `${prefix} - ${rangeStr}`;
}
