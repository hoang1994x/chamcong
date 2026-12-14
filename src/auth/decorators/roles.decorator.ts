import { SetMetadata } from '@nestjs/common';
import type { AuthUserProfile } from '../auth.service';

export const ATTENDANCE_ROLES_KEY = 'attendanceRoles';
export type AttendanceRole = AuthUserProfile['role'];

export const RequireAttendanceRoles = (...roles: AttendanceRole[]) =>
  SetMetadata(ATTENDANCE_ROLES_KEY, roles);
