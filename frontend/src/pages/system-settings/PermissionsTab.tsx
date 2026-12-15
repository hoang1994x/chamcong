import { Fragment, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Edit2, Plus, RefreshCw, Save, Search, Trash2 } from 'lucide-react';
import { apiDelete, apiPost } from '../../api';
import { Input } from '@/components/ui/input';
import type {
  DataScope,
  PermissionAction,
  RbacModule,
  RoleDefinition,
  RoleKey,
} from '../../types';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import RoleMetaDialog from './RoleMetaDialog';
import {
  getErrorMessage,
  type PermissionsMap,
  type RoleModalState,
  type RoleRecord,
  type ShowToastFn,
} from './types';

interface PermissionsTabProps {
  currentUserRole?: RoleKey;
  roleList: RoleDefinition[];
  rbacModules: RbacModule[];
  refreshRoles: () => Promise<void>;
  hasPermission: (moduleKey: string, action?: PermissionAction | string) => boolean;
  showToast: ShowToastFn;
}

const ACTION_COLUMNS: ReadonlyArray<{ key: PermissionAction; label: string }> = [
  { key: 'view', label: 'Xem' },
  { key: 'create', label: 'Thêm' },
  { key: 'edit', label: 'Sửa' },
  { key: 'delete', label: 'Xóa' },
  { key: 'approve', label: 'Duyệt/Chốt' },
  { key: 'export', label: 'Xuất File' },
];

