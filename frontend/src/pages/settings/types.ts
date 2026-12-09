export type SettingsTabId =
  | 'general'
  | 'tax-policy'
  | 'salaries'
  | 'shifts'
  | 'holidays'
  | 'assignments'
  | 'locations';

export interface GeneralSettings {
  workingDays: number[];
  lateGraceMinutes: number;
  earlyLeaveGraceMinutes: number;
  standardHoursPerDay: number;
  requireGpsVerification: boolean;
  requireNativeAppForGps: boolean;
  halfDayMinHours: number;
  fullDayMinHours: number;
  singlePunchCredit: number;
}

export interface TaxBracket {
  den: number;
  ts: number;
}

export interface PayrollSettings {
  congChuan: number;
  gioCong: number;
  heSoOT: number;
  luongCoSo: number;
  ltVung: number;
  bhxhNLD: number;
  bhytNLD: number;
  bhtnNLD: number;
  bhxhDN: number;
  bhytDN: number;
  bhtnDN: number;
  kpcdDN: number;
  gtBanThan: number;
  gtNPT: number;
  bacThue: TaxBracket[];
}

export interface EmployeeSalaryRecord {
  employeeCode: string;
  employeeName: string;
  departmentName?: string | null;
  luongCB?: number;
  luongBH?: number;
  pcChiuThue?: number;
  pcKhongThue?: number;
  soNPT?: number;
  mst?: string | null;
  cccd?: string | null;
  stk?: string | null;
  nganHang?: string | null;
}

export interface ShiftItem {
  id: number;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  breakStart?: string | null;
  breakEnd?: string | null;
  workHours: number;
}

export interface ShiftFormState {
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  breakStart: string;
  breakEnd: string;
  workHours: number;
}

export interface HolidayItem {
  id: number;
  date: string;
  name: string;
  isPaid: boolean;
}

export interface HolidayFormState {
  date: string;
  name: string;
  isPaid: boolean;
}

export interface ShiftAssignmentItem {
  id: number;
  targetType: string;
  targetCode: string;
  shiftId: number;
  shiftName?: string | null;
  effectiveFrom: string;
}

export interface ShiftAssignmentFormState {
  targetType: string;
  targetCode: string;
  shiftId: string;
  effectiveFrom: string;
}

export interface LocationItem {
  id: number;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters?: number;
  allowedIps?: string | null;
  isActive?: boolean;
}

export interface LocationFormState {
  code: string;
  name: string;
  latitude: number | string;
  longitude: number | string;
  radiusMeters: number;
  allowedIps: string;
}

export interface DayOfWeekOption {
  val: number;
  label: string;
}

export const DAYS_OF_WEEK: DayOfWeekOption[] = [
  { val: 1, label: 'Thứ 2' },
  { val: 2, label: 'Thứ 3' },
  { val: 3, label: 'Thứ 4' },
  { val: 4, label: 'Thứ 5' },
  { val: 5, label: 'Thứ 6' },
  { val: 6, label: 'Thứ 7' },
  { val: 0, label: 'Chủ Nhật' },
];

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  workingDays: [1, 2, 3, 4, 5],
  lateGraceMinutes: 5,
  earlyLeaveGraceMinutes: 5,
  standardHoursPerDay: 8,
  requireGpsVerification: true,
  requireNativeAppForGps: false,
  halfDayMinHours: 3.5,
  fullDayMinHours: 6.5,
  singlePunchCredit: 0.5,
};

export const DEFAULT_PAYROLL_SETTINGS: PayrollSettings = {
  congChuan: 26,
  gioCong: 8,
  heSoOT: 1.5,
  luongCoSo: 2340000,
  ltVung: 5310000,
  bhxhNLD: 8,
  bhytNLD: 1.5,
  bhtnNLD: 1,
  bhxhDN: 17.5,
  bhytDN: 3,
  bhtnDN: 1,
  kpcdDN: 2,
  gtBanThan: 15500000,
  gtNPT: 6200000,
  bacThue: [
    { den: 10000000, ts: 5 },
    { den: 30000000, ts: 10 },
    { den: 60000000, ts: 20 },
    { den: 100000000, ts: 30 },
    { den: 0, ts: 35 },
  ],
};

export const DEFAULT_NEW_SHIFT: ShiftFormState = {
  code: '',
  name: '',
  startTime: '08:00',
  endTime: '17:00',
  breakStart: '12:00',
  breakEnd: '13:00',
  workHours: 8,
};

export const DEFAULT_NEW_LOCATION: LocationFormState = {
  code: '',
  name: '',
  latitude: 21.1781,
  longitude: 106.071,
  radiusMeters: 300,
  allowedIps: '',
};

export function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
