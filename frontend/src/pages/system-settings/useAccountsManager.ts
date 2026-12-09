import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiDelete, apiGet, apiPatch, apiPost } from '../../api';
import { ROLES } from '../../config/roles';
import type { RoleDefinition } from '../../types';
import {
  getErrorMessage,
  type AccountFormState,
  type AccountRecord,
  type EmployeeOption,
  type ShowToastFn,
} from './types';

const DEFAULT_ACCOUNT_FORM: AccountFormState = {
  username: '',
  fullName: '',
  role: 'employee',
  department: '',
  employeeCode: '',
  allowedDepartments: '',
  password: '',
  active: true,
};

interface UseAccountsManagerArgs {
  active: boolean;
  rolesMap: Record<string, RoleDefinition>;
  showToast: ShowToastFn;
}

export function useAccountsManager({ active, rolesMap, showToast }: UseAccountsManagerArgs) {
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [employeesList, setEmployeesList] = useState<EmployeeOption[]>([]);
  const [isSyncingAccs, setIsSyncingAccs] = useState<boolean>(false);
  const [accountSearch, setAccountSearch] = useState<string>('');
  const [editingAccount, setEditingAccount] = useState<Partial<AccountRecord> | null>(null);
  const [accountForm, setAccountForm] = useState<AccountFormState>(DEFAULT_ACCOUNT_FORM);

  const loadAccounts = useCallback(async () => {
    try {
      const rows = await apiGet<AccountRecord[] | null>('/api/v1/settings/accounts');
      setAccounts(
        (rows || []).map((a) => ({
          ...a,
          roleLabel: rolesMap?.[a.role]?.label || ROLES[a.role]?.label || a.role,
          status: a.active ? 'active' : 'inactive',
        })),
      );
    } catch (err: unknown) {
      showToast(`Lỗi tải tài khoản: ${getErrorMessage(err)}`, 'error');
    }
  }, [rolesMap, showToast]);

  const loadEmployeesForAccount = useCallback(async () => {
    try {
      const rows = await apiGet<EmployeeOption[] | { records?: EmployeeOption[] }>(
        '/api/v1/employees',
      );
      const list = Array.isArray(rows) ? rows : rows?.records || [];
      setEmployeesList(list.filter((e) => e.status !== 'inactive'));
    } catch {
      // Optional quick-fill data
    }
  }, []);

  useEffect(() => {
    if (active) {
      void loadAccounts();
      void loadEmployeesForAccount();
    }
  }, [active, loadAccounts, loadEmployeesForAccount]);

  const filteredAccounts = useMemo(() => {
    if (!accountSearch.trim()) return accounts;
    const q = accountSearch.toLowerCase();
    return accounts.filter(
      (a) =>
        a.username.toLowerCase().includes(q) ||
        a.fullName.toLowerCase().includes(q) ||
        (a.employeeCode || '').toLowerCase().includes(q) ||
        (a.department || '').toLowerCase().includes(q) ||
        (a.roleLabel || '').toLowerCase().includes(q),
    );
  }, [accounts, accountSearch]);

  const openCreateModal = useCallback(() => {
    setEditingAccount({});
    setAccountForm(DEFAULT_ACCOUNT_FORM);
  }, []);

  const openEditModal = useCallback((acc: AccountRecord) => {
    setEditingAccount(acc);
    setAccountForm({
      username: acc.username,
      fullName: acc.fullName,
      role: acc.role,
      department: acc.department || '',
      employeeCode: acc.employeeCode || '',
      allowedDepartments: acc.allowedDepartments || '',
      password: '',
      active: acc.active !== false,
    });
  }, []);

  const closeModal = useCallback(() => {
    setEditingAccount(null);
  }, []);

  const handleSaveAccount = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!accountForm.username || !accountForm.fullName) {
      showToast('Vui lòng nhập tên đăng nhập và họ tên', 'warning');
      return;
    }
    try {
      await apiPost('/api/v1/settings/accounts', {
        id: editingAccount?.id || undefined,
        username: accountForm.username.trim(),
        fullName: accountForm.fullName.trim(),
        role: accountForm.role,
        department: accountForm.department || '',
        employeeCode: accountForm.employeeCode?.trim() || '',
        allowedDepartments: accountForm.allowedDepartments?.trim() || '',
        password: accountForm.password || undefined,
        active: accountForm.active !== false,
      });
      showToast(
        editingAccount?.id
          ? 'Cập nhật tài khoản thành công'
          : 'Thêm tài khoản người dùng mới thành công',
        'success',
      );
      setEditingAccount(null);
      void loadAccounts();
    } catch (err: unknown) {
      showToast(`Lỗi lưu tài khoản: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleToggleAccount = async (acc: AccountRecord) => {
    try {
      await apiPatch(`/api/v1/settings/accounts/${acc.id}/toggle`, { active: !acc.active });
      showToast(
        !acc.active
          ? `Đã mở khóa tài khoản ${acc.username}`
          : `Đã khóa tài khoản ${acc.username}`,
        'info',
      );
      void loadAccounts();
    } catch (err: unknown) {
      showToast(`Lỗi cập nhật trạng thái: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleSyncAccountsFromEmployees = async () => {
    try {
      setIsSyncingAccs(true);
      const res = await apiPost<{ createdCount?: number }>(
        '/api/v1/settings/accounts/sync-employees',
        {},
      );
      const createdCount = res?.createdCount ?? 0;
      showToast(
        `Đã đồng bộ từ DS nhân viên: tạo mới ${createdCount} tài khoản.`,
        createdCount > 0 ? 'success' : 'info',
      );
      void loadAccounts();
    } catch (err: unknown) {
      showToast(`Lỗi đồng bộ tài khoản: ${getErrorMessage(err)}`, 'error');
    } finally {
      setIsSyncingAccs(false);
    }
  };

  const handleDeleteAccount = async (id: AccountRecord['id']) => {
    if (!window.confirm('Bạn có chắc muốn xóa tài khoản này?')) return;
    try {
      await apiDelete(`/api/v1/settings/accounts/${id}`);
      showToast('Đã xóa tài khoản', 'info');
      void loadAccounts();
    } catch (err: unknown) {
      showToast(`Lỗi xóa tài khoản: ${getErrorMessage(err)}`, 'error');
    }
  };

  return {
    filteredAccounts,
    employeesList,
    isSyncingAccs,
    accountSearch,
    setAccountSearch,
    editingAccount,
    accountForm,
    setAccountForm,
    openCreateModal,
    openEditModal,
    closeModal,
    handleSaveAccount,
    handleToggleAccount,
    handleSyncAccountsFromEmployees,
    handleDeleteAccount,
  };
}

export type AccountsManager = ReturnType<typeof useAccountsManager>;
