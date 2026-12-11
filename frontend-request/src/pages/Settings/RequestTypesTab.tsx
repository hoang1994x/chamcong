import React, { useState, useMemo, useDeferredValue } from 'react';
import { Plus, Pencil, Trash2, Search, GitBranch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getApproverTypeShortLabel } from '../../constants/workflow.constants';
import { getEffectiveFormFields, getCustomExtraFields } from '../../constants/defaultFormSchemas.constants';

interface RequestTypesTabProps {
    requestTypes: any[];
    workflows: any[];
    departmentsList: string[];
    onCreateRequestType: () => void;
    onEditRequestType: (rt: any) => void;
    onConfigureWorkflow: (wf: any) => void;
    onDeleteRequestType: (rt: any) => void;
    onQuickChangeDepartment?: (requestTypeId: number, targetDepartment: string) => Promise<void>;
}

const RequestTypesTab: React.FC<RequestTypesTabProps> = ({
    requestTypes,
    workflows,
    departmentsList,
    onCreateRequestType,
    onEditRequestType,
    onConfigureWorkflow,
    onDeleteRequestType,
    onQuickChangeDepartment,
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDeptFilter, setSelectedDeptFilter] = useState('ALL');
    const deferredSearch = useDeferredValue(searchTerm);

    const filteredRequestTypes = useMemo(() => {
        const term = deferredSearch.toLowerCase().trim();
        return requestTypes.filter((rt) => {
            const dept = rt.despartmentName || rt.departmentName || '';
            const matchesDept = selectedDeptFilter === 'ALL' || dept === selectedDeptFilter;
            const matchesSearch =
                !term ||
                (rt.name && rt.name.toLowerCase().includes(term)) ||
                (rt.path && rt.path.toLowerCase().includes(term)) ||
                (dept && dept.toLowerCase().includes(term));
            return matchesDept && matchesSearch;
        });
    }, [requestTypes, deferredSearch, selectedDeptFilter]);

    return (
        <div className="p-3 sm:p-5 md:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-1 flex-wrap gap-3">
                    <div className="relative min-w-0 flex-[1_1_100%] sm:min-w-[280px] sm:flex-[0_1_auto] md:min-w-[320px]">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <Input
                            placeholder="Tìm loại đề nghị theo tên hoặc đường dẫn..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-card pl-9"
                        />
                    </div>

                    <div className="min-w-0 flex-[1_1_100%] sm:min-w-[190px] sm:flex-[0_1_auto]">
                        <Select value={selectedDeptFilter} onValueChange={setSelectedDeptFilter}>
                            <SelectTrigger className="w-full bg-card sm:w-[210px]" aria-label="Lọc theo phòng ban">
                                <SelectValue placeholder="Lọc theo phòng ban" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Tất cả phòng ban</SelectItem>
                                {departmentsList.filter(Boolean).map((dept) => (
                                    <SelectItem key={dept} value={dept}>
                                        {dept}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <Button onClick={onCreateRequestType} className="font-semibold">
                    <Plus className="size-4" aria-hidden="true" />
                    Thêm Loại Đề Nghị
                </Button>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                <Table>
                    <TableHeader className="bg-muted">
                        <TableRow className="hover:bg-muted">
                            <TableHead className="w-[70px] font-bold">ID</TableHead>
                            <TableHead className="w-[240px] font-bold">Loại Đề Nghị</TableHead>
                            <TableHead className="w-[150px] font-bold">Phòng Ban Tiếp Nhận</TableHead>
                            <TableHead className="w-[140px] font-bold">Biểu Mẫu Form</TableHead>
                            <TableHead className="font-bold">Quy Trình &amp; Các Cấp Duyệt</TableHead>
                            <TableHead className="w-[130px] font-bold">Thời Hạn</TableHead>
                            <TableHead className="w-[180px] text-center font-bold">Thao Tác</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredRequestTypes.map((rt) => {
                            const wf = workflows.find((w) => w.request_type_id === Number(rt.id));
                            const stepsList = wf && Array.isArray(wf.steps) ? wf.steps : [];
                            const effectiveFields = getEffectiveFormFields(rt);
                            const customExtraFields = getCustomExtraFields(rt);
                            const totalFieldsCount = effectiveFields.length;
                            const currentDept = rt.despartmentName || rt.departmentName || 'Chung';

                            return (
                                <TableRow key={rt.id}>
                                    <TableCell className="font-bold text-muted-foreground">#{rt.id}</TableCell>
                                    <TableCell className="whitespace-normal">
                                        <p className="text-sm font-semibold text-foreground">{rt.name}</p>
                                        <span className="font-mono text-xs text-blue-600">{rt.path || '-'}</span>
                                    </TableCell>
                                    <TableCell>
                                        {onQuickChangeDepartment ? (
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <div className="inline-block">
                                                        <Select
                                                            value={currentDept}
                                                            onValueChange={(newDept) => {
                                                                if (newDept && newDept !== currentDept) {
                                                                    onQuickChangeDepartment(Number(rt.id), newDept);
                                                                }
                                                            }}
                                                        >
                                                            <SelectTrigger
                                                                size="sm"
                                                                className="min-w-[135px] bg-muted text-xs font-bold"
                                                            >
                                                                <SelectValue />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {Array.from(
                                                                    new Set([...departmentsList.filter(Boolean), currentDept]),
                                                                ).map((deptName) => (
                                                                    <SelectItem
                                                                        key={deptName}
                                                                        value={deptName}
                                                                        className="text-xs font-semibold"
                                                                    >
                                                                        {deptName}
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    Bấm để chuyển nhanh đề nghị này sang phòng ban khác
                                                </TooltipContent>
                                            </Tooltip>
                                        ) : (
                                            <Badge variant="outline" className="text-xs font-semibold">
                                                {currentDept}
                                            </Badge>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        {totalFieldsCount > 0 ? (
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Badge
                                                        variant={rt.form_schema ? 'default' : 'outline'}
                                                        className={
                                                            rt.form_schema
                                                                ? 'text-xs font-semibold'
                                                                : 'border-primary/40 text-xs font-semibold text-primary'
                                                        }
                                                    >
                                                        {customExtraFields.length > 0 &&
                                                        customExtraFields.length < totalFieldsCount
                                                            ? `${totalFieldsCount} trường (+${customExtraFields.length} mới)`
                                                            : `${totalFieldsCount} trường dữ liệu`}
                                                    </Badge>
                                                </TooltipTrigger>
                                                <TooltipContent className="max-w-xs whitespace-pre-line">
                                                    {effectiveFields
                                                        .map((f) => `• ${f.label} (${f.name})`)
                                                        .join('\n')}
                                                </TooltipContent>
                                            </Tooltip>
                                        ) : (
                                            <Badge variant="outline" className="text-xs text-muted-foreground">
                                                Biểu mẫu chuẩn
                                            </Badge>
                                        )}
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        {stepsList.length === 0 ? (
                                            <Badge variant="secondary">Chưa thiết lập cấp duyệt</Badge>
                                        ) : (
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {stepsList.map((step: any, sIdx: number) => (
                                                    <React.Fragment key={sIdx}>
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                sIdx === 0
                                                                    ? 'border-sky-200 bg-info-soft text-xs font-semibold text-sky-700'
                                                                    : sIdx === stepsList.length - 1
                                                                    ? 'border-amber-200 bg-warning-soft text-xs font-semibold text-amber-800'
                                                                    : 'border-border bg-secondary text-xs font-semibold text-slate-700'
                                                            }
                                                        >
                                                            {`Cấp ${step.step}: ${
                                                                step.title ||
                                                                getApproverTypeShortLabel(step.approver_type)
                                                            }`}
                                                        </Badge>
                                                        {sIdx < stepsList.length - 1 && (
                                                            <span
                                                                aria-hidden="true"
                                                                className="text-xs font-bold text-muted-foreground"
                                                            >
                                                                ➔
                                                            </span>
                                                        )}
                                                    </React.Fragment>
                                                ))}
                                            </div>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <p className="text-sm font-semibold text-foreground">
                                            {rt.approval_deadline_hours || 24}h
                                        </p>
                                        <span className="text-xs text-muted-foreground">
                                            {rt.approval_type === 'parallel' ? 'Đồng thời' : 'Tuần tự'}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <div className="flex items-center justify-center gap-1">
                                            <Button
                                                size="sm"
                                                onClick={() => onEditRequestType(rt)}
                                                className="bg-sky-600 text-xs font-semibold text-white hover:bg-sky-700"
                                            >
                                                <Pencil className="size-3.5" aria-hidden="true" />
                                                Sửa Form
                                            </Button>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        className="text-primary hover:text-primary"
                                                        aria-label={`Cấu hình luồng duyệt cho ${rt.name}`}
                                                        onClick={() =>
                                                            onConfigureWorkflow(
                                                                wf || {
                                                                    request_type_id: rt.id,
                                                                    request_type_name: rt.name,
                                                                    department_name:
                                                                        rt.despartmentName || rt.departmentName,
                                                                    steps: [],
                                                                },
                                                            )
                                                        }
                                                    >
                                                        <GitBranch className="size-4" aria-hidden="true" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>Cấu hình luồng duyệt chi tiết</TooltipContent>
                                            </Tooltip>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        className="text-destructive hover:bg-danger-soft hover:text-destructive"
                                                        aria-label={`Xóa loại đề nghị ${rt.name}`}
                                                        onClick={() => onDeleteRequestType(rt)}
                                                    >
                                                        <Trash2 className="size-4" aria-hidden="true" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>Xóa loại đề nghị</TooltipContent>
                                            </Tooltip>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
};

export default RequestTypesTab;
