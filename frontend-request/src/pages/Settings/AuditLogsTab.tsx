import React, { useState, useEffect, useCallback } from 'react';
import {
    Search,
    RefreshCw,
    Eye,
    History,
    Loader2,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';

import { getAuditLogs, AuditLogItem } from '../../services/auditService';

const ENTITY_TYPES = [
    { value: 'ALL', label: 'Tất cả phân hệ' },
    { value: 'REQUEST', label: 'Đề xuất (REQUEST)' },
    { value: 'WORKFLOW', label: 'Luồng duyệt (WORKFLOW)' },
    { value: 'RBAC', label: 'Phân quyền (RBAC)' },
    { value: 'AUTH', label: 'Xác thực (AUTH)' },
    { value: 'USER', label: 'Nhân sự (USER)' },
];

const getActionBadgeClass = (action: string): string => {
    const upper = (action || '').toUpperCase();
    if (upper.includes('CREATE') || upper.includes('LOGIN')) {
        return 'bg-green-100 text-green-700';
    }
    if (upper.includes('DELETE') || upper.includes('REJECT') || upper.includes('CANCEL') || upper.includes('BLOCK')) {
        return 'bg-red-100 text-red-700';
    }
    if (upper.includes('APPROVE') || upper.includes('COMPLETE')) {
        return 'bg-blue-100 text-blue-700';
    }
    if (upper.includes('UPDATE') || upper.includes('ASSIGN') || upper.includes('FORWARD')) {
        return 'bg-amber-100 text-amber-700';
    }
    return 'bg-slate-100 text-slate-700';
};

const formatDateTime = (isoStr?: string) => {
    if (!isoStr) return '-';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
};

const AuditLogsTab: React.FC = () => {
    const [logs, setLogs] = useState<AuditLogItem[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [page, setPage] = useState<number>(0);
    const [rowsPerPage, setRowsPerPage] = useState<number>(20);
    const [total, setTotal] = useState<number>(0);

    const [entityTypeFilter, setEntityTypeFilter] = useState<string>('ALL');
    const [actionSearch, setActionSearch] = useState<string>('');
    const [entityIdSearch, setEntityIdSearch] = useState<string>('');

    const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

    const fetchLogs = useCallback(async () => {
        setLoading(true);
        try {
            const params: Record<string, any> = {
                page: page + 1,
                limit: rowsPerPage,
            };
            if (entityTypeFilter !== 'ALL') {
                params.entity_type = entityTypeFilter;
            }
            if (actionSearch.trim()) {
                params.action = actionSearch.trim();
            }
            if (entityIdSearch.trim()) {
                params.entity_id = entityIdSearch.trim();
            }

            const res: any = await getAuditLogs(params);
            const list = res?.result || res?.data || [];
            const pagination = res?.pagination || {};
            setLogs(Array.isArray(list) ? list : []);
            setTotal(Number(pagination.total) || (Array.isArray(list) ? list.length : 0));
        } catch (error) {
            console.error('Failed to load audit logs:', error);
        } finally {
            setLoading(false);
        }
    }, [page, rowsPerPage, entityTypeFilter, actionSearch, entityIdSearch]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    const fromCount = total === 0 ? 0 : page * rowsPerPage + 1;
    const toCount = Math.min((page + 1) * rowsPerPage, total);

    return (
        <div className="p-3 sm:p-5 md:p-6">
            {/* Thanh công cụ lọc */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                    <div className="w-full sm:w-[190px]">
                        <Select
                            value={entityTypeFilter}
                            onValueChange={(val) => {
                                setEntityTypeFilter(val);
                                setPage(0);
                            }}
                        >
                            <SelectTrigger className="w-full bg-white" aria-label="Phân hệ (Entity)">
                                <SelectValue placeholder="Phân hệ (Entity)" />
                            </SelectTrigger>
                            <SelectContent>
                                {ENTITY_TYPES.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="relative w-full sm:w-auto sm:min-w-[240px] md:min-w-[280px]">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <Input
                            placeholder="Lọc mã hành động (VD: CREATE, APPROVE...)"
                            value={actionSearch}
                            onChange={(e) => {
                                setActionSearch(e.target.value);
                                setPage(0);
                            }}
                            className="bg-white pl-9"
                        />
                    </div>

                    <Input
                        placeholder="ID đối tượng (VD: 15)"
                        value={entityIdSearch}
                        onChange={(e) => {
                            setEntityIdSearch(e.target.value);
                            setPage(0);
                        }}
                        className="w-full bg-white sm:w-[160px]"
                    />
                </div>

                <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">
                        Tổng số <strong>{total}</strong> bản ghi
                    </span>
                    <Button variant="outline" size="sm" onClick={fetchLogs} disabled={loading}>
                        {loading ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <RefreshCw className="size-4" aria-hidden="true" />
                        )}
                        Làm mới
                    </Button>
                </div>
            </div>

            {/* Bảng dữ liệu Audit Logs */}
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-card">
                <Table>
                    <TableHeader className="bg-slate-50">
                        <TableRow className="hover:bg-slate-50">
                            <TableHead className="w-[70px] px-3 py-2.5 font-bold">ID</TableHead>
                            <TableHead className="w-[165px] px-3 py-2.5 font-bold">Thời gian</TableHead>
                            <TableHead className="w-[200px] px-3 py-2.5 font-bold">Người thực hiện</TableHead>
                            <TableHead className="w-[180px] px-3 py-2.5 font-bold">Hành động</TableHead>
                            <TableHead className="w-[140px] px-3 py-2.5 font-bold">Đối tượng</TableHead>
                            <TableHead className="px-3 py-2.5 font-bold">Mô tả chi tiết</TableHead>
                            <TableHead className="w-[90px] px-3 py-2.5 text-center font-bold">Chi tiết</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {logs.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} className="py-12 text-center">
                                    <History className="mx-auto mb-2 size-10 text-slate-400" aria-hidden="true" />
                                    <p className="text-sm text-muted-foreground">
                                        {loading
                                            ? 'Đang tải nhật ký kiểm toán...'
                                            : 'Chưa có bản ghi nhật ký kiểm toán nào khớp với bộ lọc.'}
                                    </p>
                                </TableCell>
                            </TableRow>
                        ) : (
                            logs.map((log) => (
                                <TableRow key={log.id}>
                                    <TableCell className="px-3 py-2 font-semibold text-slate-500">#{log.id}</TableCell>
                                    <TableCell className="px-3 py-2 text-xs text-slate-700">
                                        {formatDateTime(log.created_at)}
                                    </TableCell>
                                    <TableCell className="px-3 py-2">
                                        <div className="text-sm font-semibold text-slate-900">
                                            {log.user_name || (log.user_id ? `User #${log.user_id}` : 'Hệ thống')}
                                        </div>
                                        {log.user_email && (
                                            <div className="text-xs text-muted-foreground">{log.user_email}</div>
                                        )}
                                    </TableCell>
                                    <TableCell className="px-3 py-2">
                                        <Badge
                                            variant="secondary"
                                            className={cn(
                                                'font-mono text-[11px] font-bold',
                                                getActionBadgeClass(log.action),
                                            )}
                                        >
                                            {log.action}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="px-3 py-2">
                                        <Badge variant="outline" className="text-xs font-semibold">
                                            {log.entity_id ? `${log.entity_type} #${log.entity_id}` : log.entity_type}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="max-w-[380px] px-3 py-2 text-slate-700">
                                        <div className="truncate text-sm" title={log.description || ''}>
                                            {log.description || '-'}
                                        </div>
                                    </TableCell>
                                    <TableCell className="px-3 py-2 text-center">
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    aria-label="Xem dữ liệu kiểm toán chi tiết (JSON)"
                                                    onClick={() => setSelectedLog(log)}
                                                    className="text-primary hover:bg-primary/10 hover:text-primary"
                                                >
                                                    <Eye className="size-4" aria-hidden="true" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>Xem dữ liệu kiểm toán chi tiết (JSON)</TooltipContent>
                                        </Tooltip>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>

                {/* Phân trang */}
                <div className="flex flex-wrap items-center justify-end gap-4 border-t border-slate-200 px-4 py-2.5 text-sm text-slate-600">
                    <div className="flex items-center gap-2">
                        <span>Số dòng mỗi trang:</span>
                        <Select
                            value={String(rowsPerPage)}
                            onValueChange={(val) => {
                                setRowsPerPage(parseInt(val, 10));
                                setPage(0);
                            }}
                        >
                            <SelectTrigger size="sm" className="w-[74px] bg-white">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {[10, 20, 50, 100].map((opt) => (
                                    <SelectItem key={opt} value={String(opt)}>
                                        {opt}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <span className="tabular-nums">
                        {fromCount}-{toCount} trên {total}
                    </span>

                    <div className="flex items-center gap-1">
                        <Button
                            variant="outline"
                            size="icon-sm"
                            aria-label="Trang trước"
                            disabled={page <= 0}
                            onClick={() => setPage((p) => Math.max(0, p - 1))}
                        >
                            <ChevronLeft className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            aria-label="Trang sau"
                            disabled={(page + 1) * rowsPerPage >= total}
                            onClick={() => setPage((p) => p + 1)}
                        >
                            <ChevronRight className="size-4" aria-hidden="true" />
                        </Button>
                    </div>
                </div>
            </div>

            {/* Modal xem chi tiết JSON Old/New Values */}
            <Dialog
                open={Boolean(selectedLog)}
                onOpenChange={(open) => {
                    if (!open) setSelectedLog(null);
                }}
            >
                <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[860px]">
                    <DialogHeader className="border-b border-border px-6 py-4">
                        <DialogTitle className="flex items-center gap-2 font-bold">
                            <History className="size-5 text-primary" aria-hidden="true" />
                            Chi tiết Nhật ký Kiểm toán #{selectedLog?.id}
                        </DialogTitle>
                    </DialogHeader>

                    {selectedLog && (
                        <div className="flex-1 overflow-y-auto px-6 py-5">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <div className="text-xs text-muted-foreground">Thời gian ghi nhận</div>
                                    <div className="mt-0.5 text-sm font-semibold">
                                        {formatDateTime(selectedLog.created_at)}
                                    </div>
                                </div>

                                <div>
                                    <div className="text-xs text-muted-foreground">Người thực hiện</div>
                                    <div className="mt-0.5 text-sm font-semibold">
                                        {selectedLog.user_name || 'Hệ thống'}{' '}
                                        {selectedLog.user_email ? `(${selectedLog.user_email})` : ''}
                                    </div>
                                </div>

                                <div>
                                    <div className="text-xs text-muted-foreground">Hành động &amp; Phân hệ</div>
                                    <div className="mt-1 flex flex-wrap gap-2">
                                        <Badge>{selectedLog.action}</Badge>
                                        <Badge variant="outline">
                                            {`${selectedLog.entity_type}${
                                                selectedLog.entity_id ? ` #${selectedLog.entity_id}` : ''
                                            }`}
                                        </Badge>
                                    </div>
                                </div>

                                <div>
                                    <div className="text-xs text-muted-foreground">Địa chỉ IP</div>
                                    <div className="mt-0.5 font-mono text-sm">
                                        {selectedLog.ip_address || 'N/A'}
                                    </div>
                                </div>

                                <div className="sm:col-span-2">
                                    <div className="text-xs text-muted-foreground">Mô tả</div>
                                    <div className="mt-0.5 text-sm font-medium">
                                        {selectedLog.description || '-'}
                                    </div>
                                </div>
                            </div>

                            <Separator className="my-5" />

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div>
                                    <div className="mb-2 text-sm font-bold text-red-600">
                                        Dữ liệu trước thay đổi (Old Values)
                                    </div>
                                    <pre className="max-h-[300px] overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs whitespace-pre-wrap">
                                        {selectedLog.old_values
                                            ? JSON.stringify(selectedLog.old_values, null, 2)
                                            : 'Không có dữ liệu (Null)'}
                                    </pre>
                                </div>

                                <div>
                                    <div className="mb-2 text-sm font-bold text-green-600">
                                        Dữ liệu sau thay đổi (New Values)
                                    </div>
                                    <pre className="max-h-[300px] overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs whitespace-pre-wrap">
                                        {selectedLog.new_values
                                            ? JSON.stringify(selectedLog.new_values, null, 2)
                                            : 'Không có dữ liệu (Null)'}
                                    </pre>
                                </div>
                            </div>
                        </div>
                    )}

                    <DialogFooter className="border-t border-border px-6 py-3">
                        <Button onClick={() => setSelectedLog(null)}>Đóng</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default AuditLogsTab;
