import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Building,
  Check,
  Download,
  Edit2,
  Layers,
  type LucideIcon,
  Printer,
  Receipt,
  Search,
  Target,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { apiGet, apiPost } from '../api';
import PageHeader from '../components/PageHeader';
import useToast from '../hooks/useToast';
import { useOrgFilter } from '../hooks/useOrgFilter';
import { exportToExcel } from '../utils/export';
import { formatMoney, formatVND } from '../utils/format';

export interface Props {}

export interface PayrollSettings {
  bhxhNLD?: number;
  bhytNLD?: number;
  bhtnNLD?: number;
  [key: string]: unknown;
}

export interface PayrollRecord {
  stt?: number;
  employeeCode: string;
  machineUserId?: number | string;
  employeeName: string;
  departmentName: string;
  positionName?: string;
  isWorker: boolean;
  salaryP1: number;
  p2Percent?: number;
  kpiCN: number;
  kpiBP: number;
  luongHC: number;
  luongSP: number;
  skillGradeCode?: string;
  skillGradeName?: string;
  skillMultiplier: number;
  pieceworkRate: number;
  tongGio: number;
  gioHCSet?: number;
  gioSP?: number;
  luongCB: number;
  luongBH: number;
  pcChiuThue: number;
  pcKhongThue: number;
  soNPT: number;
  congThucTe: number;
  congNghiPhep: number;
  congHuongLuong: number;
  gioOT: number;
  gioCN?: number;
  gioLe?: number;
  tienOT: number;
  tienCN?: number;
  tienLe?: number;
  thuong: number;
  gross: number;
  noBH?: boolean;
  bhxhNLD: number;
  bhytNLD: number;
  bhtnNLD: number;
  tongBhNLD: number;
  giamTruGiaCanh: number;
  tnTinhThue: number;
  thueTNCN: number;
  tamUng: number;
  khauTru: number;
  thucLinh: number;
  chiPhiDN: number;
  stk?: string;
  nganHang?: string;
}

export interface PayrollTotals {
  totalEmployees?: number;
  totalWorkers?: number;
  totalGross?: number;
  totalLuongHC?: number;
  totalLuongSP?: number;
  totalTienOT?: number;
  totalThucLinh?: number;
  totalBhNLD?: number;
  totalBhDN?: number;
  totalThueTNCN?: number;
  totalChiPhiDN?: number;
  totalTamUng?: number;
  totalKhauTru?: number;
  totalGioOT?: number;
}

export interface PayrollMonthlyResponse {
  month?: string;
  settings?: PayrollSettings;
  departments?: string[];
  totals?: PayrollTotals;
  records?: PayrollRecord[];
}

interface MonthlyKpiApiItem {
  departmentName?: string | null;
  deptKpiRate?: number | null;
  employeeCode?: string | null;
  personalKpiRate?: number | null;
}

interface MonthlyKpiBatchItem {
  departmentName?: string;
  deptKpiRate?: number;
  employeeCode?: string;
  personalKpiRate?: number;
}

interface ExtraFormState {
  thuong: number | string;
  tamUng: number | string;
  khauTru: number | string;
  ghiChu: string;
}

interface KpiSummaryCardItem {
  key: string;
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  borderClass: string;
  accentTextClass: string;
}

const ALL_DEPTS_VALUE = '__all__';

const STICKY_COL_1 = 'sticky left-0 w-[48px] min-w-[48px] text-center';
const STICKY_COL_2 = 'sticky left-[48px] w-[84px] min-w-[84px]';
const STICKY_COL_3 =
  'sticky left-[132px] min-w-[160px] shadow-[2px_0_4px_rgba(0,0,0,0.04)]';

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    return String((err as { message?: unknown }).message ?? '');
  }
  return String(err);
}

