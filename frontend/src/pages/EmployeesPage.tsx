import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Check,
  Download,
  Edit3,
  KeyRound,
  RefreshCw,
  Save,
  Search,
  User,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Employee360Dialog from '../components/Employee360Dialog';
import OrganizationDialog, { type CompanyOption, type DepartmentOption } from '../components/OrganizationDialog';
import { apiGet, apiPatch, apiPost } from '../api';
import useToast from '../hooks/useToast';
import { formatMoney } from '../utils/format';
import { exportToExcel } from '../utils/export';
import { useAuth } from '../context/AuthContext';
import { isReadOnly } from '../config/roles';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type StatusFilter = 'active' | 'inactive' | 'all';

interface Employee {
  employeeCode: string;
  employeeName: string;
  gender?: string;
  birthDate?: string;
  machineUserId?: number | null;
  companyCode?: string | null;
  companyName?: string | null;
  departmentCode?: string | null;
  departmentName?: string;
  title?: string;
  phone?: string;
  email?: string;
  idCard?: string;
  mst?: string;
  hireDate?: string;
  workState?: string;
  status?: string;
  note?: string;
  luongCB?: number;
  luongBH?: number;
  pcChiuThue?: number;
  pcKhongThue?: number;
  soNPT?: number;
  nganHang?: string;
  stk?: string;
}

interface DetailForm {
  employeeCode: string;
  employeeName: string;
  gender: string;
  birthDate: string;
  machineUserId: string;
  companyCode: string;
  departmentCode: string;
  title: string;
  phone: string;
  email: string;
  idCard: string;
  mst: string;
  hireDate: string;
  workState: string;
  note: string;
  luongCB: number;
  luongBH: number;
  pcChiuThue: number;
  pcKhongThue: number;
  soNPT: number;
  nganHang: string;
  stk: string;
}

interface DkSyncForm {
  baseUrl: string;
  username: string;
  password: string;
  token: string;
  appId: string;
}

interface DkSyncPreviewItem {
  employeeCode: string;
  employeeName: string;
  departmentName?: string;
  title?: string;
  existingMachineUserId?: number | null;
  dkpharmaStatus?: string;
  action: string;
}

interface DkSyncPreview {
  totalFetched: number;
  counts?: {
    update?: number;
    insert?: number;
    deactivate?: number;
  };
  items: DkSyncPreviewItem[];
}

interface NextMachineIdResponse {
  nextId?: number;
}

interface SyncUsersResponse {
  message?: string;
  insertedCount?: number;
  updatedNameCount?: number;
}

interface ApiMessageResponse {
  message?: string;
}

const ALL_DEPTS_VALUE = '__all__';

