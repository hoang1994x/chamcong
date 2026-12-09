import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Save } from 'lucide-react';
import type { RoleDefinition, RoleKey } from '../../types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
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
import type { AccountFormState, AccountRecord, EmployeeOption } from './types';

interface AccountFormDialogProps {
  editingAccount: Partial<AccountRecord> | null;
  accountForm: AccountFormState;
  setAccountForm: Dispatch<SetStateAction<AccountFormState>>;
  employeesList: EmployeeOption[];
  roleList: RoleDefinition[];
  currentUserRole?: RoleKey;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

const NONE_EMPLOYEE_OPTION = '__none__';

export default function AccountFormDialog({
  editingAccount,
  accountForm,
  setAccountForm,
  employeesList,
  roleList,
  currentUserRole,
  onClose,
  onSubmit,
}: AccountFormDialogProps) {
  const isEditing = Boolean(editingAccount?.id);
  const matchedEmployee = employeesList.find(
    (emp) => String(emp.employeeCode) === String(accountForm.employeeCode || ''),
  );

  return (
    <Dialog
      open={Boolean(editingAccount)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[480px]">
        <DialogHeader className="border-b border-border px-6 py-4 pr-12 text-left">
          <DialogTitle className="text-base font-bold text-foreground">
            {isEditing ? 'Chỉnh sửa tài khoản' : 'Thêm tài khoản người dùng mới'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit}>
          <div className="flex max-h-[75vh] flex-col gap-3 overflow-y-auto px-6 py-4">
            {!isEditing && employeesList.length > 0 && (
              <div className="grid gap-1.5">
                <Label htmlFor="acc-quick-employee" className="font-semibold">
                  Chọn nhanh từ Hồ sơ Nhân viên (tùy chọn)
                </Label>
                <Select
                  value={
                    matchedEmployee ? String(matchedEmployee.employeeCode) : NONE_EMPLOYEE_OPTION
                  }
                  onValueChange={(val) => {
                    if (val === NONE_EMPLOYEE_OPTION) return;
                    const found = employeesList.find(
                      (emp) => String(emp.employeeCode) === val,
                    );
                    if (found) {
                      setAccountForm((prev) => ({
                        ...prev,
                        employeeCode: found.employeeCode,
                        username: prev.username || found.employeeCode,
                        fullName: found.employeeName || prev.fullName,
                        department: found.departmentName || prev.department,
                      }));
                    }
                  }}
                >
                  <SelectTrigger id="acc-quick-employee" className="w-full bg-card">
                    <SelectValue placeholder="-- Nhập thủ công hoặc chọn nhân viên --" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value={NONE_EMPLOYEE_OPTION}>
                      -- Nhập thủ công hoặc chọn nhân viên --
                    </SelectItem>
                    {employeesList.map((emp) => (
                      <SelectItem key={emp.employeeCode} value={String(emp.employeeCode)}>
                        {emp.employeeCode} - {emp.employeeName} (
                        {emp.departmentName || 'Chưa phân bổ'})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="acc-username" className="font-semibold">
                  Tên đăng nhập <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="acc-username"
                  type="text"
                  required
                  disabled={isEditing}
                  value={accountForm.username}
                  onChange={(e) => setAccountForm({ ...accountForm, username: e.target.value })}
                  placeholder="Ví dụ: 0012 hoặc nva"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="acc-emp-code" className="font-semibold">
                  Mã nhân viên liên kết
                </Label>
                <Input
                  id="acc-emp-code"
                  type="text"
                  value={accountForm.employeeCode || ''}
                  onChange={(e) =>
                    setAccountForm({ ...accountForm, employeeCode: e.target.value })
                  }
                  placeholder="VD: 0012"
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="acc-fullname" className="font-semibold">
                Họ và Tên <span className="text-destructive">*</span>
              </Label>
              <Input
                id="acc-fullname"
                type="text"
                required
                value={accountForm.fullName}
                onChange={(e) => setAccountForm({ ...accountForm, fullName: e.target.value })}
                placeholder="Ví dụ: Nguyễn Văn A"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="acc-role" className="font-semibold">
                Vai trò (Phân quyền động)
              </Label>
              <Select
                disabled={currentUserRole !== 'admin' && accountForm.role === 'admin'}
                value={accountForm.role}
                onValueChange={(val) => setAccountForm({ ...accountForm, role: val })}
              >
                <SelectTrigger id="acc-role" className="w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {roleList
                    .filter(
                      (r) =>
                        currentUserRole === 'admin' ||
                        (r.roleKey || r.key) !== 'admin' ||
                        accountForm.role === 'admin',
                    )
                    .map((r) => {
                      const roleValue = r.roleKey || r.key;
                      return (
                        <SelectItem key={roleValue} value={roleValue}>
                          {r.label} (
                          {r.dataScope === 'all'
                            ? 'Toàn cty'
                            : r.dataScope === 'department'
                              ? 'Phòng ban'
                              : 'Cá nhân'}
                          )
                        </SelectItem>
                      );
                    })}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="acc-department" className="font-semibold">
                  Phòng ban chính
                </Label>
                <Input
                  id="acc-department"
                  type="text"
                  value={accountForm.department}
                  onChange={(e) => setAccountForm({ ...accountForm, department: e.target.value })}
                  placeholder="VD: PX1, Kế toán..."
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="acc-allowed-depts" className="font-semibold">
                  Phòng ban kiêm nhiệm
                </Label>
                <Input
                  id="acc-allowed-depts"
                  type="text"
                  value={accountForm.allowedDepartments || ''}
                  onChange={(e) =>
                    setAccountForm({ ...accountForm, allowedDepartments: e.target.value })
                  }
                  placeholder="Ngăn cách bằng dấu phẩy"
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="acc-password" className="font-semibold">
                {isEditing ? 'Đổi mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu khởi tạo'}
              </Label>
              <Input
                id="acc-password"
                type="password"
                value={accountForm.password}
                onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
                placeholder="••••••••"
              />
            </div>
          </div>

          <DialogFooter className="border-t border-border bg-muted/40 px-6 py-3.5">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy bỏ
            </Button>
            <Button type="submit">
              <Save className="size-4" aria-hidden="true" /> Lưu tài khoản
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
