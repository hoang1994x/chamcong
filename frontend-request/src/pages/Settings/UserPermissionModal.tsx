import { useState, useEffect } from 'react';
import {
    AlertCircle,
    Info,
    KeyRound,
    Loader2,
    ShieldCheck,
    User,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getUserPermissions } from '../../services/rbacService';

interface UserPermissionModalProps {
    open: boolean;
    onClose: () => void;
    user?: any;
    rolesList?: any[];
    permissionsAll?: any[];
    permissionsGrouped?: Record<string, any[]>;
    onSave: (userId: any, roleIds: any[], permissions: any[]) => Promise<void> | void;
}

function UserPermissionModal({
    open,
    onClose,
    user,
    rolesList = [],
    permissionsAll = [],
    permissionsGrouped = {},
    onSave,
}: UserPermissionModalProps) {
    const [tabIndex, setTabIndex] = useState(0);
    const [selectedRoleIds, setSelectedRoleIds] = useState<Set<any>>(new Set());
    // customPermissionsMap: permId -> true (grant) | false (deny)
    const [customPermissionsMap, setCustomPermissionsMap] = useState<Map<any, boolean>>(new Map());
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!user || !open) return;

        const fetchDetails = async () => {
            try {
                setLoadingDetails(true);
                setError('');
                const res = await getUserPermissions(user.id);
                const data = res.data;

                // 1. Roles hiện tại của user
                const roleIds = new Set(
                    Array.isArray(data.roles) ? data.roles.map((r: any) => r.id) : []
                );
                setSelectedRoleIds(roleIds);

                // 2. Custom permissions hiện tại
                const permMap = new Map<any, boolean>();
                if (Array.isArray(data.customPermissions)) {
                    data.customPermissions.forEach((cp: any) => {
                        if (cp.permission_id) {
                            permMap.set(cp.permission_id, cp.is_granted);
                        }
                    });
                }
                setCustomPermissionsMap(permMap);
            } catch (err) {
                console.error('Error fetching user permission details:', err);
                setError('Không thể tải thông tin phân quyền của nhân viên này');
            } finally {
                setLoadingDetails(false);
            }
        };

        fetchDetails();
    }, [user, open]);

    const handleToggleRole = (roleId: any) => {
        const next = new Set(selectedRoleIds);
        if (next.has(roleId)) {
            next.delete(roleId);
        } else {
            next.add(roleId);
        }
        setSelectedRoleIds(next);
    };

    // Quyền kế thừa từ các Role đã chọn
    const inheritedPermissionCodes = new Set<string>();
    rolesList.forEach((r) => {
        if (selectedRoleIds.has(r.id)) {
            if (Array.isArray(r.permissions)) {
                r.permissions.forEach((p: any) => inheritedPermissionCodes.add(p.code));
            }
        }
    });

    const handleSetCustomPermissionState = (permId: any, state: string) => {
        // state: 'inherit' | 'grant' | 'deny'
        const next = new Map(customPermissionsMap);
        if (state === 'inherit') {
            next.delete(permId);
        } else if (state === 'grant') {
            next.set(permId, true);
        } else if (state === 'deny') {
            next.set(permId, false);
        }
        setCustomPermissionsMap(next);
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            setError('');

            const roleIdsArray = Array.from(selectedRoleIds);
            const permissionsArray = Array.from(customPermissionsMap.entries()).map(
                ([permissionId, isGranted]) => ({
                    permissionId,
                    isGranted,
                })
            );

            await onSave(user.id, roleIdsArray, permissionsArray);
            onClose();
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || 'Lỗi khi lưu phân quyền');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
                <DialogHeader className="px-6 pt-5 pb-3 pr-12 text-left">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <Avatar className="size-9 bg-primary text-primary-foreground">
                                <AvatarFallback className="bg-primary text-primary-foreground">
                                    <User className="size-5" aria-hidden="true" />
                                </AvatarFallback>
                            </Avatar>
                            <div>
                                <DialogTitle className="text-lg font-bold">
                                    Phân quyền: {user?.name}
                                </DialogTitle>
                                <DialogDescription>
                                    {user?.position} - {user?.department} | Mã NV:{' '}
                                    {user?.employee_code || user?.id}
                                </DialogDescription>
                            </div>
                        </div>
                        <Badge variant="outline" className="shrink-0 border-primary/40 text-primary">
                            {selectedRoleIds.size} vai trò
                        </Badge>
                    </div>
                </DialogHeader>

                <Tabs
                    value={String(tabIndex)}
                    onValueChange={(val) => setTabIndex(Number(val))}
                    className="flex min-h-0 flex-1 flex-col gap-0"
                >
                    <div className="border-b border-border px-6">
                        <TabsList variant="line" className="h-auto gap-4 p-0">
                            <TabsTrigger value="0" className="gap-2 px-1 py-2.5">
                                <ShieldCheck className="size-4" aria-hidden="true" />
                                <span>1. Vai trò (Roles)</span>
                            </TabsTrigger>
                            <TabsTrigger value="1" className="gap-2 px-1 py-2.5">
                                <KeyRound className="size-4" aria-hidden="true" />
                                <span>2. Tùy biến quyền riêng (Chức năng)</span>
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    <div className="min-h-[380px] flex-1 overflow-y-auto px-6 py-4">
                        {error && (
                            <Alert
                                variant="destructive"
                                className="mb-4 border-destructive/30 bg-danger-soft"
                            >
                                <AlertCircle className="size-4" />
                                <AlertDescription>{error}</AlertDescription>
                            </Alert>
                        )}

                        {loadingDetails ? (
                            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-muted-foreground">
                                <Loader2 className="size-6 animate-spin text-primary" />
                                <p className="text-sm">
                                    Đang tải cấu hình quyền của nhân viên...
                                </p>
                            </div>
                        ) : (
                            <>
                                {/* TAB 1: GÁN VAI TRÒ */}
                                <TabsContent value="0" className="mt-0">
                                    <p className="mb-4 text-sm text-muted-foreground">
                                        Chọn một hoặc nhiều vai trò cho nhân viên này. Quyền hạn của
                                        các vai trò sẽ được tự động cộng dồn:
                                    </p>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        {rolesList.map((role) => {
                                            const isChecked = selectedRoleIds.has(role.id);
                                            return (
                                                <label
                                                    key={role.id}
                                                    htmlFor={`user-role-${role.id}`}
                                                    className={
                                                        isChecked
                                                            ? 'flex cursor-pointer items-start gap-3 rounded-xl border-2 border-primary bg-accent/60 p-3 transition-colors'
                                                            : 'flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:bg-muted/50'
                                                    }
                                                >
                                                    <Checkbox
                                                        id={`user-role-${role.id}`}
                                                        checked={isChecked}
                                                        onCheckedChange={() =>
                                                            handleToggleRole(role.id)
                                                        }
                                                        className="mt-0.5"
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-semibold text-foreground">
                                                            {role.name}
                                                        </p>
                                                        <p className="text-xs text-muted-foreground">
                                                            {role.description || role.code}
                                                        </p>
                                                        <div className="mt-1.5">
                                                            <Badge
                                                                variant="outline"
                                                                className="text-[11px]"
                                                            >
                                                                {role.permissions?.length || 0} quyền
                                                            </Badge>
                                                        </div>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </TabsContent>

                                {/* TAB 2: TÙY BIẾN QUYỀN RIÊNG */}
                                <TabsContent value="1" className="mt-0">
                                    <Alert className="mb-4 border-info/30 bg-info-soft text-foreground">
                                        <Info className="size-4 text-info" />
                                        <AlertDescription className="text-[13px] text-foreground">
                                            <span>
                                                <strong>Tùy biến quyền cá nhân:</strong> Cho phép{' '}
                                                <strong>Cấp thêm (+)</strong> quyền ngoài vai trò
                                                mặc định hoặc <strong>Tước bỏ (-)</strong> quyền của
                                                nhân sự này.
                                            </span>
                                        </AlertDescription>
                                    </Alert>

                                    <div className="max-h-[420px] overflow-auto rounded-lg border border-border">
                                        <Table>
                                            <TableHeader className="sticky top-0 z-10 bg-muted">
                                                <TableRow className="hover:bg-transparent">
                                                    <TableHead className="font-bold text-foreground">
                                                        Chức năng / Quyền hạn
                                                    </TableHead>
                                                    <TableHead className="font-bold text-foreground">
                                                        Quyền theo Vai trò
                                                    </TableHead>
                                                    <TableHead className="w-[290px] font-bold text-foreground">
                                                        Tùy biến riêng cho nhân sự này
                                                    </TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {permissionsAll.map((perm) => {
                                                    const hasFromRole = inheritedPermissionCodes.has(
                                                        perm.code
                                                    );
                                                    const customVal = customPermissionsMap.get(
                                                        perm.id
                                                    );

                                                    let currentState = 'inherit';
                                                    if (customVal === true) currentState = 'grant';
                                                    else if (customVal === false)
                                                        currentState = 'deny';

                                                    return (
                                                        <TableRow key={perm.id}>
                                                            <TableCell className="whitespace-normal">
                                                                <p className="text-[13px] font-medium text-foreground">
                                                                    {perm.name}
                                                                </p>
                                                                <p className="font-mono text-[11px] text-muted-foreground">
                                                                    {perm.code}
                                                                </p>
                                                            </TableCell>
                                                            <TableCell>
                                                                {hasFromRole ? (
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="border-success/40 bg-success-soft text-[11px] text-success"
                                                                    >
                                                                        Được cấp từ vai trò
                                                                    </Badge>
                                                                ) : (
                                                                    <span className="text-xs text-muted-foreground">
                                                                        Không có
                                                                    </span>
                                                                )}
                                                            </TableCell>
                                                            <TableCell>
                                                                <RadioGroup
                                                                    value={currentState}
                                                                    onValueChange={(val) =>
                                                                        handleSetCustomPermissionState(
                                                                            perm.id,
                                                                            val
                                                                        )
                                                                    }
                                                                    className="flex flex-wrap items-center gap-3"
                                                                >
                                                                    <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                                                                        <RadioGroupItem value="inherit" />
                                                                        <span>Mặc định</span>
                                                                    </label>
                                                                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-success">
                                                                        <RadioGroupItem
                                                                            value="grant"
                                                                            className="border-success text-success [&_svg]:fill-success"
                                                                        />
                                                                        <span>+ Cấp thêm</span>
                                                                    </label>
                                                                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-destructive">
                                                                        <RadioGroupItem
                                                                            value="deny"
                                                                            className="border-destructive text-destructive [&_svg]:fill-destructive"
                                                                        />
                                                                        <span>- Tước bỏ</span>
                                                                    </label>
                                                                </RadioGroup>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </TabsContent>
                            </>
                        )}
                    </div>
                </Tabs>

                <DialogFooter className="border-t border-border bg-muted/30 px-6 py-4">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
                        Hủy bỏ
                    </Button>
                    <Button
                        type="button"
                        onClick={handleSave}
                        disabled={saving || loadingDetails}
                    >
                        {saving ? 'Đang lưu...' : 'Lưu phân quyền'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export default UserPermissionModal;
