import React, { useState, useMemo, useDeferredValue } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

interface UsersRbacTabProps {
    users: any[];
    departmentsList: string[];
    onAssignPermissions: (user: any) => void;
}

const UsersRbacTab: React.FC<UsersRbacTabProps> = ({
    users,
    departmentsList,
    onAssignPermissions,
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDeptFilter, setSelectedDeptFilter] = useState('ALL');
    const deferredSearch = useDeferredValue(searchTerm);

    const filteredUsers = useMemo(() => {
        const term = deferredSearch.toLowerCase().trim();
        return users.filter((u) => {
            const matchesDept = selectedDeptFilter === 'ALL' || u.department === selectedDeptFilter;
            const matchesSearch =
                !term ||
                (u.name && u.name.toLowerCase().includes(term)) ||
                (u.email && u.email.toLowerCase().includes(term)) ||
                (u.employee_code && u.employee_code.toLowerCase().includes(term));
            return matchesDept && matchesSearch;
        });
    }, [users, deferredSearch, selectedDeptFilter]);

    return (
        <div className="p-3 sm:p-5 md:p-6">
            <div className="mb-6 flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-72 md:w-80">
                    <Search
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                    />
                    <Input
                        placeholder="Tìm theo tên, email hoặc mã nhân viên..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="bg-card pl-9"
                    />
                </div>

                <Select value={selectedDeptFilter} onValueChange={setSelectedDeptFilter}>
                    <SelectTrigger
                        className="w-full bg-card sm:w-48"
                        aria-label="Lọc theo phòng ban"
                    >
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

                <p className="ml-auto text-sm text-muted-foreground">
                    Hiển thị <strong className="text-foreground">{filteredUsers.length}</strong> nhân sự
                </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-xs">
                <Table>
                    <TableHeader className="bg-muted">
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="font-bold text-foreground">Nhân sự</TableHead>
                            <TableHead className="font-bold text-foreground">Mã NV</TableHead>
                            <TableHead className="font-bold text-foreground">Phòng ban & Chức danh</TableHead>
                            <TableHead className="font-bold text-foreground">Vai trò đảm nhiệm</TableHead>
                            <TableHead className="font-bold text-foreground">Quyền bổ sung</TableHead>
                            <TableHead className="text-right font-bold text-foreground">Thao tác</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredUsers.map((u) => (
                            <TableRow key={u.id}>
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <Avatar className="size-9">
                                            <AvatarImage src={u.avatar} alt={u.name} />
                                            <AvatarFallback className="bg-slate-200 font-medium text-slate-700">
                                                {u.name?.charAt(0)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div>
                                            <p className="text-sm font-semibold text-foreground">
                                                {u.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {u.email}
                                            </p>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell className="font-mono">
                                    {u.employee_code || '-'}
                                </TableCell>
                                <TableCell>
                                    <p className="text-sm text-foreground">
                                        {u.department || 'Chưa gán'}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {u.position || 'Nhân viên'}
                                    </p>
                                </TableCell>
                                <TableCell className="whitespace-normal">
                                    <div className="flex flex-wrap gap-1">
                                        {u.roles?.length > 0 ? (
                                            u.roles.map((r: any) => (
                                                <Badge
                                                    key={r.id}
                                                    variant="outline"
                                                    className="border-primary/40 font-medium text-primary"
                                                >
                                                    {r.name}
                                                </Badge>
                                            ))
                                        ) : (
                                            <span className="text-xs text-muted-foreground">
                                                Mặc định (STAFF)
                                            </span>
                                        )}
                                    </div>
                                </TableCell>
                                <TableCell>
                                    {u.userPermissions?.length > 0 ? (
                                        <Badge className="border-transparent bg-accent font-medium text-accent-foreground">
                                            {u.userPermissions.length} quyền riêng
                                        </Badge>
                                    ) : (
                                        <span className="text-xs text-muted-foreground">
                                            Theo vai trò
                                        </span>
                                    )}
                                </TableCell>
                                <TableCell className="text-right">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="rounded-lg"
                                        onClick={() => onAssignPermissions(u)}
                                    >
                                        <ShieldCheck className="size-4" aria-hidden="true" />
                                        Phân quyền
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
};

export default UsersRbacTab;
