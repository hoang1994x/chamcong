import { useState, type FormEvent } from 'react';
import { apiPatch, apiPost } from '../api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface CompanyOption {
  companyCode: string;
  companyName: string | null;
}

export interface DepartmentOption {
  departmentCode: string;
  departmentName: string | null;
  companyCode: string | null;
}

type Action = 'create-company' | 'rename-company' | 'create-department' | 'assign-company';

interface OrganizationDialogProps {
  open: boolean;
  companies: CompanyOption[];
  departments: DepartmentOption[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
}

const selectClass = 'h-9 w-full rounded-md border border-input bg-background px-3 text-sm';
const actions: Record<Action, string> = {
  'create-company': 'Thêm công ty',
  'rename-company': 'Đổi tên công ty',
  'create-department': 'Thêm phòng ban',
  'assign-company': 'Gán công ty cho phòng ban chưa phân bổ',
};

export default function OrganizationDialog({ open, companies, departments, onOpenChange, onSaved }: OrganizationDialogProps) {
  const [action, setAction] = useState<Action>('create-company');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const isCompany = action === 'create-company' || action === 'rename-company';

  function resetFields() {
    setCode('');
    setName('');
    setCompanyCode('');
    setError('');
    setNotice('');
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      switch (action) {
        case 'create-company':
          await apiPost('/api/v1/organization/companies', { companyCode: code, companyName: name });
          break;
        case 'rename-company':
          await apiPatch(`/api/v1/organization/companies/${encodeURIComponent(companyCode)}`, { companyName: name });
          break;
        case 'create-department':
          await apiPost('/api/v1/organization/departments', { departmentCode: code, departmentName: name, companyCode });
          break;
        case 'assign-company':
          await apiPatch(`/api/v1/organization/departments/${encodeURIComponent(code)}/company`, { companyCode });
          break;
      }
      await onSaved();
      resetFields();
      setNotice('Đã lưu danh mục tổ chức.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể lưu danh mục tổ chức.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!saving) { resetFields(); onOpenChange(nextOpen); } }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Công ty và Phòng ban</DialogTitle>
          <DialogDescription>Danh mục dùng chung trong hồ sơ nhân viên và DK Request.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={save}>
          <fieldset disabled={saving} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="organization-action">Thao tác</Label>
              <select id="organization-action" className={selectClass} value={action} onChange={(event) => { setAction(event.currentTarget.value as Action); resetFields(); }}>
                {Object.entries(actions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            {action !== 'create-company' && (
              <div className="grid gap-1.5">
                <Label htmlFor="organization-company">Công ty</Label>
                <select id="organization-company" className={selectClass} required value={companyCode} onChange={(event) => {
                  const selected = event.currentTarget.value;
                  setCompanyCode(selected);
                  if (action === 'rename-company') setName(companies.find((company) => company.companyCode === selected)?.companyName || '');
                }}>
                  <option value="">Chọn công ty</option>
                  {companies.map((company) => <option key={company.companyCode} value={company.companyCode}>{company.companyName || company.companyCode}</option>)}
                </select>
              </div>
            )}
            {(action === 'create-company' || action === 'create-department') && (
              <div className="grid gap-1.5">
                <Label htmlFor="organization-code">{isCompany ? 'Mã công ty' : 'Mã phòng ban'}</Label>
                <Input id="organization-code" value={code} onChange={(event) => setCode(event.target.value)} maxLength={7} required />
              </div>
            )}
            {action === 'assign-company' ? (
              <div className="grid gap-1.5">
                <Label htmlFor="organization-department">Phòng ban</Label>
                <select id="organization-department" className={selectClass} value={code} required onChange={(event) => setCode(event.currentTarget.value)}>
                  <option value="">Chọn phòng ban chưa có công ty</option>
                  {departments.filter((department) => !department.companyCode).map((department) => (
                    <option key={department.departmentCode} value={department.departmentCode}>{department.departmentName || department.departmentCode}</option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid gap-1.5">
                <Label htmlFor="organization-name">{isCompany ? 'Tên công ty' : 'Tên phòng ban'}</Label>
                <Input id="organization-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={50} required />
              </div>
            )}
          </fieldset>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {notice && <p role="status" className="text-sm text-success">{notice}</p>}
          <DialogFooter>
            <Button type="submit" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
