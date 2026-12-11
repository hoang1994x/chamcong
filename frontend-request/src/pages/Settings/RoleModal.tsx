import { useState, useEffect } from 'react';
import { AlertCircle, Shield } from 'lucide-react';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';

const MODULE_LABELS: Record<string, string> = {
    REQUEST: 'Quản lý Đề xuất & Phê duyệt',
    REPORT: 'Báo cáo & Thống kê',
    USER: 'Quản lý Nhân sự',
    DEPARTMENT: 'Cơ cấu Phòng ban',
    REQUEST_TYPE: 'Cấu hình Loại đề xuất & Schema',
    RBAC: 'Phân quyền Hệ thống',
    FILE: 'Quản lý Tệp tin',
    SYNC: 'Đồng bộ HRM',
};

interface RoleModalProps {
    open: boolean;
    onClose: () => void;
    role?: any;
    permissionsGrouped?: Record<string, any[]>;
    onSave: (payload: any) => Promise<void> | void;
}

function RoleModal({ open, onClose, role, permissionsGrouped = {}, onSave }: RoleModalProps) {
    const isEdit = Boolean(role && role.id);
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [description, setDescription] = useState('');
    const [selectedPermIds, setSelectedPermIds] = useState<Set<any>>(new Set());
    const [expandedModules, setExpandedModules] = useState<string[]>([]);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (role) {
            setName(role.name || '');
            setCode(role.code || '');
            setDescription(role.description || '');
            const permIds = new Set(
                Array.isArray(role.permissions) ? role.permissions.map((p: any) => p.id) : []
            );
            setSelectedPermIds(permIds);
        } else {
            setName('');
            setCode('');
            setDescription('');
            setSelectedPermIds(new Set());
        }
        setError('');
    }, [role, open]);

    useEffect(() => {
        if (open) {
            setExpandedModules(Object.keys(permissionsGrouped));
        }
    }, [open, permissionsGrouped]);

    const handleTogglePerm = (permId: any) => {
        const next = new Set(selectedPermIds);
        if (next.has(permId)) {
            next.delete(permId);
        } else {
            next.add(permId);
        }
        setSelectedPermIds(next);
    };

    const handleToggleModule = (_moduleKey: string, modulePerms: any[]) => {
        const next = new Set(selectedPermIds);
        const allSelected = modulePerms.every((p) => next.has(p.id));

        if (allSelected) {
            modulePerms.forEach((p) => next.delete(p.id));
        } else {
            modulePerms.forEach((p) => next.add(p.id));
        }
        setSelectedPermIds(next);
    };

    const handleSave = async () => {
        if (!name.trim()) {
            setError('Vui lòng nhập tên vai trò');
            return;
        }
        if (!isEdit && !code.trim()) {
            setError('Vui lòng nhập mã vai trò');
            return;
        }

        try {
            setSaving(true);
            setError('');
            await onSave({
                id: role?.id,
                name: name.trim(),
                code: code.trim().toUpperCase(),
                description: description.trim(),
                permissionIds: Array.from(selectedPermIds),
            });
            onClose();
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || 'Lỗi lưu vai trò');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
                <DialogHeader className="border-b border-border px-6 pt-5 pb-3 pr-12">
                    <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                        <Shield className="size-5 text-primary" aria-hidden="true" />
                        <span>
                            {isEdit ? `Chỉnh sửa Vai trò: ${role?.name}` : 'Thêm mới Vai trò Hệ thống'}
                        </span>
                    </DialogTitle>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto px-6 py-4">
                    {error && (
                        <Alert
                            variant="destructive"
                            className="mb-4 border-destructive/30 bg-danger-soft"
                        >
                            <AlertCircle className="size-4" />
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="role-code">Mã vai trò (Role Code)</Label>
                            <Input
                                id="role-code"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                disabled={isEdit && role?.is_system}
                            />
                            <p className="text-xs text-muted-foreground">
                                {isEdit && role?.is_system
                                    ? 'Vai trò hệ thống không được đổi mã'
                                    : 'Ví dụ: SPECIALIST_FINANCE'}
                            </p>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="role-name">Tên hiển thị vai trò</Label>
                            <Input
                                id="role-name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Ví dụ: Chuyên viên Tài chính"
                            />
                        </div>

                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="role-description">Mô tả chức năng vai trò</Label>
                            <Textarea
                                id="role-description"
                                rows={2}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Mô tả phạm vi quyền hạn và trách nhiệm..."
                            />
                        </div>
                    </div>

                    <div className="mb-2 flex items-center justify-between gap-2">
                        <h4 className="text-base font-bold text-foreground">
                            Danh sách quyền được gán ({selectedPermIds.size} quyền được chọn)
                        </h4>
                        <Badge variant="outline" className="border-primary/40 text-primary">
                            {selectedPermIds.size} quyền
                        </Badge>
                    </div>
                    <Separator className="mb-4" />

                    <Accordion
                        type="multiple"
                        value={expandedModules}
                        onValueChange={setExpandedModules}
                        className="space-y-3"
                    >
                        {Object.entries(permissionsGrouped).map(([moduleKey, perms]: [string, any]) => {
                            const moduleCount = perms.filter((p: any) =>
                                selectedPermIds.has(p.id)
                            ).length;
                            const allSelected = perms.length > 0 && moduleCount === perms.length;

                            return (
                                <AccordionItem
                                    key={moduleKey}
                                    value={moduleKey}
                                    className="overflow-hidden rounded-lg border border-border bg-card last:border-b"
                                >
                                    <div className="flex items-center justify-between gap-2 px-4">
                                        <AccordionTrigger className="py-3 text-sm font-semibold hover:no-underline">
                                            <span>{MODULE_LABELS[moduleKey] || moduleKey}</span>
                                        </AccordionTrigger>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <Badge
                                                variant="outline"
                                                className={
                                                    moduleCount > 0
                                                        ? 'border-success/40 bg-success-soft text-success'
                                                        : 'text-muted-foreground'
                                                }
                                            >
                                                {moduleCount}/{perms.length}
                                            </Badge>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="xs"
                                                className="text-xs text-primary hover:text-primary"
                                                onClick={() => handleToggleModule(moduleKey, perms)}
                                            >
                                                {allSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                                            </Button>
                                        </div>
                                    </div>
                                    <AccordionContent className="px-4 pt-1 pb-3">
                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                            {perms.map((perm: any) => (
                                                <label
                                                    key={perm.id}
                                                    htmlFor={`role-perm-${perm.id}`}
                                                    className="flex cursor-pointer items-start gap-2.5 rounded-md p-1.5 hover:bg-muted/60"
                                                >
                                                    <Checkbox
                                                        id={`role-perm-${perm.id}`}
                                                        checked={selectedPermIds.has(perm.id)}
                                                        onCheckedChange={() =>
                                                            handleTogglePerm(perm.id)
                                                        }
                                                        className="mt-0.5"
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="text-[13px] leading-snug font-medium text-foreground">
                                                            {perm.name}
                                                        </p>
                                                        <p className="text-[11px] leading-snug text-muted-foreground">
                                                            {perm.code} - {perm.description}
                                                        </p>
                                                    </div>
                                                </label>
                                            ))}
                                        </div>
                                    </AccordionContent>
                                </AccordionItem>
                            );
                        })}
                    </Accordion>
                </div>

                <DialogFooter className="border-t border-border bg-muted/30 px-6 py-4">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
                        Hủy bỏ
                    </Button>
                    <Button type="button" onClick={handleSave} disabled={saving}>
                        {saving ? 'Đang lưu...' : 'Lưu vai trò'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export default RoleModal;
