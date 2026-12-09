import { useCallback, useEffect, useState } from 'react';
import { Lock, Printer, Receipt, RefreshCw } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { apiGet } from '../api';
import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface PayslipRecord {
  employeeName: string;
  employeeCode: string;
  departmentName: string;
  soNPT: number;
  stk?: string | null;
  nganHang?: string | null;
  congThucTe: number;
  congNghiPhep: number;
  gioOT: number;
  congHuongLuong: number;
  luongCB: number;
  luongCong: number;
  pcChiuThue: number;
  pcKhongThue: number;
  tienOT: number;
  thuong: number;
  gross: number;
  bhxhNLD: number;
  bhytNLD: number;
  bhtnNLD: number;
  tongBhNLD: number;
  thueTNCN: number;
  tamUng: number;
  khauTru: number;
  thucLinh: number;
}

interface PayslipResponse {
  locked?: boolean;
  lockReason?: string;
  record?: PayslipRecord | null;
}

interface WorkdayStatCard {
  key: string;
  label: string;
  value: string | number;
  cardClassName?: string;
  labelClassName?: string;
  valueClassName?: string;
}

interface LineItemRow {
  key: string;
  label: string;
  amount: number;
}

export default function MyPayslipPage() {
  const { user } = useAuth();
  const [month, setMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [payslipData, setPayslipData] = useState<PayslipResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const employeeCode =
    user?.employeeCode || (user?.machineUserId ? String(user.machineUserId) : null);

  const loadPayslip = useCallback(async () => {
    if (!employeeCode) return;
    try {
      setLoading(true);
      const res = await apiGet<PayslipResponse>(
        `/api/v1/payroll/payslip/${employeeCode}?month=${month}`,
      );
      setPayslipData(res);
    } catch {
      setPayslipData(null);
    } finally {
      setLoading(false);
    }
  }, [employeeCode, month]);

  useEffect(() => {
    void loadPayslip();
  }, [loadPayslip]);

  const record = payslipData?.record ?? null;

  const workdayStats: WorkdayStatCard[] = record
    ? [
        { key: 'standard', label: 'Công chuẩn', value: 26 },
        {
          key: 'actual',
          label: 'Ngày đi làm',
          value: record.congThucTe,
          valueClassName: 'text-success',
        },
        { key: 'leave', label: 'Nghỉ phép/Lễ', value: record.congNghiPhep },
        {
          key: 'ot',
          label: 'Giờ làm thêm',
          value: `${record.gioOT}h`,
          valueClassName: 'text-blue-600',
        },
        {
          key: 'paid',
          label: 'Công hưởng',
          value: record.congHuongLuong,
          cardClassName: 'border-success bg-success-soft',
          labelClassName: 'font-semibold text-success',
          valueClassName: 'text-success',
        },
      ]
    : [];

  const incomeRows: LineItemRow[] = record
    ? [
        {
          key: 'wage',
          label: `1. Lương theo ngày công (${formatMoney(record.luongCB)} ÷ 26 × ${record.congHuongLuong})`,
          amount: record.luongCong,
        },
        {
          key: 'taxable-allowance',
          label: '2. Phụ cấp chịu thuế (trách nhiệm, xăng xe)',
          amount: record.pcChiuThue,
        },
        {
          key: 'nontaxable-allowance',
          label: '3. Phụ cấp không chịu thuế (ăn trưa theo quy chế)',
          amount: record.pcKhongThue,
        },
        {
          key: 'ot-pay',
          label: `4. Tiền làm thêm giờ (${record.gioOT}h × 1.5)`,
          amount: record.tienOT,
        },
        {
          key: 'bonus',
          label: '5. Tiền thưởng tháng',
          amount: record.thuong,
        },
      ]
    : [];

  const deductionRows: LineItemRow[] = record
    ? [
        {
          key: 'bhxh',
          label: '1. Bảo hiểm xã hội (8% lương đóng BH)',
          amount: record.bhxhNLD,
        },
        {
          key: 'bhyt',
          label: '2. Bảo hiểm y tế (1.5% lương đóng BH)',
          amount: record.bhytNLD,
        },
        {
          key: 'bhtn',
          label: '3. Bảo hiểm thất nghiệp (1% lương đóng BH)',
          amount: record.bhtnNLD,
        },
        {
          key: 'pit',
          label: '4. Thuế thu nhập cá nhân (theo biểu thuế 2026)',
          amount: record.thueTNCN,
        },
        {
          key: 'advance',
          label: '5. Tạm ứng trong tháng',
          amount: record.tamUng,
        },
        {
          key: 'other',
          label: '6. Khấu trừ khác',
          amount: record.khauTru,
        },
      ]
    : [];

  const totalDeduction = record
    ? record.tongBhNLD + record.thueTNCN + record.tamUng + record.khauTru
    : 0;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title="Phiếu lương của tôi"
        subtitle="Tra cứu chi tiết thu nhập, tiền công thực tế, bảo hiểm và thuế TNCN theo tháng"
      />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-border bg-card px-5 py-4 shadow-xs print:hidden">
        <div className="flex items-center gap-2">
          <Label htmlFor="payslip-month" className="whitespace-nowrap text-muted-foreground">
            Chọn tháng:
          </Label>
          <Input
            id="payslip-month"
            type="month"
            className="w-auto"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>

        {record && (
          <Button type="button" size="sm" onClick={() => window.print()}>
            <Printer className="size-3.5" aria-hidden="true" />
            In phiếu lương A4
          </Button>
        )}
      </div>

      {loading ? (
        <Card className="p-10 text-center text-muted-foreground">
          <CardContent className="flex flex-col items-center gap-3 p-0">
            <Skeleton className="h-5 w-48" />
            <p className="text-sm">Đang tải dữ liệu phiếu lương...</p>
          </CardContent>
        </Card>
      ) : payslipData?.locked ? (
        <Card className="mx-auto w-full max-w-[620px] border-orange-200 bg-orange-50 py-12 text-center">
          <CardContent className="flex flex-col items-center px-6">
            <Lock className="mb-3.5 size-11 text-orange-600" aria-hidden="true" />
            <h3 className="mb-2 text-lg font-extrabold text-orange-800">
              Phiếu lương tháng {month} chưa được mở xem
            </h3>
            <p className="mb-4 text-sm leading-relaxed text-orange-700">
              {payslipData.lockReason ||
                'Phiếu lương kỳ này đang được khóa để tổng hợp và kiểm tra. Vui lòng quay lại sau khi Admin kích hoạt mở xem.'}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={loadPayslip}>
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Kiểm tra lại trạng thái
            </Button>
          </CardContent>
        </Card>
      ) : !record ? (
        <Card className="py-10 text-center">
          <CardContent className="flex flex-col items-center px-6">
            <Receipt className="mb-3 size-10 text-slate-300" aria-hidden="true" />
            <h3 className="mb-1.5 text-lg font-semibold text-foreground">
              Chưa có phiếu lương tháng {month}
            </h3>
            <p className="text-sm text-muted-foreground">
              Phòng nhân sự chưa chốt bảng lương kỳ này hoặc tài khoản của bạn chưa được liên kết mã nhân viên.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="mx-auto w-full max-w-[780px] p-[30px] print:border-0 print:shadow-none">
          <CardContent className="p-0">
            {/* Header */}
            <div className="mb-6 text-center">
              <div className="text-xl font-extrabold tracking-wide text-success">
                CÔNG TY CỔ PHẦN DƯỢC KHOA (DK PHARMA)
              </div>
              <div className="text-xs text-muted-foreground">
                Lô III-1.3, đường D3, KCN Quế Võ 2, Phường Đào Viên, Thị xã Quế Võ, Tỉnh Bắc Ninh
              </div>
              <div className="mt-3 text-xl font-extrabold text-foreground">
                PHIẾU THANH TOÁN TIỀN LƯƠNG
              </div>
              <div className="text-sm italic text-success">
                Kỳ lương: Tháng {month.slice(5)}/{month.slice(0, 4)}
              </div>
            </div>

            {/* Thông tin nhân viên */}
            <div className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-2.5 rounded-[10px] border border-border bg-muted px-4.5 py-3.5 text-sm">
              <div>
                Họ và tên: <strong>{record.employeeName}</strong>
              </div>
              <div>
                Mã nhân viên: <strong>{record.employeeCode}</strong>
              </div>
              <div>
                Phòng ban: <strong>{record.departmentName}</strong>
              </div>
              <div>
                Số NPT giảm trừ: <strong>{record.soNPT} người</strong>
              </div>
              <div>
                Tài khoản nhận:{' '}
                <strong>
                  {record.stk ? `${record.nganHang} - ${record.stk}` : 'Tiền mặt'}
                </strong>
              </div>
            </div>

            {/* Card tổng kết ngày công */}
            <div className="mb-5 grid grid-cols-2 gap-2.5 text-center sm:grid-cols-5">
              {workdayStats.map((stat) => (
                <div
                  key={stat.key}
                  className={cn(
                    'rounded-lg border border-border p-2',
                    stat.cardClassName,
                  )}
                >
                  <span className={cn('text-xs text-muted-foreground', stat.labelClassName)}>
                    {stat.label}
                  </span>
                  <div className={cn('text-lg font-extrabold', stat.valueClassName)}>
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Bảng kê chi tiết thu nhập & trích trừ */}
            <div className="mb-5">
              <Table className="text-sm">
                <TableHeader>
                  <TableRow className="bg-secondary hover:bg-secondary">
                    <TableHead>Khoản mục</TableHead>
                    <TableHead className="text-right">Số tiền (VNĐ)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className="bg-muted font-bold hover:bg-muted">
                    <TableCell colSpan={2}>A. CÁC KHOẢN THU NHẬP</TableCell>
                  </TableRow>
                  {incomeRows.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell className="whitespace-normal">{row.label}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="border-t border-slate-300 font-bold text-blue-600">
                    <TableCell>TỔNG THU NHẬP (A)</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(record.gross)} đ
                    </TableCell>
                  </TableRow>

                  <TableRow className="bg-muted font-bold hover:bg-muted">
                    <TableCell colSpan={2}>B. CÁC KHOẢN KHẤU TRỪ</TableCell>
                  </TableRow>
                  {deductionRows.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell className="whitespace-normal">{row.label}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="border-t border-slate-300 font-bold text-destructive">
                    <TableCell>TỔNG KHẤU TRỪ (B)</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(totalDeduction)} đ
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>

            {/* Banner Thực lĩnh lớn */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-linear-to-br from-emerald-600 to-emerald-700 px-6 py-4.5 text-white">
              <div>
                <div className="text-sm font-bold tracking-wide uppercase">
                  THỰC LĨNH NHẬN VỀ (A - B)
                </div>
                <small className="text-xs italic opacity-90">
                  Đã trừ toàn bộ bảo hiểm bắt buộc và thuế thu nhập cá nhân
                </small>
              </div>
              <div className="text-3xl font-extrabold tabular-nums">
                {formatMoney(record.thucLinh)} đ
              </div>
            </div>

            <div className="text-center text-xs italic text-muted-foreground">
              * Phiếu lương là thông tin bảo mật cá nhân. Mọi thắc mắc xin phản hồi lại phòng Kế toán - Nhân sự trong vòng 03 ngày làm việc.
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
