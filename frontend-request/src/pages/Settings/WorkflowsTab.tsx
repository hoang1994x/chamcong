import React, { useState, useMemo, useDeferredValue } from 'react';
import { Pencil, Search, RotateCcw } from 'lucide-react';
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

interface WorkflowsTabProps {
    workflows: any[];
    departmentsList: string[];
    onConfigureWorkflow: (wf: any) => void;
    onResetWorkflow: (requestTypeId: number) => void;
}

const WorkflowsTab: React.FC<WorkflowsTabProps> = ({
    workflows,
    departmentsList,
    onConfigureWorkflow,
    onResetWorkflow,
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDeptFilter, setSelectedDeptFilter] = useState('ALL');
    const deferredSearch = useDeferredValue(searchTerm);

    const filteredWorkflows = useMemo(() => {
        const term = deferredSearch.toLowerCase().trim();
        return workflows.filter((w) => {
            const matchesDept = selectedDeptFilter === 'ALL' || w.department_name === selectedDeptFilter;
            const matchesSearch =
                !term ||
                (w.request_type_name && w.request_type_name.toLowerCase().includes(term)) ||
                (w.request_type_code && w.request_type_code.toLowerCase().includes(term));
            return matchesDept && matchesSearch;
        });
    }, [workflows, deferredSearch, selectedDeptFilter]);

    return (
        <div className="p-3 sm:p-5 md:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-1 flex-wrap gap-3">
                    <div className="relative min-w-0 flex-[1_1_100%] sm:min-w-[260px] sm:flex-[0_1_auto] md:min-w-[300px]">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <Input
                            placeholder="Tìm loại đề nghị theo tên hoặc mã..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-card pl-9"
                        />
                    </div>

                    <div className="min-w-0 flex-[1_1_100%] sm:min-w-[180px] sm:flex-[0_1_auto]">
                        <Select value={selectedDeptFilter} onValueChange={setSelectedDeptFilter}>
                            <SelectTrigger className="w-full bg-card sm:w-[200px]" aria-label="Lọc theo bộ phận">
                                <SelectValue placeholder="Lọc theo bộ phận" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Tất cả bộ phận</SelectItem>
                                {departmentsList.filter(Boolean).map((dept) => (
                                    <SelectItem key={dept} value={dept}>
                                        {dept}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <p className="text-sm text-muted-foreground">
                    Tổng số <strong className="text-foreground">{filteredWorkflows.length}</strong> luồng đề nghị
                </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                <Table>
                    <TableHeader className="bg-muted">
                        <TableRow className="hover:bg-muted">
                            <TableHead className="w-[80px] font-bold">Mã</TableHead>
                            <TableHead className="w-[220px] font-bold">Loại Đề Nghị</TableHead>
                            <TableHead className="w-[130px] font-bold">Bộ phận</TableHead>
                            <TableHead className="font-bold">Quy Trình &amp; Các Cấp Phê Duyệt</TableHead>
                            <TableHead className="w-[140px] font-bold">Thời Hạn</TableHead>
                            <TableHead className="w-[170px] text-center font-bold">Thao Tác</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredWorkflows.map((wf) => {
                            const stepsList = Array.isArray(wf.steps) ? wf.steps : [];
                            return (
                                <TableRow key={wf.request_type_id}>
                                    <TableCell className="font-semibold text-muted-foreground">
                                        #{wf.request_type_id}
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        <p className="text-sm font-semibold text-foreground">{wf.request_type_name}</p>
                                        <span className="font-mono text-xs text-muted-foreground">
                                            {wf.request_type_code || `TYPE_${wf.request_type_id}`}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline" className="text-xs font-semibold">
                                            {wf.department_name || 'Chung'}
                                        </Badge>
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
                                            {wf.deadline_hours || 24}h
                                        </p>
                                        <span className="text-xs text-muted-foreground">
                                            {wf.approval_type === 'parallel' ? 'Đồng thời' : 'Tuần tự'}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <div className="flex items-center justify-center gap-1">
                                            <Button
                                                size="sm"
                                                onClick={() => onConfigureWorkflow(wf)}
                                                className="bg-sky-600 text-xs font-semibold text-white hover:bg-sky-700"
                                            >
                                                <Pencil className="size-3.5" aria-hidden="true" />
                                                Cài đặt
                                            </Button>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        className="text-amber-600 hover:bg-warning-soft hover:text-amber-700"
                                                        aria-label={`Khôi phục luồng duyệt mặc định cho ${wf.request_type_name}`}
                                                        onClick={() => onResetWorkflow(wf.request_type_id)}
                                                    >
                                                        <RotateCcw className="size-4" aria-hidden="true" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>Khôi phục về quy trình mặc định chuẩn</TooltipContent>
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

export default WorkflowsTab;