interface ExtraEditDialogProps {
  month: string;
  editingExtra: PayrollRecord | null;
  extraForm: ExtraFormState;
  onChangeForm: (next: ExtraFormState) => void;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

function ExtraEditDialog({
  month,
  editingExtra,
  extraForm,
  onChangeForm,
  onClose,
  onSubmit,
}: ExtraEditDialogProps) {
  return (
    <Dialog
      open={Boolean(editingExtra)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[420px]">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12 text-left">
          <DialogTitle className="text-base font-bold">
            Thưởng / Tạm ứng tháng {month}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Cập nhật tiền thưởng, tạm ứng và khấu trừ khác trong tháng cho nhân viên
          </DialogDescription>
        </DialogHeader>

        {editingExtra && (
          <form onSubmit={onSubmit} className="space-y-4 p-5">
            <div>
              <span className="text-sm text-muted-foreground">Nhân viên:</span>
              <div className="text-base font-bold text-foreground">
                {editingExtra.employeeName} ({editingExtra.employeeCode})
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="extra-thuong">Tiền thưởng tháng (đ)</Label>
              <Input
                id="extra-thuong"
                type="number"
                step={50000}
                value={extraForm.thuong}
                onChange={(e) => onChangeForm({ ...extraForm, thuong: e.target.value })}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="extra-tam-ung">Tạm ứng trong tháng (đ)</Label>
              <Input
                id="extra-tam-ung"
                type="number"
                step={50000}
                value={extraForm.tamUng}
                onChange={(e) => onChangeForm({ ...extraForm, tamUng: e.target.value })}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="extra-khau-tru">Khấu trừ khác (đ)</Label>
              <Input
                id="extra-khau-tru"
                type="number"
                step={50000}
                value={extraForm.khauTru}
                onChange={(e) => onChangeForm({ ...extraForm, khauTru: e.target.value })}
              />
            </div>

            <DialogFooter className="pt-1">
              <Button type="button" variant="outline" onClick={onClose}>
                Hủy
              </Button>
              <Button type="submit">
                <Check className="size-4" aria-hidden="true" />
                Lưu thay đổi
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface MonthlyKpiDialogProps {
  open: boolean;
  month: string;
  departments: string[];
  records: PayrollRecord[];
  deptKpiInputs: Record<string, number>;
  empKpiInputs: Record<string, number>;
  kpiSearchEmp: string;
  kpiSaving: boolean;
  onOpenChange: (open: boolean) => void;
  onChangeDeptKpi: (deptName: string, value: number) => void;
  onChangeEmpKpi: (empCode: string, value: number) => void;
  onChangeSearchEmp: (value: string) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

function MonthlyKpiDialog({
  open,
  month,
  departments,
  records,
  deptKpiInputs,
  empKpiInputs,
  kpiSearchEmp,
  kpiSaving,
  onOpenChange,
  onChangeDeptKpi,
  onChangeEmpKpi,
  onChangeSearchEmp,
  onSubmit,
}: MonthlyKpiDialogProps) {
  const filteredEmployees = useMemo(() => {
    const q = kpiSearchEmp.toLowerCase();
    return records
      .filter((r) => {
        if (!kpiSearchEmp) return true;
        return (
          r.employeeName?.toLowerCase().includes(q) ||
          r.employeeCode?.toLowerCase().includes(q)
        );
      })
      .slice(0, 30);
  }, [records, kpiSearchEmp]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] w-[95%] flex-col gap-0 overflow-hidden p-0 sm:max-w-[680px]">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12 text-left">
          <DialogTitle className="flex items-center gap-2 text-[1.05rem] font-bold text-foreground">
            <Target className="size-[18px] shrink-0 text-success" aria-hidden="true" />
            <span>Thiết Lập KPI Tháng {month} (Cá Nhân & Bộ Phận)</span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            Thiết lập tỷ lệ KPI theo phòng ban và cá nhân cho kỳ lương tháng
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col overflow-y-auto p-5">
          <div className="mb-4 rounded-lg border border-border bg-muted p-3 text-xs text-slate-600">
            💡 <b>Nguyên tắc tính lương HC:</b>{' '}
            <code className="font-mono">
              HC = (Công/26) × Ngạch × %P2 × KPI Cá nhân × KPI Bộ phận
            </code>
            . Mức mặc định là <b>100%</b>.
          </div>

          {/* Phần 1: KPI Bộ Phận */}
          <div className="mb-5">
            <h4 className="mb-2.5 flex items-center gap-1.5 text-[0.92rem] font-extrabold text-slate-800">
              <Building className="size-[15px] text-blue-600" aria-hidden="true" />
              <span>1. Tỷ Lệ KPI Theo Phòng Ban / Phân Xưởng (%)</span>
            </h4>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2.5">
              {departments.map((d) => (
                <div key={d} className="rounded-lg border border-border bg-muted px-3 py-2">
                  <Label
                    htmlFor={`dept-kpi-${d}`}
                    className="mb-1 block text-xs font-semibold text-foreground"
                  >
                    {d}
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      id={`dept-kpi-${d}`}
                      type="number"
                      className="h-7 w-20 bg-card px-2 py-1 text-right text-[0.82rem] font-bold tabular-nums"
                      value={deptKpiInputs[d] ?? 100}
                      onChange={(e) => onChangeDeptKpi(d, Number(e.target.value))}
                      min={0}
                      max={200}
                    />
                    <span className="text-xs font-bold text-muted-foreground">%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Phần 2: KPI Cá Nhân */}
          <div className="mb-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-[0.92rem] font-extrabold text-slate-800">
                <Users className="size-[15px] text-success" aria-hidden="true" />
                <span>2. Tỷ Lệ KPI Riêng Theo Cá Nhân (%)</span>
              </h4>
              <Input
                type="text"
                className="h-7 w-[190px] px-2 py-1 text-xs"
                placeholder="Tìm tên, mã NV..."
                aria-label="Tìm tên hoặc mã nhân viên trong danh sách KPI"
                value={kpiSearchEmp}
                onChange={(e) => onChangeSearchEmp(e.target.value)}
              />
            </div>

            <div className="max-h-[200px] overflow-y-auto rounded-lg border border-border">
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="bg-muted hover:bg-muted">
                    <TableHead className="h-auto px-2.5 py-1.5 text-left">Nhân viên</TableHead>
                    <TableHead className="h-auto px-2.5 py-1.5 text-left">Phòng ban</TableHead>
                    <TableHead className="h-auto w-[130px] px-2.5 py-1.5 text-right">
                      KPI Cá nhân (%)
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEmployees.map((r) => (
                    <TableRow key={r.employeeCode}>
                      <TableCell className="px-2.5 py-1.5">
                        <strong>{r.employeeCode}</strong> - {r.employeeName}
                      </TableCell>
                      <TableCell className="px-2.5 py-1.5 text-muted-foreground">
                        {r.departmentName}
                      </TableCell>
                      <TableCell className="px-2.5 py-1.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Input
                            type="number"
                            aria-label={`KPI cá nhân cho ${r.employeeName}`}
                            className="h-7 w-[70px] px-1.5 py-0.5 text-right text-xs font-bold tabular-nums"
                            value={empKpiInputs[r.employeeCode] ?? Math.round(r.kpiCN * 100)}
                            onChange={(e) =>
                              onChangeEmpKpi(r.employeeCode, Number(e.target.value))
                            }
                            min={0}
                            max={200}
                          />
                          <span>%</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <DialogFooter className="border-t border-border pt-2.5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={kpiSaving}
              className="bg-success text-white hover:bg-success/90"
            >
              <Check className="size-4" aria-hidden="true" />
              <span>{kpiSaving ? 'Đang lưu...' : 'Lưu KPI & Tính Lại Lương'}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface PayslipPreviewDialogProps {
  month: string;
  payslip: PayrollRecord | null;
  onClose: () => void;
}

function PayslipPreviewDialog({ month, payslip, onClose }: PayslipPreviewDialogProps) {
  return (
    <Dialog
      open={Boolean(payslip)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[90vh] w-[95%] flex-col gap-0 overflow-hidden p-0 sm:max-w-[680px]">
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b border-border px-5 py-4 pr-12 text-left">
          <DialogTitle className="text-[1.05rem] font-bold text-success">
            PHIẾU LƯƠNG NHÂN VIÊN - THÁNG {month}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Chi tiết phiếu thanh toán tiền lương nhân viên chuẩn A4
          </DialogDescription>
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="size-3.5" aria-hidden="true" />
            <span>In phiếu</span>
          </Button>
        </DialogHeader>

        {payslip && (
          <div className="flex-1 overflow-y-auto p-6">
            {/* Header phiếu lương */}
            <div className="mb-[18px] text-center">
              <div className="text-xl font-extrabold tracking-wider text-success">
                CÔNG TY CỔ PHẦN DƯỢC KHOA (DK PHARMA)
              </div>
              <div className="text-[0.82rem] text-muted-foreground">
                Lô III-1.3, đường D3, KCN Quế Võ 2, Đào Viên, Quế Võ, Bắc Ninh
              </div>
              <div className="mt-2.5 text-[1.1rem] font-extrabold text-foreground">
                PHIẾU THANH TOÁN TIỀN LƯƠNG
              </div>
              <div className="text-[0.85rem] text-success italic">
                Kỳ lương: Tháng {month.slice(5)}/{month.slice(0, 4)}
              </div>
            </div>

            {/* Thông tin nhân viên */}
            <div className="mb-4 grid grid-cols-1 gap-2 rounded-lg border border-border bg-muted px-4 py-3 text-[0.85rem] sm:grid-cols-2">
              <div>
                Họ và tên: <strong>{payslip.employeeName}</strong>
              </div>
              <div>
                Mã nhân viên: <strong>{payslip.employeeCode}</strong>
              </div>
              <div>
                Phòng ban: <strong>{payslip.departmentName}</strong>
              </div>
              <div>
                Đối tượng:{' '}
                <strong>
                  {payslip.isWorker ? 'Công nhân sản xuất' : 'Nhân viên văn phòng'}
                </strong>
              </div>
              <div>
                Số người phụ thuộc: <strong>{payslip.soNPT}</strong>
              </div>
              <div>
                Số tài khoản: <strong>{payslip.stk || 'Tiền mặt'}</strong>
              </div>
              <div>
                Ngân hàng: <strong>{payslip.nganHang || '-'}</strong>
              </div>
              <div>
                Bậc thợ / Hệ số:{' '}
                <strong>
                  {payslip.isWorker
                    ? `${payslip.skillGradeName || 'Bậc 1/7'} (x${payslip.skillMultiplier})`
                    : '—'}
                </strong>
              </div>
            </div>

            {/* Tóm tắt công */}
            <div className="mb-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
              <div className="rounded-md border border-border p-1.5">
                <span className="text-xs text-muted-foreground">Công chuẩn</span>
                <div className="text-base font-extrabold tabular-nums">26</div>
              </div>
              <div className="rounded-md border border-border p-1.5">
                <span className="text-xs text-muted-foreground">Đi làm</span>
                <div className="text-base font-extrabold text-success tabular-nums">
                  {payslip.congThucTe}
                </div>
              </div>
              <div className="rounded-md border border-border p-1.5">
                <span className="text-xs text-muted-foreground">Phép</span>
                <div className="text-base font-extrabold tabular-nums">
                  {payslip.congNghiPhep}
                </div>
              </div>
              <div className="rounded-md border border-border p-1.5">
                <span className="text-xs text-muted-foreground">Làm thêm</span>
                <div className="text-base font-extrabold text-blue-600 tabular-nums">
                  {payslip.gioOT}h
                </div>
              </div>
              <div className="rounded-md border border-success bg-success-soft p-1.5">
                <span className="text-xs font-semibold text-success">Công hưởng</span>
                <div className="text-base font-extrabold text-success tabular-nums">
                  {payslip.congHuongLuong}
                </div>
              </div>
            </div>

            {/* Bảng chi tiết tiền */}
            <div className="mb-4">
              <Table className="text-[0.85rem]">
                <TableHeader>
                  <TableRow className="bg-secondary hover:bg-secondary">
                    <TableHead>Khoản mục</TableHead>
                    <TableHead className="text-right">Số tiền (VNĐ)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className="bg-muted font-bold hover:bg-muted">
                    <TableCell colSpan={2}>A. THU NHẬP (GROSS)</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="whitespace-normal">
                      <div>
                        <strong>1. Lương Hành Chính (HC)</strong>
                      </div>
                      <div className="text-[0.74rem] text-muted-foreground">
                        = ({payslip.congHuongLuong}/26) × Ngạch: {formatMoney(payslip.salaryP1)} đ
                        × P2: {payslip.p2Percent}% × KPI CN: {Math.round(payslip.kpiCN * 100)}% ×
                        KPI BP: {Math.round(payslip.kpiBP * 100)}%
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-bold text-emerald-800 tabular-nums">
                      {formatMoney(payslip.luongHC)}
                    </TableCell>
                  </TableRow>

                  <TableRow>
                    <TableCell className="whitespace-normal">
                      <div>
                        <strong>2. Lương Khoán Sản Phẩm (SP)</strong>
                      </div>
                      <div className="text-[0.74rem] text-muted-foreground">
                        {payslip.isWorker
                          ? `= Đơn giá: ${formatVND(payslip.pieceworkRate)}/h × Bậc (${payslip.skillGradeName}): x${payslip.skillMultiplier} × Tổng giờ: ${payslip.tongGio}h`
                          : 'Khối văn phòng / gián tiếp không áp dụng lương khoán SP'}
                      </div>
                    </TableCell>
                    <TableCell
                      className={cn(
                        'text-right font-bold tabular-nums',
                        payslip.isWorker ? 'text-info' : 'text-slate-400',
                      )}
                    >
                      {payslip.isWorker ? formatMoney(payslip.luongSP) : '0'}
                    </TableCell>
                  </TableRow>

                  <TableRow>
                    <TableCell className="whitespace-normal">
                      <div>
                        <strong>3. Tiền làm thêm giờ (OT)</strong>
                      </div>
                      <div className="text-[0.74rem] text-muted-foreground">
                        {payslip.isWorker
                          ? `= ${payslip.gioOT}h tăng ca × 50% × ${formatVND(payslip.pieceworkRate)}/h (Mặc định khoán)`
                          : `= ${payslip.gioOT}h tăng ca × 150% × Lương giờ hành chính`}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">
                      {formatMoney(payslip.tienOT)}
                    </TableCell>
                  </TableRow>

                  <TableRow>
                    <TableCell>4. Phụ cấp chịu thuế (trách nhiệm, xăng xe)</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(payslip.pcChiuThue)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>5. Phụ cấp không chịu thuế (ăn trưa)</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(payslip.pcKhongThue)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>6. Thưởng</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(payslip.thuong)}
                    </TableCell>
                  </TableRow>
                  <TableRow className="border-t border-slate-300 text-[0.92rem] font-extrabold text-blue-600">
                    <TableCell>TỔNG THU NHẬP (GROSS) (A)</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(payslip.gross)} đ
                    </TableCell>
                  </TableRow>

                  <TableRow className="bg-muted font-bold hover:bg-muted">
                    <TableCell colSpan={2}>B. CÁC KHOẢN TRÍCH TRỪ</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>
                      1. Bảo hiểm xã hội (8%) [Lương BH: {formatMoney(payslip.luongBH)}]
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(payslip.bhxhNLD)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>2. Bảo hiểm y tế (1.5%)</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(payslip.bhytNLD)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>3. Bảo hiểm thất nghiệp (1%)</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(payslip.bhtnNLD)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>4. Thuế thu nhập cá nhân (Biểu thuế 2026)</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(payslip.thueTNCN)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>5. Tạm ứng trong tháng</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(payslip.tamUng)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>6. Khấu trừ khác</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(payslip.khauTru)}
                    </TableCell>
                  </TableRow>
                  <TableRow className="border-t border-slate-300 font-bold text-red-600">
                    <TableCell>TỔNG KHẤU TRỪ (B)</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(
                        payslip.tongBhNLD + payslip.thueTNCN + payslip.tamUng + payslip.khauTru,
                      )}{' '}
                      đ
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>

            {/* Thực lĩnh Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-gradient-to-br from-emerald-600 to-emerald-700 px-5 py-3.5 text-white">
              <div>
                <div className="text-[0.85rem] tracking-wide uppercase">
                  THỰC LĨNH CHUYỂN KHOẢN (A - B)
                </div>
                <small className="italic opacity-90">
                  Đã đối soát đầy đủ Lương HC, Lương Khoán SP, OT và Bảo hiểm
                </small>
              </div>
              <div className="text-[1.6rem] font-extrabold tabular-nums">
                {formatMoney(payslip.thucLinh)} đ
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function PayrollPage(_props: Props) {
  const { showToast } = useToast();
  const {
    companies,
    selectedCompany,
    setSelectedCompany,
    matchesCompany,
    filterDepartments,
    isDeptInCompany,
  } = useOrgFilter();
  const [month, setMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [department, setDepartment] = useState<string>('');
  const [departments, setDepartments] = useState<string[]>([]);
  const [payrollData, setPayrollData] = useState<PayrollMonthlyResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modal Sửa Thưởng / Tạm ứng
  const [editingExtra, setEditingExtra] = useState<PayrollRecord | null>(null);
  const [extraForm, setExtraForm] = useState<ExtraFormState>({
    thuong: 0,
    tamUng: 0,
    khauTru: 0,
    ghiChu: '',
  });

  // Modal Phiếu lương preview
  const [selectedPayslip, setSelectedPayslip] = useState<PayrollRecord | null>(null);

  // Modal Thiết lập KPI Tháng (KPI Cá nhân & KPI Bộ phận)
  const [kpiModalOpen, setKpiModalOpen] = useState<boolean>(false);
  const [deptKpiInputs, setDeptKpiInputs] = useState<Record<string, number>>({});
  const [empKpiInputs, setEmpKpiInputs] = useState<Record<string, number>>({});
  const [kpiSearchEmp, setKpiSearchEmp] = useState<string>('');
  const [kpiSaving, setKpiSaving] = useState<boolean>(false);

  const loadPayroll = useCallback(async () => {
    try {
      setLoading(true);
      const url = `/api/v1/payroll/monthly?month=${month}${
        department ? `&department=${encodeURIComponent(department)}` : ''
      }`;
      const res = await apiGet<PayrollMonthlyResponse>(url);
      setPayrollData(res);
      if (res?.departments) setDepartments(res.departments);
    } catch (err: unknown) {
      showToast(`Lỗi tải bảng lương: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [month, department, showToast]);

  const loadKpis = useCallback(async () => {
    try {
      const res = await apiGet<MonthlyKpiApiItem[] | null>(
        `/api/v1/payroll/monthly-kpi?month=${month}`,
      );
      const deptMap: Record<string, number> = {};
      const empMap: Record<string, number> = {};
      (res || []).forEach((item) => {
        if (item.departmentName && item.deptKpiRate != null) {
          deptMap[item.departmentName] = Math.round(item.deptKpiRate * 100);
        }
        if (item.employeeCode && item.personalKpiRate != null) {
          empMap[item.employeeCode] = Math.round(item.personalKpiRate * 100);
        }
      });
      // Khởi tạo 100% cho các phòng ban chưa có
      departments.forEach((d) => {
        if (deptMap[d] === undefined) deptMap[d] = 100;
      });
      setDeptKpiInputs(deptMap);
      setEmpKpiInputs(empMap);
    } catch (err: unknown) {
      showToast(`Lỗi tải KPI tháng: ${getErrorMessage(err)}`, 'error');
    }
  }, [month, departments, showToast]);

  const handleOpenKpiModal = async () => {
    await loadKpis();
    setKpiModalOpen(true);
  };

  const handleSaveKpis = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setKpiSaving(true);
      const items: MonthlyKpiBatchItem[] = [];
      // Bộ phận
      Object.entries(deptKpiInputs).forEach(([deptName, pct]) => {
        items.push({
          departmentName: deptName,
          deptKpiRate: Number(pct) / 100,
        });
      });
      // Cá nhân
      Object.entries(empKpiInputs).forEach(([empCode, pct]) => {
        items.push({
          employeeCode: empCode,
          personalKpiRate: Number(pct) / 100,
        });
      });

      await apiPost('/api/v1/payroll/monthly-kpi/batch', {
        monthPeriod: month,
        items,
      });

      showToast(`Đã lưu KPI tháng ${month} thành công!`, 'success');
      setKpiModalOpen(false);
      void loadPayroll();
    } catch (err: unknown) {
      showToast(`Lỗi lưu KPI: ${getErrorMessage(err)}`, 'error');
    } finally {
      setKpiSaving(false);
    }
  };

  useEffect(() => {
    void loadPayroll();
  }, [loadPayroll]);

  const handleOpenEditExtra = (row: PayrollRecord) => {
    setEditingExtra(row);
    setExtraForm({
      thuong: row.thuong || 0,
      tamUng: row.tamUng || 0,
      khauTru: row.khauTru || 0,
      ghiChu: '',
    });
  };

  const handleSaveExtra = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingExtra) return;
    try {
      await apiPost('/api/v1/payroll/extra', {
        monthPeriod: month,
        employeeCode: editingExtra.employeeCode,
        thuong: Number(extraForm.thuong),
        tamUng: Number(extraForm.tamUng),
        khauTru: Number(extraForm.khauTru),
        ghiChu: extraForm.ghiChu,
      });
      showToast(`Đã cập nhật thưởng/tạm ứng cho ${editingExtra.employeeName}`, 'success');
      setEditingExtra(null);
      void loadPayroll();
    } catch (err: unknown) {
      showToast(`Lỗi lưu: ${getErrorMessage(err)}`, 'error');
    }
  };

  const filteredRecords = useMemo(
    () =>
      (payrollData?.records || []).filter((r) => {
        if (!matchesCompany(r.departmentName)) return false;
        const q = searchQuery.toLowerCase().trim();
        if (!q) return true;
        return (
          r.employeeName?.toLowerCase().includes(q) ||
          r.employeeCode?.toLowerCase().includes(q) ||
          r.departmentName?.toLowerCase().includes(q)
        );
      }),
    [payrollData?.records, searchQuery, matchesCompany],
  );

  const handleExportCSV = () => {
    if (!payrollData?.records?.length) {
      showToast('Không có dữ liệu để xuất', 'warning');
      return;
    }
    const headers = [
      'STT',
      'Mã NV',
      'Họ và tên',
      'Phòng ban',
      'Vai trò',
      'Lương ngạch (P1)',
      'Tỷ lệ %P2',
      'KPI cá nhân (%)',
      'KPI bộ phận (%)',
      'Công hưởng lương',
      'Lương hành chính (HC)',
      'Bậc tay nghề',
      'Hệ số bậc',
      'Đơn giá khoán (đ/h)',
      'Giờ HC (set)',
      'Giờ khoán SP',
      'Lương khoán SP (SP)',
      'PC chịu thuế',
      'PC không thuế',
      'Giờ OT',
      'Tiền OT',
      'Giờ Làm thêm CN',
      'Tiền Làm thêm CN',
      'Giờ Làm thêm Lễ',
      'Tiền Làm thêm Lễ',
      'Thưởng',
      'Tổng Gross',
      'Lương đóng BH',
      'BHXH (8%)',
      'BHYT (1.5%)',
      'BHTN (1%)',
      'Tổng BH NLĐ',
      'Giảm trừ gia cảnh',
      'Thu nhập tính thuế',
      'Thuế TNCN',
      'Tạm ứng',
      'Khấu trừ khác',
      'THỰC LĨNH',
      'Chi phí Doanh nghiệp',
    ];
    const rows = filteredRecords.map((r, i) => [
      i + 1,
      r.employeeCode,
      r.employeeName,
      r.departmentName,
      r.positionName || (r.isWorker ? 'Công nhân' : 'Nhân viên'),
      r.salaryP1 || r.luongCB,
      r.p2Percent,
      Math.round(r.kpiCN * 100),
      Math.round(r.kpiBP * 100),
      r.congHuongLuong,
      r.luongHC,
      r.isWorker ? r.skillGradeName || r.skillGradeCode : '—',
      r.isWorker ? r.skillMultiplier : '—',
      r.isWorker ? r.pieceworkRate : 0,
      r.isWorker ? r.gioHCSet || 0 : 0,
      r.isWorker ? (r.gioSP ?? r.tongGio) : 0,
      r.luongSP,
      r.pcChiuThue,
      r.pcKhongThue,
      r.gioOT,
      r.tienOT,
      r.gioCN || 0,
      r.tienCN || 0,
      r.gioLe || 0,
      r.tienLe || 0,
      r.thuong,
      r.gross,
      r.luongBH,
      r.bhxhNLD,
      r.bhytNLD,
      r.bhtnNLD,
      r.tongBhNLD,
      r.giamTruGiaCanh,
      r.tnTinhThue,
      r.thueTNCN,
      r.tamUng,
      r.khauTru,
      r.thucLinh,
      r.chiPhiDN,
    ]);
    exportToExcel(`Bang_Luong_DKPharma_${month}`, headers, rows, `Bang_Luong_${month}`);
    showToast('Đã xuất file Excel (.xlsx) thành công', 'success');
  };

  const totals = payrollData?.totals || {};
  const cleanDepartments = useMemo(
    () => departments.filter((d) => Boolean(d && d.trim() !== '')),
    [departments],
  );
  const deptOptions = useMemo(
    () =>
      department && !cleanDepartments.includes(department)
        ? [department, ...cleanDepartments]
        : cleanDepartments,
    [department, cleanDepartments],
  );

  const bhNldPercent = payrollData?.settings
    ? Number(payrollData.settings.bhxhNLD ?? 8) +
      Number(payrollData.settings.bhytNLD ?? 1.5) +
      Number(payrollData.settings.bhtnNLD ?? 1)
    : 10.5;

  const kpiCards: KpiSummaryCardItem[] = [
    {
      key: 'thuc-linh',
      label: 'TỔNG THỰC LĨNH',
      value: formatMoney(totals.totalThucLinh),
      hint: `${totals.totalEmployees || 0} người hưởng lương (${totals.totalWorkers || 0} công nhân)`,
      icon: Wallet,
      borderClass: 'border-l-success',
      accentTextClass: 'text-success',
    },
    {
      key: 'gross',
      label: 'TỔNG GROSS (THU NHẬP)',
      value: formatMoney(totals.totalGross),
      hint: `Bình quân: ${formatMoney(
        totals.totalEmployees ? (totals.totalGross || 0) / totals.totalEmployees : 0,
      )} đ/người`,
      icon: TrendingUp,
      borderClass: 'border-l-blue-600',
      accentTextClass: 'text-blue-600',
    },
    {
      key: 'luong-sp',
      label: '🏭 LƯƠNG KHOÁN SP',
      value: formatMoney(totals.totalLuongSP),
      hint: `Áp dụng cho ${totals.totalWorkers || 0} công nhân theo giờ công`,
      icon: Award,
      borderClass: 'border-l-info',
      accentTextClass: 'text-info',
    },
    {
      key: 'luong-hc',
      label: '📌 LƯƠNG HÀNH CHÍNH (HC)',
      value: formatMoney(totals.totalLuongHC),
      hint: 'Theo Ngạch P1 × %P2 × KPI cá nhân & BP',
      icon: Layers,
      borderClass: 'border-l-violet-600',
      accentTextClass: 'text-violet-600',
    },
    {
      key: 'chi-phi-dn',
      label: 'CHI PHÍ DOANH NGHIỆP',
      value: formatMoney(totals.totalChiPhiDN),
      hint: `BH trích nộp: ${formatMoney(totals.totalBhDN || 0)} đ`,
      icon: Building,
      borderClass: 'border-l-orange-600',
      accentTextClass: 'text-orange-600',
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title="Bảng thanh toán tiền lương"
        subtitle={`Kỳ lương tháng ${month} · Tích hợp Lương Hành Chính (HC) + Lương Khoán Sản Phẩm (SP) & Thuế TNCN 2026`}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card
              key={card.key}
              className={cn('gap-0 border-l-4 py-0 shadow-sm', card.borderClass)}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-[0.85rem] text-muted-foreground">
                  <span>{card.label}</span>
                  <Icon size={18} className={card.accentTextClass} aria-hidden="true" />
                </div>
                <div
                  className={cn(
                    'mt-1.5 mb-0.5 text-2xl font-extrabold tabular-nums',
                    card.accentTextClass,
                  )}
                >
                  {card.value} <small className="text-[0.85rem]">đ</small>
                </div>
                <div className="text-[0.78rem] text-muted-foreground">{card.hint}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Bộ lọc thanh công cụ */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-5 py-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Label
              htmlFor="payroll-month"
              className="text-[0.85rem] font-semibold whitespace-nowrap text-muted-foreground"
            >
              Kỳ lương:
            </Label>
            <Input
              id="payroll-month"
              type="month"
              className="w-auto bg-muted/50"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>

          {companies.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Label
                htmlFor="payroll-company"
                className="text-[0.85rem] font-semibold whitespace-nowrap text-muted-foreground"
              >
                Công ty:
              </Label>
              <Select
                value={selectedCompany || '__all_companies__'}
                onValueChange={(val) => {
                  const next = val === '__all_companies__' ? '' : val;
                  setSelectedCompany(next);
                  if (next && department && !isDeptInCompany(next, department)) {
                    setDepartment('');
                  }
                }}
              >
                <SelectTrigger id="payroll-company" className="min-w-[180px] bg-muted/50">
                  <SelectValue placeholder="Tất cả công ty" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="__all_companies__">Tất cả công ty</SelectItem>
                  {companies.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <Label
              htmlFor="payroll-dept"
              className="text-[0.85rem] font-semibold whitespace-nowrap text-muted-foreground"
            >
              Phòng ban:
            </Label>
            <Select
              value={department || ALL_DEPTS_VALUE}
              onValueChange={(val) => setDepartment(val === ALL_DEPTS_VALUE ? '' : val)}
            >
              <SelectTrigger id="payroll-dept" className="min-w-[180px] bg-muted/50">
                <SelectValue placeholder="Tất cả phòng ban" />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={ALL_DEPTS_VALUE}>Tất cả phòng ban</SelectItem>
                {filterDepartments(deptOptions).map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="relative">
            <Search
              size={15}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
            />
            <Input
              type="text"
              className="w-[220px] bg-muted/50 pl-8"
              placeholder="Tìm theo tên, mã NV..."
              aria-label="Tìm theo tên, mã NV"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleOpenKpiModal}
            className="bg-success text-white hover:bg-success/90"
          >
            <Target size={14} aria-hidden="true" />
            <span>Nhập KPI Tháng</span>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExportCSV}>
            <Download size={14} aria-hidden="true" />
            <span>Xuất Excel</span>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/tinh-gross-net">Gross ⇄ Net</Link>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" />
            <span>In</span>
          </Button>
        </div>
      </div>

      {/* Bảng lương chi tiết */}
      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="p-0">
          <Table className="text-[0.82rem] whitespace-nowrap">
            <TableHeader>
              <TableRow className="border-b-2 border-border bg-muted hover:bg-muted">
                <TableHead className={cn(STICKY_COL_1, 'z-30 bg-muted')}>STT</TableHead>
                <TableHead className={cn(STICKY_COL_2, 'z-30 bg-muted')}>Mã NV</TableHead>
                <TableHead className={cn(STICKY_COL_3, 'z-30 bg-muted')}>Họ và tên</TableHead>
                <TableHead>Phòng ban</TableHead>
                <TableHead className="text-center">Vai trò</TableHead>
                <TableHead className="text-right">Ngạch (P1)</TableHead>
                <TableHead className="text-center">%P2</TableHead>
                <TableHead className="text-center">Công</TableHead>
                <TableHead className="bg-emerald-50 text-right font-bold text-emerald-800">
                  Lương HC
                </TableHead>
                <TableHead className="bg-sky-50 text-right font-bold text-sky-700">
                  Khoán SP
                </TableHead>
                <TableHead className="text-center">Giờ OT</TableHead>
                <TableHead className="text-right">Tiền OT</TableHead>
                <TableHead className="bg-orange-50 text-center text-orange-700">
                  Làm thêm CN
                </TableHead>
                <TableHead className="bg-danger-soft text-center text-red-600">
                  Làm thêm Lễ
                </TableHead>
                <TableHead className="bg-warning-soft text-right">Thưởng</TableHead>
                <TableHead className="text-right font-extrabold text-blue-600">Tổng Gross</TableHead>
                <TableHead className="text-right">Lương BH</TableHead>
                <TableHead className="text-right text-violet-600">
                  BH NLĐ ({bhNldPercent}%)
                </TableHead>
                <TableHead className="text-right">Thuế TNCN</TableHead>
                <TableHead className="bg-red-100 text-right">Tạm ứng</TableHead>
                <TableHead className="bg-red-100 text-right">Khấu trừ</TableHead>
                <TableHead className="bg-success-soft text-right text-[0.9rem] font-extrabold text-success">
                  THỰC LĨNH
                </TableHead>
                <TableHead className="text-right">Chi phí DN</TableHead>
                <TableHead className="text-center">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={24} className="py-8 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-full max-w-md space-y-2">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="mx-auto h-4 w-4/5" />
                      </div>
                      <span className="text-sm text-muted-foreground">
                        Đang tính toán bảng lương theo kết quả chấm công...
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredRecords.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={24} className="py-8 text-center text-muted-foreground">
                    Không có bản ghi nào phù hợp
                  </TableCell>
                </TableRow>
              ) : (
                filteredRecords.map((r, idx) => (
                  <TableRow key={r.employeeCode} className="group border-b border-slate-100">
                    <TableCell
                      className={cn(STICKY_COL_1, 'z-10 bg-card tabular-nums group-hover:bg-muted')}
                    >
                      {idx + 1}
                    </TableCell>
                    <TableCell
                      className={cn(STICKY_COL_2, 'z-10 bg-card font-bold group-hover:bg-muted')}
                    >
                      {r.employeeCode}
                    </TableCell>
                    <TableCell
                      className={cn(STICKY_COL_3, 'z-10 bg-card font-semibold group-hover:bg-muted')}
                    >
                      {r.employeeName}
                    </TableCell>
                    <TableCell>{r.departmentName}</TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant="outline"
                        className={cn(
                          'rounded-md px-2 py-0.5 text-[0.72rem] font-bold',
                          r.isWorker
                            ? 'border-emerald-300 bg-emerald-100 text-emerald-700'
                            : 'border-border bg-secondary text-slate-600',
                        )}
                      >
                        {r.positionName || (r.isWorker ? 'Công nhân' : 'Nhân viên')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(r.salaryP1 || r.luongCB)}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      <span
                        className={cn(
                          'font-bold',
                          (r.p2Percent ?? 0) >= 100 ? 'text-success' : 'text-muted-foreground',
                        )}
                      >
                        {r.p2Percent ?? 0}%
                      </span>
                    </TableCell>
                    <TableCell className="text-center font-bold">
                      <Badge
                        variant="secondary"
                        className="bg-success-soft font-bold text-success tabular-nums"
                      >
                        {r.congHuongLuong}
                      </Badge>
                    </TableCell>
                    <TableCell className="bg-emerald-50 text-right font-bold text-emerald-800 tabular-nums">
                      <span
                        title={`HC = (${r.congHuongLuong}/26) × ${formatMoney(r.salaryP1)} × ${r.p2Percent}% × KPI cá nhân (${Math.round(r.kpiCN * 100)}%) × KPI BP (${Math.round(r.kpiBP * 100)}%)`}
                      >
                        {formatMoney(r.luongHC)}
                      </span>
                    </TableCell>
                    <TableCell
                      className={cn(
                        'bg-sky-50 text-right font-bold tabular-nums',
                        r.isWorker ? 'text-info' : 'text-slate-400',
                      )}
                    >
                      {r.isWorker ? (
                        <span
                          title={`SP = Đơn giá: ${formatVND(r.pieceworkRate)}/h × Bậc thợ (${r.skillGradeName}): x${r.skillMultiplier} × ${r.tongGio} giờ làm`}
                        >
                          {formatMoney(r.luongSP)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {r.gioOT > 0 ? `${r.gioOT}h` : '-'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(r.tienOT)}
                    </TableCell>
                    <TableCell className="bg-orange-50 text-right text-orange-700 tabular-nums">
                      {(r.gioCN ?? 0) > 0 ? (
                        <div>
                          <div className="font-bold">{formatMoney(r.tienCN || 0)}</div>
                          <div className="text-[0.7rem]">({r.gioCN}h)</div>
                        </div>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell className="bg-danger-soft text-right text-red-600 tabular-nums">
                      {(r.gioLe ?? 0) > 0 ? (
                        <div>
                          <div className="font-bold">{formatMoney(r.tienLe || 0)}</div>
                          <div className="text-[0.7rem]">({r.gioLe}h)</div>
                        </div>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell className="bg-amber-50 text-right font-semibold tabular-nums">
                      {formatMoney(r.thuong)}
                    </TableCell>
                    <TableCell className="text-right font-extrabold text-blue-600 tabular-nums">
                      {formatMoney(r.gross)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(r.luongBH)}
                    </TableCell>
                    <TableCell className="text-right text-violet-600 tabular-nums">
                      {r.noBH ? (
                        <Badge
                          variant="outline"
                          className="border-red-200 bg-danger-soft text-[0.7rem] font-semibold text-destructive"
                        >
                          Không đóng
                        </Badge>
                      ) : (
                        formatMoney(r.tongBhNLD)
                      )}
                    </TableCell>
                    <TableCell
                      className={cn(
                        'text-right tabular-nums',
                        r.thueTNCN > 0 ? 'text-orange-600' : 'text-slate-400',
                      )}
                    >
                      {formatMoney(r.thueTNCN)}
                    </TableCell>
                    <TableCell className="bg-danger-soft text-right tabular-nums">
                      {formatMoney(r.tamUng)}
                    </TableCell>
                    <TableCell className="bg-danger-soft text-right tabular-nums">
                      {formatMoney(r.khauTru)}
                    </TableCell>
                    <TableCell className="bg-success-soft text-right text-[0.9rem] font-extrabold text-success tabular-nums">
                      {formatMoney(r.thucLinh)} đ
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {formatMoney(r.chiPhiDN)}
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex justify-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          title="Nhập thưởng & Tạm ứng"
                          aria-label={`Nhập thưởng và tạm ứng cho ${r.employeeName}`}
                          onClick={() => handleOpenEditExtra(r)}
                        >
                          <Edit2 className="size-3.5 text-blue-600" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          title="Xem Phiếu Lương"
                          aria-label={`Xem phiếu lương của ${r.employeeName}`}
                          onClick={() => setSelectedPayslip(r)}
                        >
                          <Receipt className="size-3.5 text-success" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            {filteredRecords.length > 0 && (
              <TableFooter className="border-t-2 border-slate-300 bg-muted font-extrabold">
                <TableRow className="bg-muted hover:bg-muted">
                  <TableCell colSpan={5} className="sticky left-0 z-20 bg-muted text-center">
                    TỔNG CỘNG ({filteredRecords.length} người · {totals.totalWorkers || 0} công
                    nhân)
                  </TableCell>
                  <TableCell className="text-right">-</TableCell>
                  <TableCell className="text-center">-</TableCell>
                  <TableCell className="text-center">-</TableCell>
                  <TableCell className="bg-emerald-50 text-right text-emerald-800 tabular-nums">
                    {formatMoney(totals.totalLuongHC)}
                  </TableCell>
                  <TableCell className="bg-sky-50 text-right text-info tabular-nums">
                    {formatMoney(totals.totalLuongSP)}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">{totals.totalGioOT}h</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(totals.totalTienOT)}
                  </TableCell>
                  <TableCell className="bg-orange-50 text-right text-orange-700">-</TableCell>
                  <TableCell className="bg-danger-soft text-right text-red-600">-</TableCell>
                  <TableCell className="bg-warning-soft text-right">-</TableCell>
                  <TableCell className="text-right text-blue-600 tabular-nums">
                    {formatMoney(totals.totalGross)}
                  </TableCell>
                  <TableCell className="text-right">-</TableCell>
                  <TableCell className="text-right text-violet-600 tabular-nums">
                    {formatMoney(totals.totalBhNLD)}
                  </TableCell>
                  <TableCell className="text-right text-orange-600 tabular-nums">
                    {formatMoney(totals.totalThueTNCN)}
                  </TableCell>
                  <TableCell className="bg-red-100 text-right tabular-nums">
                    {formatMoney(totals.totalTamUng)}
                  </TableCell>
                  <TableCell className="bg-red-100 text-right tabular-nums">
                    {formatMoney(totals.totalKhauTru)}
                  </TableCell>
                  <TableCell className="bg-success-soft text-right text-[0.95rem] text-success tabular-nums">
                    {formatMoney(totals.totalThucLinh)} đ
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(totals.totalChiPhiDN)}
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </CardContent>
      </Card>

      <ExtraEditDialog
        month={month}
        editingExtra={editingExtra}
        extraForm={extraForm}
        onChangeForm={setExtraForm}
        onClose={() => setEditingExtra(null)}
        onSubmit={handleSaveExtra}
      />

      <MonthlyKpiDialog
        open={kpiModalOpen}
        month={month}
        departments={cleanDepartments}
        records={payrollData?.records || []}
        deptKpiInputs={deptKpiInputs}
        empKpiInputs={empKpiInputs}
        kpiSearchEmp={kpiSearchEmp}
        kpiSaving={kpiSaving}
        onOpenChange={setKpiModalOpen}
        onChangeDeptKpi={(deptName, value) =>
          setDeptKpiInputs((prev) => ({ ...prev, [deptName]: value }))
        }
        onChangeEmpKpi={(empCode, value) =>
          setEmpKpiInputs((prev) => ({ ...prev, [empCode]: value }))
        }
        onChangeSearchEmp={setKpiSearchEmp}
        onSubmit={handleSaveKpis}
      />

      <PayslipPreviewDialog
        month={month}
        payslip={selectedPayslip}
        onClose={() => setSelectedPayslip(null)}
      />
    </div>
  );
}