const INITIAL_DETAIL_FORM: DetailForm = {
  employeeCode: '',
  employeeName: '',
  gender: 'Nam',
  birthDate: '',
  machineUserId: '',
  companyCode: '',
  departmentCode: '',
  title: '',
  phone: '',
  email: '',
  idCard: '',
  mst: '',
  hireDate: '',
  workState: 'Đang làm',
  note: '',
  luongCB: 10000000,
  luongBH: 10000000,
  pcChiuThue: 0,
  pcKhongThue: 730000,
  soNPT: 0,
  nganHang: '',
  stk: '',
};

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function getInitials(name?: string | null): string {
  const trimmed = String(name || '').trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getWorkStateBadgeClass(workState: string): string {
  if (workState === 'Nghỉ việc') {
    return 'border-destructive/30 bg-danger-soft font-bold text-destructive';
  }
  if (workState === 'Thử việc') {
    return 'border-warning/30 bg-warning-soft font-bold text-warning';
  }
  return 'border-success/30 bg-success-soft font-bold text-success';
}

function getDkSyncActionMeta(action: string): { label: string; className: string } {
  if (action === 'UPDATE') {
    return {
      label: 'Cập nhật',
      className: 'border-success/30 bg-success-soft font-bold text-success',
    };
  }
  if (action === 'INSERT') {
    return {
      label: 'Thêm mới',
      className: 'border-primary/30 bg-accent font-bold text-primary',
    };
  }
  if (action === 'DEACTIVATE') {
    return {
      label: 'Đánh dấu nghỉ',
      className: 'border-destructive/30 bg-danger-soft font-bold text-destructive',
    };
  }
  return {
    label: 'Bỏ qua',
    className: 'border-border bg-muted font-bold text-muted-foreground',
  };
}

interface BindMachineModalProps {
  editingEmp: Employee | null;
  inputMachineId: string;
  nextMachineId: number | null;
  isSavingBind: boolean;
  onClose: () => void;
  onInputChange: (value: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

function BindMachineModal({
  editingEmp,
  inputMachineId,
  nextMachineId,
  isSavingBind,
  onClose,
  onInputChange,
  onSubmit,
}: BindMachineModalProps) {
  return (
    <Dialog
      open={Boolean(editingEmp)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="gap-0 overflow-hidden bg-card p-0 sm:max-w-[460px]">
        {editingEmp && (
          <>
            <DialogHeader className="border-b border-border px-5 py-4 pr-12 text-left">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                <KeyRound className="size-[18px] text-primary" aria-hidden="true" />
                Gắn / Đổi Mã Máy Chấm Công
              </DialogTitle>
              <DialogDescription className="sr-only">
                Cập nhật mã số người dùng trên máy chấm công cho nhân viên.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={onSubmit}>
              <div className="space-y-4 px-5 py-4">
                <div className="rounded-lg border border-border bg-muted p-3">
                  <div className="text-xs text-muted-foreground">Nhân viên:</div>
                  <div className="mt-0.5 text-base font-bold text-foreground">
                    {editingEmp.employeeName} ({editingEmp.employeeCode})
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Phòng ban: {editingEmp.departmentName || 'Chưa phân bổ'} | Mã cũ:{' '}
                    <strong className="text-foreground">
                      {editingEmp.machineUserId || 'Chưa có'}
                    </strong>
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="bind-machine-id">Mã số trên Máy chấm công (User ID mới) *</Label>
                  <Input
                    id="bind-machine-id"
                    type="number"
                    value={inputMachineId}
                    onChange={(e) => onInputChange(e.target.value)}
                    step="1"
                    required
                  />
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Nhập số dương (trên máy chấm công) hoặc số âm (vd: -1, -2... cho nhân sự không chấm công tại máy). Có thể dùng lại mã của nhân viên đã nghỉ việc.
                  </p>
                  {nextMachineId && (
                    <div className="pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => onInputChange(String(nextMachineId))}
                      >
                        Dùng số gợi ý tiếp theo (#{nextMachineId})
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter className="border-t border-border bg-muted/40 px-5 py-3">
                <Button type="button" variant="outline" onClick={onClose}>
                  Hủy
                </Button>
                <Button type="submit" disabled={isSavingBind}>
                  <Check className="size-4" aria-hidden="true" />
                  {isSavingBind ? 'Đang lưu...' : 'Lưu mã máy'}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface EmployeeDetailModalProps {
  open: boolean;
  isNewEmp: boolean;
  detailForm: DetailForm;
  companies: CompanyOption[];
  departments: DepartmentOption[];
  catalogReady: boolean;
  isSavingDetail: boolean;
  onOpenChange: (open: boolean) => void;
  onChangeForm: React.Dispatch<React.SetStateAction<DetailForm>>;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

function EmployeeDetailModal({
  open,
  isNewEmp,
  detailForm,
  companies,
  departments,
  catalogReady,
  isSavingDetail,
  onOpenChange,
  onChangeForm,
  onSubmit,
}: EmployeeDetailModalProps) {
  const companyDepartments = departments.filter((department) => department.companyCode === detailForm.companyCode);
  const currentDepartment = departments.find((department) => department.departmentCode === detailForm.departmentCode);
  const departmentOutsideCompany = Boolean(detailForm.departmentCode && !companyDepartments.some((department) => department.departmentCode === detailForm.departmentCode));
  const genderValue = detailForm.gender || 'Nam';
  const genderOptions =
    genderValue !== 'Nam' && genderValue !== 'Nữ' ? ['Nam', 'Nữ', genderValue] : ['Nam', 'Nữ'];

  const workStateValue = detailForm.workState || 'Đang làm';
  const workStateBase = ['Đang làm', 'Thử việc', 'Nghỉ việc'];
  const extraWorkState =
    workStateValue && !workStateBase.includes(workStateValue) ? workStateValue : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden bg-card p-0 sm:max-w-[760px]">
        <DialogHeader className="border-b border-border px-6 py-4 pr-12 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            {isNewEmp ? (
              <UserPlus className="size-[18px] text-primary" aria-hidden="true" />
            ) : (
              <Edit3 className="size-[18px] text-primary" aria-hidden="true" />
            )}
            {isNewEmp ? 'Thêm nhân viên mới' : `Sửa thông tin nhân viên: ${detailForm.employeeName}`}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Biểu mẫu thông tin cá nhân, công việc, lương và phụ cấp của nhân viên.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit}>
          <div className="flex max-h-[72vh] flex-col gap-5 overflow-y-auto px-6 py-5">
            {/* Phần 1: Thông tin cá nhân */}
            <div>
              <div className="mb-3 flex items-center gap-1.5 border-b border-border pb-1.5 text-xs font-extrabold tracking-wide text-info uppercase">
                <User className="size-4" aria-hidden="true" />
                Thông tin cá nhân
              </div>
              <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-code">Mã nhân viên *</Label>
                  <Input
                    id="emp-code"
                    type="text"
                    value={detailForm.employeeCode}
                    disabled={!isNewEmp}
                    onChange={(e) => onChangeForm({ ...detailForm, employeeCode: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-name">Họ và tên *</Label>
                  <Input
                    id="emp-name"
                    type="text"
                    value={detailForm.employeeName}
                    onChange={(e) => onChangeForm({ ...detailForm, employeeName: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-gender">Giới tính</Label>
                  <Select
                    value={genderValue}
                    onValueChange={(value) => onChangeForm({ ...detailForm, gender: value })}
                  >
                    <SelectTrigger id="emp-gender" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {genderOptions.map((g) => (
                        <SelectItem key={g} value={g}>
                          {g}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-birth-date">Ngày sinh</Label>
                  <Input
                    id="emp-birth-date"
                    type="date"
                    value={detailForm.birthDate}
                    onChange={(e) => onChangeForm({ ...detailForm, birthDate: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-phone">Số điện thoại</Label>
                  <Input
                    id="emp-phone"
                    type="tel"
                    value={detailForm.phone}
                    onChange={(e) => onChangeForm({ ...detailForm, phone: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-email">Email</Label>
                  <Input
                    id="emp-email"
                    type="email"
                    value={detailForm.email}
                    onChange={(e) => onChangeForm({ ...detailForm, email: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-id-card">Số CCCD</Label>
                  <Input
                    id="emp-id-card"
                    type="text"
                    value={detailForm.idCard}
                    onChange={(e) => onChangeForm({ ...detailForm, idCard: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-mst">Mã số thuế cá nhân</Label>
                  <Input
                    id="emp-mst"
                    type="text"
                    value={detailForm.mst}
                    onChange={(e) => onChangeForm({ ...detailForm, mst: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Phần 2: Công việc */}
            <div>
              <div className="mb-3 flex items-center gap-1.5 border-b border-border pb-1.5 text-xs font-extrabold tracking-wide text-success uppercase">
                <Briefcase className="size-4" aria-hidden="true" />
                Công việc
              </div>
              <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-company">Công ty</Label>
                  <select
                    id="emp-company"
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50"
                    value={detailForm.companyCode}
                    disabled={!catalogReady}
                    onChange={(event) => {
                      const companyCode = event.currentTarget.value;
                      onChangeForm({ ...detailForm, companyCode, departmentCode: '' });
                    }}
                  >
                    <option value="">Chưa phân bổ</option>
                    {detailForm.companyCode && !companies.some((company) => company.companyCode === detailForm.companyCode) && (
                      <option value={detailForm.companyCode} disabled>{detailForm.companyCode}</option>
                    )}
                    {companies.map((company) => (
                      <option key={company.companyCode} value={company.companyCode}>{company.companyName || company.companyCode}</option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-dept">Phòng ban</Label>
                  <select
                    id="emp-dept"
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50"
                    value={detailForm.departmentCode}
                    disabled={!catalogReady || !detailForm.companyCode}
                    onChange={(event) => onChangeForm({ ...detailForm, departmentCode: event.currentTarget.value })}
                  >
                    <option value="">Chưa phân bổ</option>
                    {departmentOutsideCompany && (
                      <option value={detailForm.departmentCode} disabled>{currentDepartment?.departmentName || detailForm.departmentCode}</option>
                    )}
                    {companyDepartments.map((department) => (
                      <option key={department.departmentCode} value={department.departmentCode}>{department.departmentName || department.departmentCode}</option>
                    ))}
                  </select>
                  {departmentOutsideCompany && catalogReady && (
                    <p className="text-xs text-warning">Phòng ban hiện tại chưa thuộc công ty trong hồ sơ.</p>
                  )}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-title">Chức vụ</Label>
                  <Input
                    id="emp-title"
                    type="text"
                    value={detailForm.title}
                    onChange={(e) => onChangeForm({ ...detailForm, title: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-hire-date">Ngày vào làm</Label>
                  <Input
                    id="emp-hire-date"
                    type="date"
                    value={detailForm.hireDate}
                    onChange={(e) => onChangeForm({ ...detailForm, hireDate: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-work-state">Trạng thái</Label>
                  <Select
                    value={workStateValue}
                    onValueChange={(value) => onChangeForm({ ...detailForm, workState: value })}
                  >
                    <SelectTrigger id="emp-work-state" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="Đang làm">Đang làm</SelectItem>
                      <SelectItem value="Thử việc">Thử việc</SelectItem>
                      <SelectItem value="Nghỉ việc">
                        Nghỉ việc (Ẩn khỏi bảng công/lương)
                      </SelectItem>
                      {extraWorkState && (
                        <SelectItem value={extraWorkState}>{extraWorkState}</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                {isNewEmp && (
                  <div className="grid gap-1.5">
                    <Label htmlFor="emp-machine-id">Mã chấm công (User ID trên máy) *</Label>
                    <Input
                      id="emp-machine-id"
                      type="number"
                      value={detailForm.machineUserId}
                      onChange={(e) =>
                        onChangeForm({ ...detailForm, machineUserId: e.target.value })
                      }
                      min="1"
                      required
                    />
                  </div>
                )}
                <div className={cn('grid gap-1.5', !isNewEmp && 'sm:col-span-2')}>
                  <Label htmlFor="emp-note">Ghi chú (VD: Ngày nghỉ việc, lý do...)</Label>
                  <Input
                    id="emp-note"
                    type="text"
                    value={detailForm.note}
                    onChange={(e) => onChangeForm({ ...detailForm, note: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Phần 3: Lương & phụ cấp */}
            <div>
              <div className="mb-3 flex items-center gap-1.5 border-b border-border pb-1.5 text-xs font-extrabold tracking-wide text-primary uppercase">
                <Wallet className="size-4" aria-hidden="true" />
                Lương &amp; phụ cấp
              </div>
              <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-luong-cb">Lương cơ bản (tháng) *</Label>
                  <Input
                    id="emp-luong-cb"
                    type="number"
                    value={detailForm.luongCB}
                    onChange={(e) =>
                      onChangeForm({ ...detailForm, luongCB: Number(e.target.value) })
                    }
                    min="0"
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-luong-bh">Lương đóng bảo hiểm</Label>
                  <Input
                    id="emp-luong-bh"
                    type="number"
                    value={detailForm.luongBH}
                    onChange={(e) =>
                      onChangeForm({ ...detailForm, luongBH: Number(e.target.value) })
                    }
                    min="0"
                  />
                  <small className="text-xs text-muted-foreground">
                    Để 0 nếu không tham gia BHXH
                  </small>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-pc-chiu-thue">Phụ cấp chịu thuế</Label>
                  <Input
                    id="emp-pc-chiu-thue"
                    type="number"
                    value={detailForm.pcChiuThue}
                    onChange={(e) =>
                      onChangeForm({ ...detailForm, pcChiuThue: Number(e.target.value) })
                    }
                    min="0"
                  />
                  <small className="text-xs text-muted-foreground">
                    Trách nhiệm, xăng xe, nhà ở...
                  </small>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-pc-khong-thue">Phụ cấp không chịu thuế</Label>
                  <Input
                    id="emp-pc-khong-thue"
                    type="number"
                    value={detailForm.pcKhongThue}
                    onChange={(e) =>
                      onChangeForm({ ...detailForm, pcKhongThue: Number(e.target.value) })
                    }
                    min="0"
                  />
                  <small className="text-xs text-muted-foreground">
                    Ăn ca, điện thoại theo quy chế...
                  </small>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-so-npt">Số người phụ thuộc</Label>
                  <Input
                    id="emp-so-npt"
                    type="number"
                    value={detailForm.soNPT}
                    onChange={(e) =>
                      onChangeForm({ ...detailForm, soNPT: Number(e.target.value) })
                    }
                    min="0"
                    step="1"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="emp-ngan-hang">Ngân hàng</Label>
                  <Input
                    id="emp-ngan-hang"
                    type="text"
                    value={detailForm.nganHang}
                    onChange={(e) => onChangeForm({ ...detailForm, nganHang: e.target.value })}
                    placeholder="VD: Vietcombank, BIDV, Techcombank..."
                  />
                </div>
                <div className="grid gap-1.5 sm:col-span-2">
                  <Label htmlFor="emp-stk">Số tài khoản</Label>
                  <Input
                    id="emp-stk"
                    type="text"
                    value={detailForm.stk}
                    onChange={(e) => onChangeForm({ ...detailForm, stk: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="border-t border-border bg-muted/40 px-6 py-3.5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={isSavingDetail}>
              <Save className="size-4" aria-hidden="true" />
              {isSavingDetail ? 'Đang lưu...' : 'Lưu hồ sơ'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface DkSyncModalProps {
  open: boolean;
  dkSyncForm: DkSyncForm;
  dkSyncPreview: DkSyncPreview | null;
  dkSyncLoading: boolean;
  onOpenChange: (open: boolean) => void;
  onChangeForm: React.Dispatch<React.SetStateAction<DkSyncForm>>;
  onPreview: (e: React.FormEvent<HTMLFormElement>) => void;
  onApply: () => void;
}

function DkSyncModal({
  open,
  dkSyncForm,
  dkSyncPreview,
  dkSyncLoading,
  onOpenChange,
  onChangeForm,
  onPreview,
  onApply,
}: DkSyncModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden bg-card p-0 sm:max-w-[880px]">
        <DialogHeader className="border-b border-border px-6 py-4 pr-12 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <Users className="size-[18px] text-primary" aria-hidden="true" />
            Đồng bộ Nhân sự từ DKPharma App API
          </DialogTitle>
          <DialogDescription className="sr-only">
            Kết nối DKPharma App API để kéo và đối soát danh sách nhân sự trước khi lưu vào DB.
          </DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[75vh] flex-col gap-4 overflow-y-auto px-6 py-5">
          <div className="rounded-lg border border-info/30 bg-info-soft px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
            <strong>Quy tắc đối soát 1-1:</strong> Hệ thống khớp trực tiếp{' '}
            <code className="rounded bg-card/80 px-1 py-0.5 font-mono text-[11px]">
              user.username
            </code>{' '}
            (DKPharma API) ={' '}
            <code className="rounded bg-card/80 px-1 py-0.5 font-mono text-[11px]">
              MaNhanVien
            </code>{' '}
            (Chấm công). Tuyệt đối <b>không ghi đè mất</b> Mã máy chấm công vân tay (
            <code className="rounded bg-card/80 px-1 py-0.5 font-mono text-[11px]">
              MaChamCong
            </code>
            ), Lương và Bậc tay nghề đang có.
          </div>

          <form onSubmit={onPreview} className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
              <div className="grid gap-1.5">
                <Label htmlFor="dk-base-url">Server API URL</Label>
                <Input
                  id="dk-base-url"
                  type="text"
                  value={dkSyncForm.baseUrl}
                  onChange={(e) => onChangeForm({ ...dkSyncForm, baseUrl: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="dk-app-id">
                  App ID (tùy chọn, trống = /users/with-deleted)
                </Label>
                <Input
                  id="dk-app-id"
                  type="text"
                  placeholder="VD: 1 (hoặc để trống)"
                  value={dkSyncForm.appId}
                  onChange={(e) => onChangeForm({ ...dkSyncForm, appId: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="dk-username">Tài khoản DKPharma (Username)</Label>
                <Input
                  id="dk-username"
                  type="text"
                  placeholder="Mã NV đăng nhập..."
                  value={dkSyncForm.username}
                  onChange={(e) => onChangeForm({ ...dkSyncForm, username: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="dk-password">Mật khẩu DKPharma</Label>
                <Input
                  id="dk-password"
                  type="password"
                  placeholder="••••••••"
                  value={dkSyncForm.password}
                  onChange={(e) => onChangeForm({ ...dkSyncForm, password: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="dk-token">Hoặc Bearer Token trực tiếp</Label>
                <Input
                  id="dk-token"
                  type="text"
                  placeholder="eyJ... (tùy chọn)"
                  value={dkSyncForm.token}
                  onChange={(e) => onChangeForm({ ...dkSyncForm, token: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={dkSyncLoading}>
                <RefreshCw
                  className={cn('size-3.5', dkSyncLoading && 'animate-spin')}
                  aria-hidden="true"
                />
                1. Kéo &amp; Đối soát xem trước
              </Button>
            </div>
          </form>

          {dkSyncPreview && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2.5 text-xs">
                <Badge
                  variant="outline"
                  className="border-info/30 bg-info-soft font-bold text-info"
                >
                  Tổng kéo về: {dkSyncPreview.totalFetched}
                </Badge>
                <Badge
                  variant="outline"
                  className="border-success/30 bg-success-soft font-bold text-success"
                >
                  Cập nhật: {dkSyncPreview.counts?.update || 0}
                </Badge>
                <Badge
                  variant="outline"
                  className="border-primary/30 bg-accent font-bold text-primary"
                >
                  Thêm mới: {dkSyncPreview.counts?.insert || 0}
                </Badge>
                <Badge
                  variant="outline"
                  className="border-destructive/30 bg-danger-soft font-bold text-destructive"
                >
                  Nghỉ việc (ẩn bảng): {dkSyncPreview.counts?.deactivate || 0}
                </Badge>
              </div>

              <div className="max-h-[300px] overflow-auto rounded-lg border border-border">
                <Table className="text-xs">
                  <TableHeader>
                    <TableRow className="bg-muted/60 hover:bg-muted/60">
                      <TableHead>Mã NV (username)</TableHead>
                      <TableHead>Họ và tên</TableHead>
                      <TableHead>Phòng ban</TableHead>
                      <TableHead>Chức vụ</TableHead>
                      <TableHead>Mã máy cũ</TableHead>
                      <TableHead>Trạng thái App</TableHead>
                      <TableHead>Hành động</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dkSyncPreview.items.map((it) => {
                      const actionMeta = getDkSyncActionMeta(it.action);
                      return (
                        <TableRow key={it.employeeCode}>
                          <TableCell className="font-bold text-foreground">
                            {it.employeeCode}
                          </TableCell>
                          <TableCell>{it.employeeName}</TableCell>
                          <TableCell>{it.departmentName || '—'}</TableCell>
                          <TableCell>{it.title || '—'}</TableCell>
                          <TableCell>
                            {it.existingMachineUserId ? `#${it.existingMachineUserId}` : 'Chưa có'}
                          </TableCell>
                          <TableCell>
                            {it.dkpharmaStatus === 'active' ? 'Hoạt động' : 'Đã xóa / Nghỉ'}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={actionMeta.className}>
                              {actionMeta.label}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="border-t border-border bg-muted/40 px-6 py-3.5">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          {dkSyncPreview && (
            <Button type="button" disabled={dkSyncLoading} onClick={onApply}>
              <Check className="size-4" aria-hidden="true" />
              2. Xác nhận Đồng bộ vào DB
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function EmployeesPage() {
  const { user, rolesMap, hasPermission, getScopedDepartments } = useAuth();
  const scopedDepts = getScopedDepartments('employees');
  const scopeDeptSet = useMemo(
    () =>
      Array.isArray(scopedDepts)
        ? new Set(scopedDepts.map((d) => String(d || '').trim().toLowerCase()))
        : null,
    [scopedDepts],
  );
  const readOnly = isReadOnly(user?.role, '/nhan-vien', rolesMap);
  const canManageOrganization =
    !readOnly &&
    (hasPermission('org_structure', 'edit') || hasPermission('org_structure.org_chart', 'edit')) &&
    (user?.role === 'admin' || !user?.allowedDepartments?.length);
  const { showToast } = useToast();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [selectedDept, setSelectedDept] = useState<string>('');
  const [selectedCompany, setSelectedCompany] = useState('');
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [organizationDepartments, setOrganizationDepartments] = useState<DepartmentOption[]>([]);
  const [catalogReady, setCatalogReady] = useState(false);
  const [organizationOpen, setOrganizationOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [isPulling] = useState<boolean>(false);
  const [isSyncingDevice, setIsSyncingDevice] = useState<boolean>(false);
  const [nextMachineId, setNextMachineId] = useState<number | null>(null);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);

  // Modal đồng bộ DKPharma App API (server.dkpharma.io.vn)
  const [dkSyncModalOpen, setDkSyncModalOpen] = useState<boolean>(false);
  const [dkSyncForm, setDkSyncForm] = useState<DkSyncForm>({
    baseUrl: 'https://server.dkpharma.io.vn',
    username: '',
    password: '',
    token: '',
    appId: '',
  });
  const [dkSyncPreview, setDkSyncPreview] = useState<DkSyncPreview | null>(null);
  const [dkSyncLoading, setDkSyncLoading] = useState<boolean>(false);

  // Modal đổi / gắn mã máy
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [profile360Code, setProfile360Code] = useState<string | null>(null);
  const [inputMachineId, setInputMachineId] = useState<string>('');
  const [isSavingBind, setIsSavingBind] = useState<boolean>(false);

  // Modal chi tiết / sửa hồ sơ 3 phần (theo mẫu Cham_cong_va_Tinh_luong.html)
  const [detailModalOpen, setDetailModalOpen] = useState<boolean>(false);
  const [isNewEmp, setIsNewEmp] = useState<boolean>(false);
  const [detailForm, setDetailForm] = useState<DetailForm>(INITIAL_DETAIL_FORM);
  const [isSavingDetail, setIsSavingDetail] = useState<boolean>(false);

  const loadNextMachineId = useCallback(async () => {
    try {
      const res = await apiGet<NextMachineIdResponse | null>(
        '/api/v1/employees/next-machine-id',
      );
      if (res?.nextId) setNextMachineId(res.nextId);
    } catch {
      // Ignore next machine ID fetch errors
    }
  }, []);

  const loadEmployees = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiGet<Employee[] | null>('/api/v1/employees?status=all');
      setEmployees(res || []);
      setSelectedCodes([]);
      void loadNextMachineId();
    } catch (err: unknown) {
      showToast(`Lỗi tải danh sách nhân sự: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [loadNextMachineId, showToast]);

  const loadOrganization = useCallback(async () => {
    try {
      const [companyOptions, departmentOptions] = await Promise.all([
        apiGet<CompanyOption[]>('/api/v1/hrm/companies'),
        apiGet<DepartmentOption[]>('/api/v1/hrm/departments'),
      ]);
      setCompanies(companyOptions || []);
      setOrganizationDepartments(departmentOptions || []);
      setCatalogReady(true);
    } catch (error) {
      showToast(`Lỗi tải danh mục tổ chức: ${getErrorMessage(error)}`, 'error');
    }
  }, [showToast]);

  useEffect(() => { void loadOrganization(); }, [loadOrganization]);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  const handleSyncFromDevice = async () => {
    try {
      setIsSyncingDevice(true);
      const res = await apiPost<SyncUsersResponse | null>('/api/v1/devices/sync-users', {});
      showToast(
        res?.message || 'Đã đồng bộ nhân viên từ máy chấm công!',
        (res?.insertedCount ?? 0) > 0 || (res?.updatedNameCount ?? 0) > 0 ? 'success' : 'info',
      );
      await loadEmployees();
      await loadNextMachineId();
    } catch (err: unknown) {
      showToast(`Lỗi kéo nhân viên từ máy chấm công: ${getErrorMessage(err)}`, 'error');
    } finally {
      setIsSyncingDevice(false);
    }
  };

  const handlePullHrm = () => {
    if (readOnly) return;
    setDkSyncPreview(null);
    setDkSyncModalOpen(true);
  };

  const handlePreviewDkpharma = async (e?: React.FormEvent<HTMLFormElement>) => {
    e?.preventDefault();
    try {
      setDkSyncLoading(true);
      const res = await apiPost<DkSyncPreview>('/api/v1/hrm/dkpharma/preview', {
        baseUrl: dkSyncForm.baseUrl.trim() || 'https://server.dkpharma.io.vn',
        username: dkSyncForm.username.trim() || undefined,
        password: dkSyncForm.password || undefined,
        token: dkSyncForm.token.trim() || undefined,
        appId: dkSyncForm.appId.trim() || undefined,
      });
      setDkSyncPreview(res);
      showToast(`Đã kéo ${res.totalFetched || 0} nhân sự từ DKPharma API để đối soát!`, 'success');
    } catch (err: unknown) {
      showToast(`Lỗi kết nối DKPharma API: ${getErrorMessage(err)}`, 'error');
    } finally {
      setDkSyncLoading(false);
    }
  };

  const handleApplyDkpharma = async () => {
    if (!dkSyncPreview?.items?.length) return;
    try {
      setDkSyncLoading(true);
      const res = await apiPost<ApiMessageResponse>('/api/v1/hrm/dkpharma/apply', {
        items: dkSyncPreview.items,
      });
      showToast(res.message || 'Đồng bộ thành công!', 'success');
      setDkSyncModalOpen(false);
      void loadEmployees();
    } catch (err: unknown) {
      showToast(`Lỗi lưu đồng bộ: ${getErrorMessage(err)}`, 'error');
    } finally {
      setDkSyncLoading(false);
    }
  };

  const handleOpenEditModal = (emp: Employee, ev?: React.MouseEvent) => {
    ev?.stopPropagation();
    setEditingEmp(emp);
    setInputMachineId(String(emp.machineUserId || nextMachineId || ''));
  };

  const handleSaveBindMachineId = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingEmp) return;
    const newId = Number(inputMachineId);
    if (!Number.isInteger(newId) || newId === 0) {
      showToast('Mã máy chấm công phải là số nguyên khác 0 (có thể nhập số âm)!', 'error');
      return;
    }
    try {
      setIsSavingBind(true);
      await apiPatch(`/api/v1/employees/${encodeURIComponent(editingEmp.employeeCode)}/machine-id`, {
        newMachineUserId: newId,
      });
      showToast(
        `Đã gắn Mã máy #${newId} cho nhân viên ${editingEmp.employeeName} (${editingEmp.employeeCode}) thành công!`,
        'success',
      );
      setEditingEmp(null);
      void loadEmployees();
    } catch (err: unknown) {
      showToast(`Lỗi gắn mã: ${getErrorMessage(err)}`, 'error');
    } finally {
      setIsSavingBind(false);
    }
  };

  const handleOpenDetailModal = (emp: Employee) => {
    setIsNewEmp(false);
    setDetailForm({
      employeeCode: emp.employeeCode || '',
      employeeName: emp.employeeName || '',
      gender: emp.gender || 'Nam',
      birthDate: emp.birthDate || '',
      machineUserId: emp.machineUserId ? String(emp.machineUserId) : '',
      companyCode: emp.companyCode || '',
      departmentCode: emp.departmentCode || '',
      title: emp.title || '',
      phone: emp.phone || '',
      email: emp.email || '',
      idCard: emp.idCard || '',
      mst: emp.mst || '',
      hireDate: emp.hireDate || '',
      workState: emp.workState || (emp.status === 'inactive' ? 'Nghỉ việc' : 'Đang làm'),
      note: emp.note || '',
      luongCB: Number(emp.luongCB || 0),
      luongBH: Number(emp.luongBH || 0),
      pcChiuThue: Number(emp.pcChiuThue || 0),
      pcKhongThue: Number(emp.pcKhongThue ?? 730000),
      soNPT: Number(emp.soNPT || 0),
      nganHang: emp.nganHang || '',
      stk: emp.stk || '',
    });
    setDetailModalOpen(true);
  };

  const handleOpenNewEmpModal = () => {
    setIsNewEmp(true);
    setDetailForm({
      ...INITIAL_DETAIL_FORM,
      machineUserId: nextMachineId ? String(nextMachineId) : '',
      companyCode: selectedCompany,
      departmentCode: organizationDepartments.find((department) => department.companyCode === selectedCompany && department.departmentName === selectedDept)?.departmentCode || '',
      hireDate: new Date().toISOString().slice(0, 10),
    });
    setDetailModalOpen(true);
  };

  const handleSaveDetail = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!detailForm.employeeCode.trim() || !detailForm.employeeName.trim()) {
      showToast('Vui lòng nhập đầy đủ Mã nhân viên và Họ tên!', 'warning');
      return;
    }
    const previous = employees.find((employee) => employee.employeeCode === detailForm.employeeCode);
    const organizationChanged = isNewEmp ||
      (previous?.companyCode || '') !== detailForm.companyCode ||
      (previous?.departmentCode || '') !== detailForm.departmentCode;
    if (organizationChanged && previous?.departmentCode && !detailForm.departmentCode) {
      showToast('Vui lòng chọn phòng ban của công ty đích.', 'warning');
      return;
    }
    const organizationFields = organizationChanged
      ? { companyCode: detailForm.companyCode, departmentCode: detailForm.departmentCode }
      : {};
    try {
      setIsSavingDetail(true);
      if (isNewEmp) {
        const mcc = Number(detailForm.machineUserId);
        if (!Number.isInteger(mcc) || mcc === 0) {
          showToast(
            'Mã chấm công (User ID) phải là số nguyên khác 0 (có thể nhập số âm)!',
            'warning',
          );
          setIsSavingDetail(false);
          return;
        }
        await apiPost('/api/v1/employees', {
          employeeCode: detailForm.employeeCode.trim(),
          employeeName: detailForm.employeeName.trim(),
          machineUserId: mcc,
          ...organizationFields,
          title: detailForm.title.trim() || undefined,
          phone: detailForm.phone.trim() || undefined,
          email: detailForm.email.trim() || undefined,
          status: 'active',
          action: 'upsert',
        });
      }
      await apiPatch(`/api/v1/employees/${encodeURIComponent(detailForm.employeeCode.trim())}/details`, {
        employeeName: detailForm.employeeName.trim(),
        gender: detailForm.gender,
        birthDate: detailForm.birthDate || undefined,
        ...(isNewEmp ? {} : organizationFields),
        title: detailForm.title.trim(),
        phone: detailForm.phone.trim(),
        email: detailForm.email.trim(),
        idCard: detailForm.idCard.trim(),
        mst: detailForm.mst.trim(),
        hireDate: detailForm.hireDate || undefined,
        workState: detailForm.workState,
        note: detailForm.note.trim(),
        luongCB: Number(detailForm.luongCB || 0),
        luongBH: Number(detailForm.luongBH || 0),
        pcChiuThue: Number(detailForm.pcChiuThue || 0),
        pcKhongThue: Number(detailForm.pcKhongThue || 0),
        soNPT: Number(detailForm.soNPT || 0),
        nganHang: detailForm.nganHang.trim(),
        stk: detailForm.stk.trim(),
      });
      showToast(
        isNewEmp
          ? `Đã thêm hồ sơ nhân sự ${detailForm.employeeName} thành công!`
          : `Đã cập nhật hồ sơ chi tiết ${detailForm.employeeName}!`,
        'success',
      );
      setDetailModalOpen(false);
      void loadEmployees();
    } catch (err: unknown) {
      showToast(`Lỗi lưu hồ sơ: ${getErrorMessage(err)}`, 'error');
    } finally {
      setIsSavingDetail(false);
    }
  };

  const handleQuickToggleStatus = async (emp: Employee, ev?: React.MouseEvent) => {
    ev?.stopPropagation();
    const nextStatus = emp.status === 'inactive' ? 'active' : 'inactive';
    const msg =
      nextStatus === 'inactive'
        ? `Xác nhận đánh dấu "${emp.employeeName}" (${emp.employeeCode}) ĐÃ NGHỈ VIỆC?\n\nNhân sự này sẽ được ẩn khỏi Bảng chấm công, Bảng lương & Phân ca nhưng vẫn giữ nguyên dữ liệu lịch sử.`
        : `Khôi phục trạng thái ĐANG LÀM VIỆC cho "${emp.employeeName}" (${emp.employeeCode})?`;
    if (!window.confirm(msg)) return;
    try {
      await apiPatch(`/api/v1/employees/${encodeURIComponent(emp.employeeCode)}/status`, {
        status: nextStatus,
      });
      showToast(
        nextStatus === 'inactive'
          ? `Đã chuyển ${emp.employeeName} sang Đã nghỉ việc (ẩn khỏi bảng công/lương)`
          : `Đã khôi phục ${emp.employeeName} về Đang làm việc`,
        'success',
      );
      void loadEmployees();
    } catch (err: unknown) {
      showToast(`Lỗi chuyển trạng thái: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleBatchStatus = async (targetStatus: 'active' | 'inactive') => {
    if (selectedCodes.length === 0) return;
    const label =
      targetStatus === 'inactive' ? 'ĐÃ NGHỈ VIỆC (ẩn khỏi bảng công/lương)' : 'ĐANG LÀM VIỆC';
    if (
      !window.confirm(
        `Xác nhận chuyển ${selectedCodes.length} nhân sự đã chọn sang trạng thái ${label}?`,
      )
    ) {
      return;
    }
    try {
      await apiPatch('/api/v1/employees/batch-status', {
        employeeCodes: selectedCodes,
        status: targetStatus,
      });
      showToast(`Đã cập nhật ${selectedCodes.length} nhân sự sang ${label}!`, 'success');
      void loadEmployees();
    } catch (err: unknown) {
      showToast(`Lỗi cập nhật hàng loạt: ${getErrorMessage(err)}`, 'error');
    }
  };

  const stats = useMemo(() => {
    const total = employees.length;
    const active = employees.filter((e) => e.status !== 'inactive').length;
    const inactive = employees.filter((e) => e.status === 'inactive').length;
    const unbound = employees.filter(
      (e) => e.status !== 'inactive' && (!e.machineUserId || e.machineUserId === 0),
    ).length;
    return { total, active, inactive, unbound };
  }, [employees]);

  const departments = useMemo(() => {
    if (Array.isArray(scopedDepts) && scopedDepts.length > 0) {
      return scopedDepts.filter((d) => Boolean(d && String(d).trim() !== ''));
    }
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.departmentName && String(e.departmentName).trim() !== '') {
        set.add(e.departmentName);
      }
    });
    return Array.from(set).sort();
  }, [employees, scopedDepts]);

  const filtered = useMemo(() => {
    return employees.filter((e) => {
      if (scopeDeptSet) {
        const empDept = String(e.departmentName || '').trim().toLowerCase();
        const isSelf = user?.employeeCode && e.employeeCode === user.employeeCode;
        if (!scopeDeptSet.has(empDept) && !isSelf) return false;
      }
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? e.status !== 'inactive' : e.status === 'inactive');
      const matchDept = !selectedDept || e.departmentName === selectedDept;
      const matchCompany = !selectedCompany || e.companyCode === selectedCompany;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        (e.employeeName && e.employeeName.toLowerCase().includes(q)) ||
        (e.employeeCode && e.employeeCode.toLowerCase().includes(q)) ||
        (e.title && e.title.toLowerCase().includes(q)) ||
        (e.companyName && e.companyName.toLowerCase().includes(q)) ||
        (e.departmentName && e.departmentName.toLowerCase().includes(q)) ||
        String(e.machineUserId || '').includes(q);
      return matchStatus && matchCompany && matchDept && matchSearch;
    });
  }, [employees, statusFilter, selectedCompany, selectedDept, search, scopeDeptSet, user?.employeeCode]);

  const handleExportExcel = () => {
    if (!filtered.length) {
      showToast('Không có dữ liệu nhân viên để xuất!', 'warning');
      return;
    }
    const headers = [
      'STT',
      'Mã NV',
      'Họ và tên',
      'Giới tính',
      'Ngày sinh',
      'Công ty',
      'Phòng ban',
      'Chức vụ',
      'Ngày vào làm',
      'Mã máy (ID)',
      'Lương cơ bản',
      'Lương đóng BH',
      'PC chịu thuế',
      'PC không thuế',
      'Số NPT',
      'Trạng thái',
      'MST',
      'CCCD',
      'Điện thoại',
      'Email',
      'Ngân hàng',
      'Số tài khoản',
      'Ghi chú',
    ];
    const rows = filtered.map((e, idx) => [
      idx + 1,
      e.employeeCode,
      e.employeeName,
      e.gender || 'Nam',
      e.birthDate || '',
      e.companyName || e.companyCode || '',
      e.departmentName || '',
      e.title || '',
      e.hireDate || '',
      e.machineUserId || 0,
      Number(e.luongCB || 0),
      Number(e.luongBH || 0),
      Number(e.pcChiuThue || 0),
      Number(e.pcKhongThue || 0),
      Number(e.soNPT || 0),
      e.workState || (e.status === 'inactive' ? 'Nghỉ việc' : 'Đang làm'),
      e.mst || '',
      e.idCard || '',
      e.phone || '',
      e.email || '',
      e.nganHang || '',
      e.stk || '',
      e.note || '',
    ]);
    exportToExcel(
      `Danh_Sach_Nhan_Vien_${new Date().toISOString().slice(0, 10)}`,
      headers,
      rows,
      'Nhan_Vien',
    );
    showToast('Đã xuất danh sách nhân viên ra file Excel!', 'success');
  };

  const toggleSelectAll = () => {
    if (selectedCodes.length === filtered.length) {
      setSelectedCodes([]);
    } else {
      setSelectedCodes(filtered.map((e) => e.employeeCode));
    }
  };

  const toggleOne = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const deptSelectOptions =
    selectedDept && !departments.includes(selectedDept)
      ? [selectedDept, ...departments]
      : departments;

  const tableColSpan = readOnly ? 10 : 12;

  const kpiCards = [
    {
      key: 'active',
      label: 'ĐANG LÀM VIỆC',
      value: stats.active,
      hint: 'Hiển thị trên Bảng công & Lương',
      borderClass: 'border-l-success',
      labelClass: 'text-success',
      valueClass: 'text-foreground',
      onClick: () => setStatusFilter('active'),
    },
    {
      key: 'inactive',
      label: 'ĐÃ NGHỈ VIỆC',
      value: stats.inactive,
      hint: 'Đã ẩn khỏi bảng công, giữ lịch sử DB',
      borderClass: 'border-l-destructive',
      labelClass: 'text-destructive',
      valueClass: 'text-destructive',
      onClick: () => setStatusFilter('inactive'),
    },
    {
      key: 'total',
      label: 'TỔNG HỒ SƠ TRONG DB',
      value: stats.total,
      hint: `${departments.length} phòng ban / phân xưởng`,
      borderClass: 'border-l-info',
      labelClass: 'text-info',
      valueClass: 'text-foreground',
      onClick: () => setStatusFilter('all'),
    },
    {
      key: 'unbound',
      label: 'CHƯA GẮN MÃ MÁY',
      value: stats.unbound,
      hint: `Mã máy gợi ý tiếp theo: #${nextMachineId || '--'}`,
      borderClass: 'border-l-warning',
      labelClass: 'text-warning',
      valueClass: 'text-warning',
      onClick: undefined,
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title="Hồ sơ nhân viên và tổ chức"
        subtitle="Hồ sơ nhân sự chi tiết (Thông tin cá nhân, Công việc, Lương & Phụ cấp, Mã máy chấm công) — tự động ẩn nhân sự Đã nghỉ việc khỏi bảng công/lương"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={handleExportExcel}>
              <Download className="size-4" aria-hidden="true" />
              Xuất Excel
            </Button>
            <Button type="button" variant="outline" onClick={loadEmployees} disabled={loading}>
              <RefreshCw
                className={cn('size-4', loading && 'animate-spin')}
                aria-hidden="true"
              />
              Làm mới
            </Button>
            {canManageOrganization && (
              <Button type="button" variant="outline" onClick={() => setOrganizationOpen(true)}>
                <Building2 className="size-4" aria-hidden="true" />
                Công ty &amp; Phòng ban
              </Button>
            )}
            {!readOnly && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSyncFromDevice}
                  disabled={isSyncingDevice}
                >
                  <RefreshCw
                    className={cn('size-4', isSyncingDevice && 'animate-spin')}
                    aria-hidden="true"
                  />
                  {isSyncingDevice ? 'Đang kéo...' : 'Kéo NV từ Máy CC'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePullHrm}
                  disabled={isPulling}
                >
                  <Users className="size-4" aria-hidden="true" />
                  {isPulling ? 'Đang kéo...' : 'Đồng bộ HRM'}
                </Button>
                <Button type="button" onClick={handleOpenNewEmpModal}>
                  <UserPlus className="size-4" aria-hidden="true" />
                  Thêm nhân viên
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* 4 Thẻ KPI */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
        {kpiCards.map((item) => {
          const cardContent = (
            <Card
              className={cn(
                'h-full gap-0 border-l-4 py-0 text-left transition-shadow',
                item.borderClass,
                item.onClick && 'cursor-pointer hover:shadow-md',
              )}
            >
              <CardContent className="px-4.5 py-3.5">
                <div className={cn('text-xs font-bold', item.labelClass)}>{item.label}</div>
                <div
                  className={cn(
                    'mt-1 text-[1.6rem] leading-tight font-extrabold tabular-nums',
                    item.valueClass,
                  )}
                >
                  {item.value}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">{item.hint}</div>
              </CardContent>
            </Card>
          );

          if (item.onClick) {
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className="rounded-xl text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {cardContent}
              </button>
            );
          }

          return <div key={item.key}>{cardContent}</div>;
        })}
      </div>

      {/* Thanh lọc & Thao tác hàng loạt */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <Tabs
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as StatusFilter)}
          >
            <TabsList className="h-auto flex-wrap border border-border bg-secondary/70 p-1">
              <TabsTrigger
                value="active"
                className="px-3 py-1 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs"
              >
                Đang làm ({stats.active})
              </TabsTrigger>
              <TabsTrigger
                value="inactive"
                className="px-3 py-1 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs"
              >
                Đã nghỉ việc ({stats.inactive})
              </TabsTrigger>
              <TabsTrigger
                value="all"
                className="px-3 py-1 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs"
              >
                Tất cả ({stats.total})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="relative min-w-[240px] flex-1 sm:w-[270px] sm:flex-initial">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="text"
              className="bg-background pl-9"
              placeholder="Tìm mã, tên, chức vụ, phòng ban..."
              aria-label="Tìm mã, tên, chức vụ, phòng ban"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="h-9 max-w-full rounded-md border border-input bg-background px-3 text-sm"
            aria-label="Lọc theo công ty"
            value={selectedCompany}
            onChange={(event) => { setSelectedCompany(event.currentTarget.value); setSelectedDept(''); }}
          >
            <option value="">Tất cả công ty</option>
            {companies.map((company) => <option key={company.companyCode} value={company.companyCode}>{company.companyName || company.companyCode}</option>)}
          </select>

          <Select
            value={selectedDept ? selectedDept : ALL_DEPTS_VALUE}
            onValueChange={(val) => setSelectedDept(val === ALL_DEPTS_VALUE ? '' : val)}
          >
            <SelectTrigger
              className="w-auto min-w-[200px] bg-background"
              aria-label="Lọc theo phòng ban"
            >
              <SelectValue placeholder={`Tất cả phòng ban (${departments.length})`} />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value={ALL_DEPTS_VALUE}>
                Tất cả phòng ban ({departments.length})
              </SelectItem>
              {deptSelectOptions.filter((name) => !selectedCompany || employees.some((employee) => employee.companyCode === selectedCompany && employee.departmentName === name)).map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && selectedCodes.length > 0 ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-destructive/30 bg-danger-soft font-bold text-destructive hover:bg-danger-soft/80 hover:text-destructive"
                onClick={() => handleBatchStatus('inactive')}
              >
                <UserX className="size-3.5" aria-hidden="true" />
                Cho nghỉ việc ({selectedCodes.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-success/30 bg-success-soft font-bold text-success hover:bg-success-soft/80 hover:text-success"
                onClick={() => handleBatchStatus('active')}
              >
                <UserCheck className="size-3.5" aria-hidden="true" />
                Khôi phục ({selectedCodes.length})
              </Button>
            </>
          ) : (
            <span className="text-xs text-muted-foreground">
              Bấm vào dòng để xem &amp; sửa hồ sơ chi tiết
            </span>
          )}
        </div>
      </div>

      {/* Bảng nhân sự theo mẫu Cham_cong_va_Tinh_luong.html */}
      <Card className="gap-0 overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              {!readOnly && (
                <TableHead className="w-10 text-center">
                  <Checkbox
                    checked={filtered.length > 0 && selectedCodes.length === filtered.length}
                    onCheckedChange={toggleSelectAll}
                    aria-label="Chọn tất cả nhân viên"
                  />
                </TableHead>
              )}
              <TableHead className="w-[85px]">Mã NV</TableHead>
              <TableHead>Họ và tên</TableHead>
              <TableHead>Công ty</TableHead>
              <TableHead>Phòng ban</TableHead>
              <TableHead>Ngày vào</TableHead>
              <TableHead>Mã máy</TableHead>
              <TableHead className="text-right">Lương cơ bản</TableHead>
              <TableHead className="text-right">Lương đóng BH</TableHead>
              <TableHead className="text-center">NPT</TableHead>
              <TableHead className="text-center">Trạng thái</TableHead>
              {!readOnly && <TableHead className="w-[150px] text-center">Thao tác</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={tableColSpan} className="py-8 text-center">
                  <div className="mx-auto flex max-w-md flex-col items-center gap-2 text-muted-foreground">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                    <span className="text-sm">Đang tải...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={tableColSpan}
                  className="py-8 text-center text-muted-foreground"
                >
                  Không có nhân viên nào phù hợp.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((e, i) => {
                const isUnbound = !e.machineUserId || e.machineUserId === 0;
                const isInactive = e.status === 'inactive';
                const workState = e.workState || (isInactive ? 'Nghỉ việc' : 'Đang làm');

                return (
                  <TableRow
                    key={`${e.employeeCode}-${e.machineUserId}-${i}`}
                    onClick={() => !readOnly && handleOpenDetailModal(e)}
                    className={cn(
                      !readOnly && 'cursor-pointer',
                      isInactive && 'bg-muted/40 opacity-75',
                    )}
                  >
                    {!readOnly && (
                      <TableCell
                        className="text-center"
                        onClick={(ev) => ev.stopPropagation()}
                      >
                        <Checkbox
                          checked={selectedCodes.includes(e.employeeCode)}
                          onCheckedChange={() => toggleOne(e.employeeCode)}
                          aria-label={`Chọn nhân viên ${e.employeeName}`}
                        />
                      </TableCell>
                    )}
                    <TableCell className="font-bold text-foreground">{e.employeeCode}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-8 shrink-0">
                          <AvatarFallback
                            className={cn(
                              'text-xs font-bold',
                              isInactive
                                ? 'bg-muted text-muted-foreground'
                                : 'bg-info-soft text-info',
                            )}
                          >
                            {getInitials(e.employeeName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="font-bold text-foreground">{e.employeeName}</div>
                          <div className="text-xs text-muted-foreground">
                            {e.title || 'Nhân viên'}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{e.companyName || e.companyCode || 'Chưa phân bổ'}</TableCell>
                    <TableCell>{e.departmentName || '-'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {e.hireDate || '—'}
                    </TableCell>
                    <TableCell>
                      {isUnbound ? (
                        <Badge
                          variant="outline"
                          className="border-destructive/30 bg-danger-soft font-semibold text-destructive"
                        >
                          Chưa gắn
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-info/30 bg-info-soft font-semibold text-info"
                        >
                          #{e.machineUserId}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatMoney(e.luongCB || 0)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {formatMoney(e.luongBH || 0)}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">{e.soNPT || 0}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className={getWorkStateBadgeClass(workState)}>
                        {workState}
                      </Badge>
                    </TableCell>
                    {!readOnly && (
                      <TableCell
                        className="text-center"
                        onClick={(ev) => ev.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs font-semibold text-primary"
                            onClick={() => setProfile360Code(e.employeeCode)}
                            title="Mở Hồ sơ Nhân sự 360° (CV, Thử việc, Hợp đồng, Lịch sử)"
                          >
                            360°
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            onClick={() => handleOpenDetailModal(e)}
                            title="Sửa hồ sơ chi tiết"
                            aria-label={`Sửa hồ sơ chi tiết ${e.employeeName}`}
                          >
                            <Edit3 className="size-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            onClick={(ev) => handleOpenEditModal(e, ev)}
                            title="Gắn / Đổi mã máy chấm công"
                            aria-label={`Gắn hoặc đổi mã máy chấm công cho ${e.employeeName}`}
                          >
                            <KeyRound className="size-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            className={cn(
                              isInactive
                                ? 'border-success/30 bg-success-soft text-success hover:bg-success-soft/80 hover:text-success'
                                : 'border-destructive/30 bg-danger-soft text-destructive hover:bg-danger-soft/80 hover:text-destructive',
                            )}
                            onClick={(ev) => handleQuickToggleStatus(e, ev)}
                            title={isInactive ? 'Khôi phục làm việc' : 'Đánh dấu đã nghỉ việc'}
                            aria-label={
                              isInactive
                                ? `Khôi phục làm việc cho ${e.employeeName}`
                                : `Đánh dấu đã nghỉ việc cho ${e.employeeName}`
                            }
                          >
                            {isInactive ? (
                              <UserCheck className="size-3.5" aria-hidden="true" />
                            ) : (
                              <UserX className="size-3.5" aria-hidden="true" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Modal Gắn / Đổi Mã Máy Chấm Công */}
      <BindMachineModal
        editingEmp={editingEmp}
        inputMachineId={inputMachineId}
        nextMachineId={nextMachineId}
        isSavingBind={isSavingBind}
        onClose={() => setEditingEmp(null)}
        onInputChange={setInputMachineId}
        onSubmit={handleSaveBindMachineId}
      />

      <OrganizationDialog
        open={organizationOpen}
        companies={companies}
        departments={organizationDepartments}
        onOpenChange={setOrganizationOpen}
        onSaved={async () => { await loadOrganization(); await loadEmployees(); }}
      />

      {/* Modal Hồ Sơ Chi Tiết Nhân Viên 3 Phần */}
      <EmployeeDetailModal
        open={detailModalOpen}
        isNewEmp={isNewEmp}
        detailForm={detailForm}
        companies={companies}
        departments={organizationDepartments}
        catalogReady={catalogReady && canManageOrganization}
        isSavingDetail={isSavingDetail}
        onOpenChange={setDetailModalOpen}
        onChangeForm={setDetailForm}
        onSubmit={handleSaveDetail}
      />

      {/* Modal Hồ sơ Nhân sự 360° (Vòng đời đầy đủ) */}
      <Employee360Dialog
        employeeCode={profile360Code}
        open={Boolean(profile360Code)}
        onOpenChange={(open) => {
          if (!open) setProfile360Code(null);
        }}
        canEdit={!readOnly}
      />

      {/* Modal Đồng bộ Nhân sự từ DKPharma App API */}
      <DkSyncModal
        open={dkSyncModalOpen}
        dkSyncForm={dkSyncForm}
        dkSyncPreview={dkSyncPreview}
        dkSyncLoading={dkSyncLoading}
        onOpenChange={setDkSyncModalOpen}
        onChangeForm={setDkSyncForm}
        onPreview={handlePreviewDkpharma}
        onApply={handleApplyDkpharma}
      />
    </div>
  );
}
