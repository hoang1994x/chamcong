import { useCallback, useEffect, useState } from 'react';
import { Lock, Save, Unlock } from 'lucide-react';
import { apiGet, apiPost, thisMonthStr } from '../../api';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  getErrorMessage,
  type EmployeeOption,
  type PayslipAccessConfig,
  type PayslipHistoryRow,
  type ShowToastFn,
} from './types';

interface PayslipAccessTabProps {
  role?: string;
  showToast: ShowToastFn;
}

const PAYSLIP_ROLES: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'employee', label: 'Nhân viên / Công nhân' },
  { key: 'manager', label: 'Quản lý / Quản đốc xưởng' },
  { key: 'hr', label: 'HR / Chấm công' },
  { key: 'director', label: 'Ban Giám Đốc' },
];

export default function PayslipAccessTab({ role, showToast }: PayslipAccessTabProps) {
  const [payslipMonth, setPayslipMonth] = useState<string>(() => thisMonthStr());
  const [payslipConfig, setPayslipConfig] = useState<PayslipAccessConfig>(() => ({
    monthPeriod: thisMonthStr(),
    isOpen: false,
    allowedRoles: ['employee', 'manager', 'hr', 'director'],
    allowedDepartments: [],
    noticeMessage:
      'Phiếu lương tháng này đang được khóa để kiểm tra. Vui lòng chờ Admin kích hoạt mở xem.',
  }));
  const [payslipHistory, setPayslipHistory] = useState<PayslipHistoryRow[]>([]);
  const [allDeptsForPayslip, setAllDeptsForPayslip] = useState<string[]>([]);
  const [savingPayslipAccess, setSavingPayslipAccess] = useState<boolean>(false);

  const loadPayslipAccess = useCallback(
    async (month: string) => {
      try {
        const [cfg, hist, emps] = await Promise.all([
          apiGet<PayslipAccessConfig | null>(`/api/v1/payroll/payslip-access?month=${month}`),
          apiGet<PayslipHistoryRow[] | null>('/api/v1/payroll/payslip-access'),
          apiGet<EmployeeOption[] | { records?: EmployeeOption[] }>('/api/v1/employees').catch(
            () => [] as EmployeeOption[],
          ),
        ]);
        if (cfg) setPayslipConfig(cfg);
        if (Array.isArray(hist)) setPayslipHistory(hist);
        const empArr = Array.isArray(emps) ? emps : emps?.records || [];
        const dSet = new Set<string>();
        empArr.forEach((e) => {
          const d = (e.departmentName || e.TenPhongBan || '').trim();
          if (d) dSet.add(d);
        });
        setAllDeptsForPayslip(Array.from(dSet).sort());
      } catch (err: unknown) {
        showToast(`Lỗi tải cấu hình phiếu lương: ${getErrorMessage(err)}`, 'error');
      }
    },
    [showToast],
  );

  useEffect(() => {
    if (role === 'admin') {
      void loadPayslipAccess(payslipMonth);
    }
  }, [payslipMonth, role, loadPayslipAccess]);

  const handleSavePayslipAccess = async (overrideOpen?: boolean) => {
    try {
      setSavingPayslipAccess(true);
      const nextIsOpen =
        typeof overrideOpen === 'boolean' ? overrideOpen : payslipConfig.isOpen;
      const saved = await apiPost<PayslipAccessConfig>('/api/v1/payroll/payslip-access', {
        monthPeriod: payslipMonth,
        isOpen: nextIsOpen,
        allowedRoles: payslipConfig.allowedRoles || [],
        allowedDepartments: payslipConfig.allowedDepartments || [],
        noticeMessage: payslipConfig.noticeMessage || '',
      });
      setPayslipConfig(saved);
      showToast(
        nextIsOpen
          ? `Đã MỞ xem Phiếu lương tháng ${payslipMonth}!`
          : `Đã KHÓA xem Phiếu lương tháng ${payslipMonth}!`,
        nextIsOpen ? 'success' : 'info',
      );
      void loadPayslipAccess(payslipMonth);
    } catch (err: unknown) {
      showToast(`Lỗi lưu cấu hình phiếu lương: ${getErrorMessage(err)}`, 'error');
    } finally {
      setSavingPayslipAccess(false);
    }
  };

  const togglePayslipRole = (rKey: string) => {
    setPayslipConfig((prev) => {
      const cur = prev.allowedRoles || [];
      const next = cur.includes(rKey) ? cur.filter((k) => k !== rKey) : [...cur, rKey];
      return { ...prev, allowedRoles: next };
    });
  };

  const togglePayslipDept = (deptName: string) => {
    setPayslipConfig((prev) => {
      const cur = prev.allowedDepartments || [];
      const next = cur.includes(deptName)
        ? cur.filter((d) => d !== deptName)
        : [...cur, deptName];
      return { ...prev, allowedDepartments: next };
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-4',
          payslipConfig.isOpen
            ? 'border-success/30 bg-success-soft'
            : 'border-warning/30 bg-warning-soft',
        )}
      >
        <div className="flex items-center gap-3">
          {payslipConfig.isOpen ? (
            <Unlock className="size-6 shrink-0 text-success" aria-hidden="true" />
          ) : (
            <Lock className="size-6 shrink-0 text-warning" aria-hidden="true" />
          )}
          <div>
            <div className="text-base font-extrabold text-foreground">
              Trạng thái Phiếu lương tháng {payslipMonth}:{' '}
              <span className={payslipConfig.isOpen ? 'text-success' : 'text-warning'}>
                {payslipConfig.isOpen ? 'ĐANG MỞ CHO PHÉP XEM' : 'ĐANG KHÓA (CHƯA CÔNG BỐ)'}
              </span>
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              Mặc định phiếu lương các tháng đều bị khóa. Chỉ khi Admin kích hoạt mở, các thành phần được chọn mới xem được.
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Input
            type="month"
            aria-label="Chọn tháng cấu hình phiếu lương"
            className="w-40 bg-card"
            value={payslipMonth}
            onChange={(e) => setPayslipMonth(e.target.value)}
          />
          <Button
            type="button"
            disabled={savingPayslipAccess}
            variant={payslipConfig.isOpen ? 'destructive' : 'default'}
            className={cn(
              !payslipConfig.isOpen && 'bg-success text-white hover:bg-success/90',
            )}
            onClick={() => handleSavePayslipAccess(!payslipConfig.isOpen)}
          >
            {payslipConfig.isOpen ? (
              <>
                <Lock className="size-4" aria-hidden="true" /> Khóa lại ngay
              </>
            ) : (
              <>
                <Unlock className="size-4" aria-hidden="true" /> Kích hoạt Mở xem ngay
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Chọn thành phần vai trò & phòng ban được phép xem */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="gap-3 py-4 shadow-none">
          <CardContent className="px-4">
            <div className="mb-2.5 text-sm font-bold text-foreground">
              1. Thành phần được phép xem khi Mở:
            </div>
            <div className="flex flex-col gap-2">
              {PAYSLIP_ROLES.map((r) => {
                const checked = (payslipConfig.allowedRoles || []).includes(r.key);
                const checkboxId = `payslip-role-${r.key}`;
                return (
                  <Label
                    key={r.key}
                    htmlFor={checkboxId}
                    className={cn(
                      'flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-sm font-semibold transition-colors',
                      checked
                        ? 'border-primary/30 bg-accent text-foreground'
                        : 'border-transparent bg-muted text-foreground hover:bg-muted/80',
                    )}
                  >
                    <Checkbox
                      id={checkboxId}
                      checked={checked}
                      onCheckedChange={() => togglePayslipRole(r.key)}
                    />
                    <span>{r.label}</span>
                  </Label>
                );
              })}
              <div className="mt-1 text-xs text-muted-foreground">
                * Tài khoản <b>Admin</b> luôn xem được phiếu lương mọi tháng để kiểm tra.
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="gap-3 py-4 shadow-none">
          <CardContent className="px-4">
            <div className="mb-1.5 text-sm font-bold text-foreground">
              2. Phạm vi Phòng ban / Phân xưởng:
            </div>
            <div className="mb-2.5 text-xs text-muted-foreground">
              Không tick bộ phận nào = <b>Mở toàn bộ công ty</b>. Nếu chỉ muốn mở trước cho một số bộ phận, hãy tick bên dưới:
            </div>
            <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
              {allDeptsForPayslip.map((d) => {
                const checked = (payslipConfig.allowedDepartments || []).includes(d);
                return (
                  <Button
                    key={d}
                    type="button"
                    size="xs"
                    variant={checked ? 'default' : 'outline'}
                    onClick={() => togglePayslipDept(d)}
                  >
                    {d}
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Thông báo khi bị khóa & nút Lưu */}
      <Card className="gap-2 py-4 shadow-none">
        <CardContent className="grid gap-2 px-4">
          <Label htmlFor="payslip-notice-message" className="font-bold">
            Thông báo hiển thị cho người dùng khi Phiếu lương đang khóa:
          </Label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Input
              id="payslip-notice-message"
              type="text"
              value={payslipConfig.noticeMessage || ''}
              onChange={(e) =>
                setPayslipConfig({ ...payslipConfig, noticeMessage: e.target.value })
              }
              placeholder="VD: Phiếu lương tháng này đang kiểm tra, sẽ mở vào ngày 05..."
            />
            <Button
              type="button"
              className="shrink-0"
              disabled={savingPayslipAccess}
              onClick={() => handleSavePayslipAccess()}
            >
              <Save className="size-4" aria-hidden="true" /> Lưu cấu hình
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Lịch sử đóng/mở */}
      {payslipHistory.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-bold text-foreground">Lịch sử cấu hình các kỳ lương:</h4>
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader className="bg-muted">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-3 font-semibold text-muted-foreground">
                    Kỳ lương
                  </TableHead>
                  <TableHead className="px-3 font-semibold text-muted-foreground">
                    Trạng thái
                  </TableHead>
                  <TableHead className="px-3 font-semibold text-muted-foreground">
                    Thành phần được xem
                  </TableHead>
                  <TableHead className="px-3 font-semibold text-muted-foreground">
                    Bộ phận
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payslipHistory.map((h) => (
                  <TableRow key={h.monthPeriod}>
                    <TableCell className="px-3 font-bold text-foreground">
                      {h.monthPeriod}
                    </TableCell>
                    <TableCell className="px-3">
                      <Badge
                        variant="outline"
                        className={cn(
                          'border-transparent font-bold',
                          h.isOpen
                            ? 'bg-success-soft text-success'
                            : 'bg-warning-soft text-warning',
                        )}
                      >
                        {h.isOpen ? 'Đang mở' : 'Đang khóa'}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-3 text-xs whitespace-normal text-foreground">
                      {(h.allowedRoles || []).join(', ') || 'Chỉ Admin'}
                    </TableCell>
                    <TableCell className="px-3 text-xs whitespace-normal text-foreground">
                      {h.allowedDepartments && h.allowedDepartments.length > 0
                        ? h.allowedDepartments.join(', ')
                        : 'Toàn công ty'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
