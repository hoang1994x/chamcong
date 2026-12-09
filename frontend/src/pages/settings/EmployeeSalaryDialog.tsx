import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Calculator, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
import { formatVND } from '../../utils/format';
import type { EmployeeSalaryRecord } from './types';

export interface EmployeeSalaryDialogProps {
  employee: EmployeeSalaryRecord | null;
  setEmployee: Dispatch<SetStateAction<EmployeeSalaryRecord | null>>;
  gtNPT: number;
  saving: boolean;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

export default function EmployeeSalaryDialog({
  employee,
  setEmployee,
  gtNPT,
  saving,
  onSubmit,
}: EmployeeSalaryDialogProps) {
  return (
    <Dialog
      open={Boolean(employee)}
      onOpenChange={(open) => {
        if (!open) setEmployee(null);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        {employee && (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="text-lg font-bold text-foreground">
                Chỉnh sửa Hồ sơ Thuế &amp; Người phụ thuộc
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Nhân viên:{' '}
                <strong className="font-semibold text-foreground">{employee.employeeName}</strong>{' '}
                (Mã:{' '}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                  {employee.employeeCode}
                </code>
                ) · {employee.departmentName || 'Chưa phân bổ'}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              {/* Khối Người phụ thuộc & MST */}
              <div className="rounded-lg border border-success/30 bg-success-soft p-4">
                <div className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-success">
                  <Calculator className="size-4" aria-hidden="true" />
                  <span>Thông tin Thuế TNCN &amp; Giảm trừ người phụ thuộc:</span>
                </div>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="emp-so-npt" className="font-bold text-success">
                      Số người phụ thuộc (NPT)
                    </Label>
                    <Input
                      id="emp-so-npt"
                      type="number"
                      min={0}
                      max={20}
                      className="bg-card text-base font-bold text-success"
                      value={employee.soNPT ?? 0}
                      onChange={(e) =>
                        setEmployee({
                          ...employee,
                          soNPT: Number(e.target.value),
                        })
                      }
                    />
                    <p className="text-xs font-semibold text-success">
                      Giảm trừ NPT: {formatVND((Number(employee.soNPT) || 0) * gtNPT)}/tháng
                    </p>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="emp-mst" className="font-bold text-success">
                      Mã số thuế cá nhân (MST)
                    </Label>
                    <Input
                      id="emp-mst"
                      type="text"
                      placeholder="VD: 8392019281"
                      className="bg-card font-semibold"
                      value={employee.mst || ''}
                      onChange={(e) =>
                        setEmployee({
                          ...employee,
                          mst: e.target.value,
                        })
                      }
                    />
                    <p className="text-xs text-muted-foreground">Dùng quyết toán thuế năm</p>
                  </div>
                </div>
              </div>

              {/* Lương CB & Lương đóng BH */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-luong-cb">Lương cơ bản hợp đồng (VNĐ)</Label>
                  <Input
                    id="emp-luong-cb"
                    type="number"
                    step={100000}
                    value={employee.luongCB || 0}
                    onChange={(e) =>
                      setEmployee({
                        ...employee,
                        luongCB: Number(e.target.value),
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">{formatVND(employee.luongCB)}</p>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="emp-luong-bh">Lương đóng BHXH (VNĐ)</Label>
                  <Input
                    id="emp-luong-bh"
                    type="number"
                    step={100000}
                    value={employee.luongBH || 0}
                    onChange={(e) =>
                      setEmployee({
                        ...employee,
                        luongBH: Number(e.target.value),
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">{formatVND(employee.luongBH)}</p>
                </div>
              </div>

              {/* Phụ cấp */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-pc-chiu-thue">Phụ cấp chịu thuế (VNĐ)</Label>
                  <Input
                    id="emp-pc-chiu-thue"
                    type="number"
                    step={50000}
                    value={employee.pcChiuThue || 0}
                    onChange={(e) =>
                      setEmployee({
                        ...employee,
                        pcChiuThue: Number(e.target.value),
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">Trách nhiệm, kiêm nhiệm</p>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="emp-pc-khong-thue">Phụ cấp miễn thuế (VNĐ)</Label>
                  <Input
                    id="emp-pc-khong-thue"
                    type="number"
                    step={50000}
                    value={employee.pcKhongThue || 0}
                    onChange={(e) =>
                      setEmployee({
                        ...employee,
                        pcKhongThue: Number(e.target.value),
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Ăn trưa (chuẩn 730k), công tác...
                  </p>
                </div>
              </div>

              {/* CCCD & Ngân hàng */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-cccd">Số CCCD / CMND</Label>
                  <Input
                    id="emp-cccd"
                    type="text"
                    value={employee.cccd || ''}
                    onChange={(e) =>
                      setEmployee({
                        ...employee,
                        cccd: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="emp-stk">Số tài khoản / Ngân hàng</Label>
                  <Input
                    id="emp-stk"
                    type="text"
                    placeholder="VD: 19034829104 - Techcombank"
                    value={employee.stk || ''}
                    onChange={(e) =>
                      setEmployee({
                        ...employee,
                        stk: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <DialogFooter className="border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEmployee(null)}
                >
                  Hủy
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  <span>{saving ? 'Đang lưu...' : 'Lưu hồ sơ nhân viên'}</span>
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
