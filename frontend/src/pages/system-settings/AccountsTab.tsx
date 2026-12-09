import { Edit2, Search, Trash2 } from 'lucide-react';
import type { RoleDefinition, RoleKey } from '../../types';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import AccountFormDialog from './AccountFormDialog';
import type { AccountsManager } from './useAccountsManager';

interface AccountsTabProps {
  manager: AccountsManager;
  currentUserRole?: RoleKey;
  rolesMap: Record<string, RoleDefinition>;
  roleList: RoleDefinition[];
}

export default function AccountsTab({
  manager,
  currentUserRole,
  rolesMap,
  roleList,
}: AccountsTabProps) {
  const {
    filteredAccounts,
    employeesList,
    accountSearch,
    setAccountSearch,
    editingAccount,
    accountForm,
    setAccountForm,
    openEditModal,
    closeModal,
    handleSaveAccount,
    handleToggleAccount,
    handleDeleteAccount,
  } = manager;

  return (
    <div className="flex flex-col gap-5">
      {/* Search bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            aria-label="Tìm theo tên đăng nhập, họ tên, phòng ban"
            className="bg-card pl-9"
            placeholder="Tìm theo tên đăng nhập, họ tên, phòng ban..."
            value={accountSearch}
            onChange={(e) => setAccountSearch(e.target.value)}
          />
        </div>
        <span className="text-xs font-semibold text-muted-foreground">
          Tổng số {filteredAccounts.length} tài khoản
        </span>
      </div>

      {/* Bảng tài khoản */}
      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12 px-3 text-center font-semibold text-muted-foreground">
                STT
              </TableHead>
              <TableHead className="px-3 font-semibold text-muted-foreground">
                Tên đăng nhập
              </TableHead>
              <TableHead className="px-3 font-semibold text-muted-foreground">
                Họ và Tên
              </TableHead>
              <TableHead className="px-3 font-semibold text-muted-foreground">
                Phòng ban
              </TableHead>
              <TableHead className="px-3 font-semibold text-muted-foreground">
                Vai trò (Quyền hạn)
              </TableHead>
              <TableHead className="px-3 font-semibold text-muted-foreground">
                Trạng thái
              </TableHead>
              <TableHead className="px-3 font-semibold text-muted-foreground">
                Đăng nhập gần nhất
              </TableHead>
              <TableHead className="w-24 px-3 text-center font-semibold text-muted-foreground">
                Thao tác
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAccounts.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                  Không tìm thấy tài khoản phù hợp
                </TableCell>
              </TableRow>
            ) : (
              filteredAccounts.map((acc, idx) => {
                const roleMeta = rolesMap?.[acc.role];
                return (
                  <TableRow key={acc.id} className={cn(!acc.active && 'opacity-60')}>
                    <TableCell className="px-3 text-center text-muted-foreground tabular-nums">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="px-3">
                      <span className="font-mono font-bold text-foreground">{acc.username}</span>
                      {acc.employeeCode && (
                        <div className="text-xs text-muted-foreground">
                          Mã NV: {acc.employeeCode}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="px-3 font-semibold text-foreground">
                      {acc.fullName}
                    </TableCell>
                    <TableCell className="px-3 whitespace-normal text-foreground/80">
                      {acc.department || '—'}
                      {acc.allowedDepartments && (
                        <div className="text-xs text-primary">
                          Kiêm: {acc.allowedDepartments}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="px-3">
                      <Badge
                        variant="secondary"
                        className="text-xs font-bold"
                        style={
                          roleMeta?.bgColor || roleMeta?.color
                            ? {
                                backgroundColor: roleMeta.bgColor || undefined,
                                color: roleMeta.color || undefined,
                              }
                            : undefined
                        }
                      >
                        {roleMeta?.label || acc.roleLabel || acc.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-3">
                      <button
                        type="button"
                        onClick={() => handleToggleAccount(acc)}
                        title="Bấm để bật / khóa tài khoản"
                        className={cn(
                          'inline-flex cursor-pointer items-center rounded-full px-2.5 py-0.5 text-xs font-bold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                          acc.active
                            ? 'bg-success-soft text-success hover:bg-success-soft/80'
                            : 'bg-danger-soft text-destructive hover:bg-danger-soft/80',
                        )}
                      >
                        {acc.active ? '● Hoạt động' : '● Đã khóa'}
                      </button>
                    </TableCell>
                    <TableCell className="px-3 text-xs text-muted-foreground">
                      {acc.lastLogin}
                    </TableCell>
                    <TableCell className="px-3 text-center">
                      <div className="flex justify-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => openEditModal(acc)}
                          aria-label={`Chỉnh sửa tài khoản ${acc.username}`}
                          title="Chỉnh sửa tài khoản"
                        >
                          <Edit2 className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          className="text-destructive hover:bg-danger-soft hover:text-destructive"
                          onClick={() => handleDeleteAccount(acc.id)}
                          aria-label={`Xóa tài khoản ${acc.username}`}
                          title="Xóa tài khoản"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modal Thêm / Sửa tài khoản */}
      <AccountFormDialog
        editingAccount={editingAccount}
        accountForm={accountForm}
        setAccountForm={setAccountForm}
        employeesList={employeesList}
        roleList={roleList}
        currentUserRole={currentUserRole}
        onClose={closeModal}
        onSubmit={handleSaveAccount}
      />
    </div>
  );
}