export default function PermissionsTab({
  currentUserRole,
  roleList,
  rbacModules,
  refreshRoles,
  hasPermission,
  showToast,
}: PermissionsTabProps) {
  const [selectedRoleKey, setSelectedRoleKey] = useState<string>('employee');
  const [draftPermissions, setDraftPermissions] = useState<PermissionsMap>({});
  const [isSavingRole, setIsSavingRole] = useState<boolean>(false);
  const [roleModal, setRoleModal] = useState<RoleModalState | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [moduleSearch, setModuleSearch] = useState<string>('');

  useEffect(() => {
    void refreshRoles();
  }, [refreshRoles]);

  const selectedRoleObj = useMemo<RoleRecord | null>(
    () =>
      (roleList.find((r) => (r.roleKey || r.key) === selectedRoleKey) ||
        roleList[0] ||
        null) as RoleRecord | null,
    [roleList, selectedRoleKey],
  );

  useEffect(() => {
    if (selectedRoleObj?.permissions) {
      setDraftPermissions(
        JSON.parse(JSON.stringify(selectedRoleObj.permissions)) as PermissionsMap,
      );
    }
  }, [selectedRoleObj]);

  const toggleModulePerm = (
    modKey: string,
    field: PermissionAction | 'scope',
    value: boolean | DataScope,
  ) => {
    setDraftPermissions((prev) => {
      const cur = prev[modKey] || {
        view: false,
        create: false,
        edit: false,
        delete: false,
        approve: false,
        export: false,
        scope: selectedRoleObj?.dataScope || 'self',
      };
      const next = { ...cur, [field]: value };
      // Khi tắt "Xem": GIỮ NGUYÊN các quyền create/edit/delete/approve/export đã cấu hình
      // để khi bật lại "Xem" không phải chọn lại từ đầu (AuthContext sẽ tự khóa thao tác khi !view).
      // Nếu bật bất kỳ thao tác nào thì tự động bật Xem
      if (field !== 'view' && field !== 'scope' && value) {
        next.view = true;
      }
      return { ...prev, [modKey]: next };
    });
  };

  const setModuleAll = (mod: RbacModule, enable: boolean) => {
    setDraftPermissions((prev) => {
      const cur = prev[mod.key] || { scope: selectedRoleObj?.dataScope || 'self' };
      const next = {
        ...cur,
        view: enable,
        create: enable && mod.actions.includes('create'),
        edit: enable && mod.actions.includes('edit'),
        delete: enable && mod.actions.includes('delete'),
        approve: enable && mod.actions.includes('approve'),
        export: enable && mod.actions.includes('export'),
      };
      return { ...prev, [mod.key]: next };
    });
  };

  const setGroupMode = (mods: RbacModule[], mode: 'view_only' | 'full' | 'off') => {
    setDraftPermissions((prev) => {
      const nextMap = { ...prev };
      for (const mod of mods) {
        const cur = nextMap[mod.key] || { scope: selectedRoleObj?.dataScope || 'self' };
        if (mode === 'off') {
          nextMap[mod.key] = {
            ...cur,
            view: false,
            create: false,
            edit: false,
            delete: false,
            approve: false,
            export: false,
          };
        } else if (mode === 'view_only') {
          nextMap[mod.key] = {
            ...cur,
            view: true,
            create: false,
            edit: false,
            delete: false,
            approve: false,
            export: false,
          };
        } else {
          nextMap[mod.key] = {
            ...cur,
            view: true,
            create: mod.actions.includes('create'),
            edit: mod.actions.includes('edit'),
            delete: mod.actions.includes('delete'),
            approve: mod.actions.includes('approve'),
            export: mod.actions.includes('export'),
          };
        }
      }
      return nextMap;
    });
  };

  const moduleGroups = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, RbacModule[]>();
    const q = moduleSearch.trim().toLowerCase();
    for (const m of rbacModules || []) {
      const grp = m.group || 'Khác';
      if (selectedGroup !== 'ALL' && grp !== selectedGroup) continue;
      if (q) {
        const hay = `${m.label} ${m.description || ''} ${m.key} ${grp}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      if (!map.has(grp)) {
        order.push(grp);
        map.set(grp, []);
      }
      map.get(grp)!.push(m);
    }
    return order.map((g) => ({ group: g, modules: map.get(g)! }));
  }, [rbacModules, selectedGroup, moduleSearch]);

  const allGroupNames = useMemo(() => {
    const set = new Set<string>();
    for (const m of rbacModules || []) set.add(m.group || 'Khác');
    return Array.from(set);
  }, [rbacModules]);

  const handleSaveRolePermissions = async () => {
    if (!selectedRoleObj) return;
    try {
      setIsSavingRole(true);
      await apiPost('/api/v1/settings/roles', {
        roleKey: selectedRoleObj.roleKey || selectedRoleObj.key,
        label: selectedRoleObj.label,
        description: selectedRoleObj.description,
        dataScope: selectedRoleObj.dataScope,
        color: selectedRoleObj.color,
        bgColor: selectedRoleObj.bgColor,
        sortOrder: selectedRoleObj.sortOrder,
        permissions: draftPermissions,
      });
      await refreshRoles();
      showToast(`Đã lưu ma trận phân quyền cho vai trò "${selectedRoleObj.label}"!`, 'success');
    } catch (err: unknown) {
      showToast(`Lỗi lưu phân quyền: ${getErrorMessage(err)}`, 'error');
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleSaveRoleMeta = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!roleModal) return;
    try {
      setIsSavingRole(true);
      const saved = await apiPost<{ roleKey?: string }>('/api/v1/settings/roles', {
        roleKey: roleModal.roleKey,
        label: roleModal.label,
        description: roleModal.description,
        dataScope: roleModal.dataScope,
        color: roleModal.color,
        bgColor: roleModal.bgColor,
        permissions: roleModal.isNew ? {} : draftPermissions,
      });
      await refreshRoles();
      if (saved?.roleKey) setSelectedRoleKey(saved.roleKey);
      setRoleModal(null);
      showToast(
        roleModal.isNew
          ? `Đã tạo vai trò "${roleModal.label}"!`
          : `Đã cập nhật vai trò "${roleModal.label}"!`,
        'success',
      );
    } catch (err: unknown) {
      showToast(`Lỗi lưu vai trò: ${getErrorMessage(err)}`, 'error');
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleDeleteCustomRole = async (roleObj: RoleRecord) => {
    const key = roleObj.roleKey || roleObj.key;
    if (!window.confirm(`Bạn có chắc muốn xóa vai trò "${roleObj.label}" (${key})?`)) return;
    try {
      await apiDelete(`/api/v1/settings/roles/${encodeURIComponent(key)}`);
      await refreshRoles();
      setSelectedRoleKey('employee');
      showToast(`Đã xóa vai trò "${roleObj.label}"`, 'info');
    } catch (err: unknown) {
      showToast(`Không thể xóa: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleResetDefaultRoles = async () => {
    if (
      !window.confirm(
        'Khôi phục ma trận quyền mặc định cho 5 vai trò gốc (các vai trò tự tạo vẫn được giữ nguyên)?',
      )
    ) {
      return;
    }
    try {
      await apiPost('/api/v1/settings/roles/reset-defaults', {});
      await refreshRoles();
      showToast('Đã khôi phục phân quyền mặc định cho 5 vai trò gốc!', 'success');
    } catch (err: unknown) {
      showToast(`Lỗi khôi phục: ${getErrorMessage(err)}`, 'error');
    }
  };

  const selectedRoleKeyVal = selectedRoleObj?.roleKey || selectedRoleObj?.key;
  const isAdminRole = selectedRoleKeyVal === 'admin';
  const isProtectedRole =
    currentUserRole !== 'admin' &&
    Boolean(selectedRoleKeyVal) &&
    (selectedRoleKeyVal === currentUserRole || selectedRoleKeyVal === 'admin');

  return (
    <div className="flex flex-col gap-4">
      {/* Thanh chọn vai trò & thao tác vai trò */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-muted px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {roleList.map((r) => {
            const key = r.roleKey || r.key;
            const isSelected = key === selectedRoleKeyVal;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedRoleKey(key)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  isSelected
                    ? 'border-2 border-primary bg-accent font-bold text-accent-foreground'
                    : 'border border-border bg-card font-semibold text-foreground/80 hover:bg-card/80 hover:text-foreground',
                )}
                style={
                  isSelected && (r.color || r.bgColor)
                    ? {
                        borderColor: r.color || undefined,
                        backgroundColor: r.bgColor || undefined,
                        color: r.color || undefined,
                      }
                    : undefined
                }
              >
                <span>{r.label}</span>
                {!r.isSystem && <span className="text-[11px] opacity-75">(Tùy chỉnh)</span>}
              </button>
            );
          })}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setRoleModal({
                isNew: true,
                roleKey: '',
                label: '',
                description: '',
                dataScope: 'department',
                color: '#0f766e',
                bgColor: '#f0fdfa',
              })
            }
          >
            <Plus className="size-3.5" aria-hidden="true" /> Thêm vai trò mới
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentUserRole === 'admin' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetDefaultRoles}
              title="Khôi phục quyền mặc định cho 5 vai trò gốc"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" /> Khôi phục mặc định
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={handleSaveRolePermissions}
            disabled={isSavingRole || !selectedRoleObj || isProtectedRole}
          >
            <Save className="size-4" aria-hidden="true" />{' '}
            {isSavingRole ? 'Đang lưu...' : 'Lưu ma trận phân quyền'}
          </Button>
        </div>
      </div>

      {isProtectedRole && (
        <Alert className="border-warning/30 border-l-4 border-l-warning bg-warning-soft text-foreground">
          <AlertTriangle className="text-warning" aria-hidden="true" />
          <AlertDescription className="text-foreground/90">
            <span>
              <strong>Giới hạn bảo mật:</strong> Bạn không thể tự chỉnh sửa quyền của chính vai trò mình đang giữ hoặc vai trò Admin hệ thống.
            </span>
          </AlertDescription>
        </Alert>
      )}

      {/* Thông tin vai trò đang chọn */}
      {selectedRoleObj && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-base text-foreground">{selectedRoleObj.label}</strong>
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                {selectedRoleKeyVal}
              </code>
              <Badge variant="secondary" className="bg-accent text-accent-foreground">
                Phạm vi mặc định:{' '}
                {selectedRoleObj.dataScope === 'all'
                  ? 'Toàn Tập đoàn (8 Công ty)'
                  : selectedRoleObj.dataScope === 'company'
                    ? 'Trong Công ty thành viên'
                    : selectedRoleObj.dataScope === 'org_tree'
                      ? 'Nhánh quản lý (+ kiêm nhiệm)'
                      : selectedRoleObj.dataScope === 'department'
                        ? 'Phòng ban trực tiếp'
                        : 'Chỉ bản thân'}
              </Badge>
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {selectedRoleObj.description || 'Chưa có mô tả cho vai trò này.'}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setRoleModal({
                  isNew: false,
                  roleKey: selectedRoleKeyVal || '',
                  label: selectedRoleObj.label,
                  description: selectedRoleObj.description || '',
                  dataScope: selectedRoleObj.dataScope || 'self',
                  color: selectedRoleObj.color || '#334155',
                  bgColor: selectedRoleObj.bgColor || '#f1f5f9',
                })
              }
            >
              <Edit2 className="size-3.5" aria-hidden="true" /> Sửa thông tin vai trò
            </Button>
            {!selectedRoleObj.isSystem && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-destructive hover:bg-danger-soft hover:text-destructive"
                onClick={() => handleDeleteCustomRole(selectedRoleObj)}
              >
                <Trash2 className="size-3.5" aria-hidden="true" /> Xóa vai trò
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Bộ lọc nhóm chức năng & tìm kiếm nhanh */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={selectedGroup === 'ALL' ? 'default' : 'outline'}
            onClick={() => setSelectedGroup('ALL')}
          >
            Tất cả nhóm ({(rbacModules || []).length})
          </Button>
          {allGroupNames.map((g) => (
            <Button
              key={g}
              type="button"
              size="xs"
              variant={selectedGroup === g ? 'default' : 'outline'}
              onClick={() => setSelectedGroup(g)}
            >
              {g}
            </Button>
          ))}
        </div>
        <div className="relative w-full sm:w-60">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-8 pl-8 text-xs"
            placeholder="Tìm phân hệ, chức năng..."
            value={moduleSearch}
            onChange={(e) => setModuleSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Bảng ma trận phân quyền chi tiết */}
      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow className="hover:bg-transparent">
              <TableHead className="min-w-[240px] px-3 font-semibold text-muted-foreground">
                Phân hệ / Chức năng
              </TableHead>
              {ACTION_COLUMNS.map((col) => (
                <TableHead
                  key={col.key}
                  className={cn(
                    'w-20 px-2 text-center font-semibold',
                    col.key === 'view'
                      ? 'bg-emerald-50/80 text-emerald-800 border-x border-emerald-200/70'
                      : 'text-muted-foreground',
                  )}
                >
                  {col.key === 'view' ? 'Xem (View)' : col.label}
                </TableHead>
              ))}
              <TableHead className="w-36 px-3 text-center font-semibold text-muted-foreground">
                Phạm vi dữ liệu
              </TableHead>
              <TableHead className="w-28 px-3 text-center font-semibold text-muted-foreground">
                Chọn nhanh
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {moduleGroups.map(({ group, modules }) => (
              <Fragment key={group}>
                <TableRow className="bg-primary/5 hover:bg-primary/5">
                  <TableCell colSpan={ACTION_COLUMNS.length + 2} className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold tracking-wide text-primary uppercase">
                        {group}
                      </span>
                      <Badge variant="secondary" className="text-[10px]">
                        {modules.length} mục
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="px-2 py-1.5 text-center">
                    {!isAdminRole && !isProtectedRole && (
                      <div className="flex justify-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          title="Chỉ bật quyền Xem cho cả nhóm"
                          onClick={() => setGroupMode(modules, 'view_only')}
                        >
                          Xem
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          title="Bật toàn quyền cả nhóm"
                          onClick={() => setGroupMode(modules, 'full')}
                        >
                          Full
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="text-destructive hover:bg-danger-soft hover:text-destructive"
                          title="Tắt toàn bộ cả nhóm"
                          onClick={() => setGroupMode(modules, 'off')}
                        >
                          Tắt
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>

                {modules.map((mod) => {
                  const perm = draftPermissions[mod.key] || {
                    view: false,
                    create: false,
                    edit: false,
                    delete: false,
                    approve: false,
                    export: false,
                    scope: selectedRoleObj?.dataScope || 'self',
                  };

                  return (
                    <TableRow key={mod.key} className={cn(mod.parentKey && 'bg-muted/40')}>
                      <TableCell className={cn('px-3 py-2.5 whitespace-normal', mod.parentKey && 'pl-7')}>
                        <div
                          className={cn(
                            mod.parentKey
                              ? 'text-xs font-semibold text-foreground/85'
                              : 'text-sm font-bold text-foreground',
                          )}
                        >
                          {mod.label}
                        </div>
                        {mod.description && (
                          <div className="text-xs text-muted-foreground">{mod.description}</div>
                        )}
                      </TableCell>

                      {ACTION_COLUMNS.map((col) => {
                        const act = col.key;
                        const supported = mod.actions.includes(act);
                        const lockedByView = !isAdminRole && act !== 'view' && !perm.view;
                        const lacksCallerPerm =
                          currentUserRole !== 'admin' && !hasPermission(mod.key, act);
                        const disabledCell =
                          isAdminRole || isProtectedRole || lockedByView || lacksCallerPerm;

                        return (
                          <TableCell
                            key={act}
                            className={cn(
                              'px-2 text-center',
                              act === 'view' && 'bg-emerald-50/40 border-x border-emerald-200/50',
                            )}
                          >
                            {supported ? (
                              <div className="flex justify-center">
                                <Checkbox
                                  checked={isAdminRole ? true : Boolean(perm[act])}
                                  disabled={disabledCell}
                                  aria-label={`${mod.label} - ${col.label}`}
                                  title={
                                    isProtectedRole
                                      ? 'Không được sửa vai trò của chính bạn hoặc Admin'
                                      : lacksCallerPerm
                                        ? 'Bạn không thể cấp quyền mà bản thân chưa có'
                                        : lockedByView
                                          ? 'Đang giữ quyền đã lưu — bật "Xem" để kích hoạt lại thao tác'
                                          : undefined
                                  }
                                  onCheckedChange={(checked) =>
                                    toggleModulePerm(mod.key, act, checked === true)
                                  }
                                />
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground/40">—</span>
                            )}
                          </TableCell>
                        );
                      })}

                      <TableCell className="px-3 text-center">
                        <NativeSelect
                          aria-label={`Phạm vi dữ liệu cho ${mod.label}`}
                          className="h-8 min-w-[165px] py-1 text-xs"
                          disabled={isAdminRole || isProtectedRole || !perm.view}
                          value={isAdminRole ? 'all' : perm.scope || 'self'}
                          onChange={(e) =>
                            toggleModulePerm(mod.key, 'scope', e.target.value as DataScope)
                          }
                        >
                          <option value="self">Chỉ bản thân</option>
                          <option value="department">Phòng ban trực tiếp</option>
                          <option value="org_tree">Nhánh quản lý (+ kiêm nhiệm)</option>
                          <option value="company">Trong Công ty thành viên</option>
                          <option value="all">Toàn Tập đoàn (Tất cả Cty)</option>
                        </NativeSelect>
                      </TableCell>

                      <TableCell className="px-3 text-center">
                        {!isAdminRole ? (
                          <div className="flex justify-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              disabled={isProtectedRole}
                              onClick={() => setModuleAll(mod, true)}
                            >
                              Full
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              disabled={isProtectedRole}
                              className="text-destructive hover:bg-danger-soft hover:text-destructive"
                              onClick={() => setModuleAll(mod, false)}
                            >
                              Tắt
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs font-bold text-warning">Toàn quyền</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Modal Thêm / Sửa thông tin vai trò */}
      <RoleMetaDialog
        roleModal={roleModal}
        setRoleModal={setRoleModal}
        isSavingRole={isSavingRole}
        onClose={() => setRoleModal(null)}
        onSubmit={handleSaveRoleMeta}
      />
    </div>
  );
}
