export interface AttendanceRecord {
  employeeCode: string;
  employeeName?: string;
  departmentName?: string;
  deviceIp: string;
  deviceName?: string;
  machineUserId?: string;
  state: string;
  recordedAt: string;
  recordedAtRaw: string;
  timestamp?: string;
  uniqueKey: string;
  syncedAt?: string;
}

