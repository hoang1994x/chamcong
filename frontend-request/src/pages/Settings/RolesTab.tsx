import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';

interface RolesTabProps {
    roles: any[];
    onEditRole: (role: any) => void;
    onDeleteRole: (role: any) => void;
}

const RolesTab: React.FC<RolesTabProps> = ({ roles, onEditRole, onDeleteRole }) => {
    return (
        <div className="p-6">
            <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-xs">
                <Table>
                    <TableHeader className="bg-muted">
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="font-bold text-foreground">Tên vai trò</TableHead>
                            <TableHead className="font-bold text-foreground">Mã vai trò</TableHead>
                            <TableHead className="font-bold text-foreground">Mô tả nhiệm vụ</TableHead>
                            <TableHead className="font-bold text-foreground">Loại vai trò</TableHead>
                            <TableHead className="font-bold text-foreground">Số quyền gán</TableHead>
                            <TableHead className="text-right font-bold text-foreground">Thao tác</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {roles.map((role) => (
                            <TableRow key={role.id}>
                                <TableCell className="font-semibold text-foreground">
                                    {role.name}
                                </TableCell>
                                <TableCell>
                                    <Badge
                                        variant="secondary"
                                        className="bg-slate-100 font-mono font-bold text-slate-800"
                                    >
                                        {role.code}
                                    </Badge>
                                </TableCell>
                                <TableCell className="whitespace-normal text-muted-foreground">
                                    {role.description || '-'}
                                </TableCell>
                                <TableCell>
                                    <Badge variant={role.is_system ? 'default' : 'outline'}>
                                        {role.is_system ? 'Mặc định hệ thống' : 'Tùy chỉnh'}
                                    </Badge>
                                </TableCell>
                                <TableCell>
                                    <Badge
                                        variant="secondary"
                                        className="bg-success-soft font-bold text-success"
                                    >
                                        {role.permissions?.length || 0} quyền
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                    <div className="inline-flex items-center justify-end gap-1">
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    className="text-primary hover:bg-primary/10 hover:text-primary"
                                                    aria-label={`Chỉnh sửa vai trò ${role.name}`}
                                                    onClick={() => onEditRole(role)}
                                                >
                                                    <Pencil className="size-4" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>Chỉnh sửa vai trò</TooltipContent>
                                        </Tooltip>
                                        {!role.is_system && (
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                        aria-label={`Xóa vai trò ${role.name}`}
                                                        onClick={() => onDeleteRole(role)}
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>Xóa vai trò</TooltipContent>
                                            </Tooltip>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
};

export default RolesTab;
