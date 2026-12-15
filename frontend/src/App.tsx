import { Suspense, lazy, type ComponentType, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './layout/AppLayout';
import { canAccess } from './config/roles';

interface AttendanceWorkspaceProps {
  allowedTabs?: string[];
  scopeDepartment?: string | null;
  scopeDepartments?: string[] | null;
  scopeMachineUserId?: string | number | null;
  canManageDevice?: boolean;
  canPullRequests?: boolean;
  canExport?: boolean;
}

const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const MobilePunchPage = lazy(() => import('./pages/MobilePunchPage'));
const MyAttendancePage = lazy(() => import('./pages/MyAttendancePage'));
const AttendanceWorkspace = lazy(
  () =>
    import('./pages/AttendanceWorkspace') as unknown as Promise<{
      default: ComponentType<AttendanceWorkspaceProps>;
    }>,
);
const EmployeesPage = lazy(() => import('./pages/EmployeesPage'));
const OrganizationPage = lazy(() => import('./pages/OrganizationPage'));
const RecruitmentPage = lazy(() => import('./pages/RecruitmentPage'));
const ReportsCenterPage = lazy(() => import('./pages/ReportsCenterPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const PayrollPage = lazy(() => import('./pages/PayrollPage'));
const MyPayslipPage = lazy(() => import('./pages/MyPayslipPage'));
const GrossNetCalculatorPage = lazy(() => import('./pages/GrossNetCalculatorPage'));
const AnnualTaxReportPage = lazy(() => import('./pages/AnnualTaxReportPage'));
const SalaryGradeP2Page = lazy(
  () =>
    import('./pages/SalaryGradeP2Page') as unknown as Promise<{
      default: ComponentType<{ embeddedTab?: string }>;
    }>,
);
const MealAttendancePage = lazy(() => import('./pages/MealAttendancePage'));
const DailyShiftPlanPage = lazy(() => import('./pages/DailyShiftPlanPage'));
const SystemSettingsPage = lazy(() => import('./pages/SystemSettingsPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));

function PageLoader() {
  return (
    <div
      className="flex min-h-[280px] flex-col items-center justify-center gap-3 text-sm text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <div
        className="size-8 animate-spin rounded-full border-[3px] border-border border-t-primary"
        aria-hidden="true"
      />
      <span>Đang tải giao diện...</span>
    </div>
  );
}

interface ProtectedRouteProps {
  children: ReactNode;
  path?: string;
}

function ProtectedRoute({ children, path }: ProtectedRouteProps) {
  const { user, rolesMap } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (path && !canAccess(user.role, path, rolesMap)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function RoleRoutes() {
  const { user, getScopedDepartments, hasPermission } = useAuth();
  const role = user?.role;
  const requestsScopeDepts = getScopedDepartments('requests');
  const attendanceScopeDepts = getScopedDepartments('attendance_board');
  const canManageDevices = hasPermission('devices', 'edit') || hasPermission('settings.devices', 'edit');
  const canPullRequests = hasPermission('requests', 'approve') || hasPermission('attendance_board', 'edit');
  const canExportAttendance = hasPermission('attendance_board', 'export');

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to="/" replace /> : <LoginPage />}
        />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />

          {/* Chấm công trực tiếp GPS & Camera */}
          <Route
            path="cham-cong-gps"
            element={
              <ProtectedRoute path="/cham-cong-gps">
                <MobilePunchPage />
              </ProtectedRoute>
            }
          />

          {/* Công của tôi: Nhân viên, Quản lý, HR, BGĐ */}
          <Route
            path="cong-cua-toi"
            element={
              <ProtectedRoute path="/cong-cua-toi">
                <MyAttendancePage />
              </ProtectedRoute>
            }
          />

          {/* Phiếu lương của tôi: Nhân viên, Quản lý, HR, BGĐ */}
          <Route
            path="phieu-luong-cua-toi"
            element={
              <ProtectedRoute path="/phieu-luong-cua-toi">
                <MyPayslipPage />
              </ProtectedRoute>
            }
          />

          {/* Bảng lương: HR, Ban giám đốc */}
          <Route
            path="bang-luong"
            element={
              <ProtectedRoute path="/bang-luong">
                <PayrollPage />
              </ProtectedRoute>
            }
          />

          {/* Thiết lập Ngạch lương P1 & Đánh giá Năng lực P2: HR, Ban giám đốc, Admin */}
          <Route
            path="ngach-luong-p2"
            element={
              <ProtectedRoute path="/ngach-luong-p2">
                <SalaryGradeP2Page />
              </ProtectedRoute>
            }
          />

          {/* Quyết toán thuế TNCN & Bảo hiểm: HR, Ban giám đốc */}
          <Route
            path="bao-cao-thue"
            element={
              <ProtectedRoute path="/bao-cao-thue">
                <AnnualTaxReportPage />
              </ProtectedRoute>
            }
          />

          {/* Công cụ tính nhanh Gross <-> Net: Mọi vai trò */}
          <Route
            path="tinh-gross-net"
            element={
              <ProtectedRoute path="/tinh-gross-net">
                <GrossNetCalculatorPage />
              </ProtectedRoute>
            }
          />

          {/* Đơn từ: chỉ xem đơn liên quan */}
          <Route
            path="don-tu"
            element={
              <ProtectedRoute path="/don-tu">
                <AttendanceWorkspace
                  allowedTabs={['requests']}
                  scopeDepartments={requestsScopeDepts}
                  scopeMachineUserId={role === 'employee' ? user?.machineUserId ?? null : null}
                  canPullRequests={canPullRequests}
                  canManageDevice={false}
                  canExport={false}
                />
              </ProtectedRoute>
            }
          />

          {/* Bảng chấm công: Quản lý (chỉ phòng mình + kiêm nhiệm), HR/BGĐ (toàn cty) */}
          <Route
            path="cham-cong"
            element={
              <ProtectedRoute path="/cham-cong">
                <AttendanceWorkspace
                  allowedTabs={['daily', 'monthly', 'monthly-hours', 'monthly-ot']}
                  scopeDepartments={attendanceScopeDepts}
                  canManageDevice={canManageDevices}
                  canPullRequests={canPullRequests}
                  canExport={canExportAttendance}
                />
              </ProtectedRoute>
            }
          />

          {/* Báo công ăn & Tiền ăn */}
          <Route
            path="bao-cong-an"
            element={
              <ProtectedRoute path="/bao-cong-an">
                <MealAttendancePage />
              </ProtectedRoute>
            }
          />

          {/* Phân ca & Xoay ca tự động trực tiếp trên Sidebar */}
          <Route
            path="phan-ca"
            element={
              <ProtectedRoute path="/phan-ca">
                <DailyShiftPlanPage />
              </ProtectedRoute>
            }
          />

          {/* Log chấm công thô: HR, Admin */}
          <Route
            path="nhat-ky"
            element={
              <ProtectedRoute path="/nhat-ky">
                <AttendanceWorkspace
                  allowedTabs={['raw-logs']}
                  canManageDevice={canManageDevices}
                  canExport={hasPermission('raw_logs', 'export')}
                />
              </ProtectedRoute>
            }
          />

          {/* Nhân viên & phòng ban: HR, Admin */}
          <Route
            path="nhan-vien"
            element={
              <ProtectedRoute path="/nhan-vien">
                <EmployeesPage />
              </ProtectedRoute>
            }
          />

          {/* Cơ cấu Tổ chức & Phê duyệt (HRMS VIP) */}
          <Route
            path="co-cau-to-chuc"
            element={
              <ProtectedRoute path="/co-cau-to-chuc">
                <OrganizationPage />
              </ProtectedRoute>
            }
          />

          {/* Tuyển dụng (ATS), Kho CV & Kết quả Thử việc */}
          <Route
            path="tuyen-dung"
            element={
              <ProtectedRoute path="/tuyen-dung">
                <RecruitmentPage />
              </ProtectedRoute>
            }
          />

          {/* Trung tâm Báo cáo Tổng hợp */}
          <Route
            path="bao-cao"
            element={
              <ProtectedRoute path="/bao-cao">
                <ReportsCenterPage />
              </ProtectedRoute>
            }
          />

          {/* Cài đặt & Cấu hình hệ thống (Trung tâm quản trị tập trung) */}
          <Route
            path="cai-dat-he-thong"
            element={
              <ProtectedRoute path="/cai-dat-he-thong">
                <SystemSettingsPage />
              </ProtectedRoute>
            }
          />

          {/* Chuyển hướng các đường dẫn cấu hình cũ về Cài đặt hệ thống */}
          <Route path="chot-cong" element={<Navigate to="/cai-dat-he-thong?tab=period-lock" replace />} />
          <Route path="thiet-lap" element={<Navigate to="/cai-dat-he-thong?tab=general" replace />} />
          <Route path="may-cham-cong" element={<Navigate to="/cai-dat-he-thong?tab=devices" replace />} />
          <Route path="tai-khoan" element={<Navigate to="/cai-dat-he-thong?tab=accounts" replace />} />

          {/* Giới thiệu hệ thống */}
          <Route
            path="gioi-thieu"
            element={
              <ProtectedRoute path="/gioi-thieu">
                <AboutPage />
              </ProtectedRoute>
            }
          />

          {/* Bắt tất cả đường dẫn lạ về trang chủ */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <RoleRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
