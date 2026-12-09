import { AlertTriangle } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface SystemRoleSummary {
  name: string;
  code: string;
  scope: string;
  permissions: string;
}

const SYSTEM_ROLES: SystemRoleSummary[] = [
  {
    name: 'Nhân viên',
    code: 'employee',
    scope: 'Chỉ bản thân',
    permissions: 'Xem bảng công của mình, lịch sử quẹt, theo dõi đơn từ',
  },
  {
    name: 'Quản lý / Trưởng phòng',
    code: 'manager',
    scope: 'Phòng ban trực thuộc',
    permissions: 'Xem tình hình đi làm cả phòng, xem ai vắng/muộn, xuất Excel phòng',
  },
  {
    name: 'HR / Chấm công',
    code: 'hr',
    scope: 'Toàn công ty',
    permissions: 'Xem & tính công toàn cty, thiết lập ca/ngày lễ, chốt công, đồng bộ HRM',
  },
  {
    name: 'Ban giám đốc',
    code: 'director',
    scope: 'Toàn công ty',
    permissions: 'Xem dashboard thống kê, tỷ lệ đi làm các phòng ban, bảng công tổng hợp',
  },
  {
    name: 'Admin hệ thống',
    code: 'admin',
    scope: 'Toàn hệ thống',
    permissions: 'Giám sát kết nối máy chấm công TCP/IP, cấu hình đồng bộ, phân quyền tài khoản',
  },
];

export default function AccountsPage() {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title="Tài khoản & Phân quyền"
        subtitle="Quản lý tài khoản đăng nhập và gán vai trò truy cập ứng dụng chấm công"
      />

      <Alert className="border-warning/30 border-l-4 border-l-warning bg-warning-soft text-foreground">
        <AlertTriangle className="text-warning" aria-hidden="true" />
        <AlertTitle className="line-clamp-none font-semibold text-foreground">
          Đang chờ tích hợp Đăng nhập chung (SSO)
        </AlertTitle>
        <AlertDescription className="text-foreground/90">
          Theo quyết định chốt ở Kế hoạch (Mục 7), ứng dụng sẽ sử dụng tài khoản chung với hệ thống hiện có của DKPharma thay vì cấp tài khoản riêng. Màn hình phân quyền này sẽ tự động liên kết với danh sách tài khoản SSO ngay khi có thông số API.
        </AlertDescription>
      </Alert>

      <Card className="max-w-[750px] gap-4">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Các vai trò trong hệ thống (Đã chuẩn hóa)
          </CardTitle>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableHead>Vai trò</TableHead>
                  <TableHead>Mã</TableHead>
                  <TableHead>Phạm vi xem dữ liệu</TableHead>
                  <TableHead>Quyền hạn chính</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {SYSTEM_ROLES.map((role) => (
                  <TableRow key={role.code}>
                    <TableCell className="font-semibold text-foreground">{role.name}</TableCell>
                    <TableCell>
                      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                        {role.code}
                      </code>
                    </TableCell>
                    <TableCell className="whitespace-normal">{role.scope}</TableCell>
                    <TableCell className="whitespace-normal">{role.permissions}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
