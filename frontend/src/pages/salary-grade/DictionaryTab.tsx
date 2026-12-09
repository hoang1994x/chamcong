import { Edit2, Info, Search, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DICT_GROUP_FILTERS, type Competency, type CompetencyGroupCode } from './types';

interface Props {
  dictGroupFilter: 'ALL' | CompetencyGroupCode;
  onGroupFilterChange: (group: 'ALL' | CompetencyGroupCode) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  filteredDictionary: Competency[];
  onViewDetail: (competency: Competency) => void;
  onEditCompetency: (competency: Competency) => void;
  onDeleteCompetency: (code: string) => void;
}

function getGroupBadgeMeta(groupCode: string): { label: string; className: string } {
  if (groupCode === 'KT') {
    return { label: 'Kiến thức', className: 'border-blue-200 bg-blue-50 text-blue-700' };
  }
  if (groupCode === 'KN') {
    return { label: 'Kỹ năng', className: 'border-emerald-200 bg-success-soft text-emerald-700' };
  }
  if (groupCode === 'QL') {
    return { label: 'Quản lý', className: 'border-violet-200 bg-violet-50 text-violet-700' };
  }
  return { label: 'Thái độ', className: 'border-amber-200 bg-warning-soft text-amber-700' };
}

export function DictionaryTab({
  dictGroupFilter,
  onGroupFilterChange,
  searchQuery,
  onSearchChange,
  filteredDictionary,
  onViewDetail,
  onEditCompetency,
  onDeleteCompetency,
}: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {DICT_GROUP_FILTERS.map((g) => (
            <Button
              key={g.key}
              type="button"
              size="sm"
              variant={dictGroupFilter === g.key ? 'default' : 'outline'}
              onClick={() => onGroupFilterChange(g.key)}
              className="text-xs"
            >
              {g.label}
            </Button>
          ))}
        </div>

        <div className="relative w-full sm:w-[240px]">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            aria-label="Tìm năng lực theo mã hoặc tên"
            placeholder="Tìm theo mã hoặc tên..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="bg-card pl-8"
          />
        </div>
      </div>

      <Card className="gap-0 overflow-hidden border-border py-0 shadow-none">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-800 hover:bg-slate-800">
              <TableHead className="w-[90px] px-3.5 py-2.5 text-xs font-semibold text-white">
                Mã
              </TableHead>
              <TableHead className="w-[120px] px-3.5 py-2.5 text-xs font-semibold text-white">
                Nhóm ASK
              </TableHead>
              <TableHead className="px-3.5 py-2.5 text-xs font-semibold text-white">
                Tên năng lực
              </TableHead>
              <TableHead className="px-3.5 py-2.5 text-xs font-semibold text-white">
                Khái niệm &amp; Phạm vi năng lực
              </TableHead>
              <TableHead className="w-[160px] px-3.5 py-2.5 text-center text-xs font-semibold text-white">
                Tiêu chuẩn 5 cấp độ
              </TableHead>
              <TableHead className="w-[90px] px-3.5 py-2.5 text-center text-xs font-semibold text-white">
                Thao tác
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredDictionary.map((c) => {
              const badgeMeta = getGroupBadgeMeta(c.groupCode);
              return (
                <TableRow key={c.code} className="border-b border-border/60">
                  <TableCell className="px-3.5 py-2.5 font-mono font-bold text-primary">
                    {c.code}
                  </TableCell>
                  <TableCell className="px-3.5 py-2.5">
                    <Badge
                      variant="outline"
                      className={cn('rounded px-2 py-0.5 text-xs font-bold', badgeMeta.className)}
                    >
                      {badgeMeta.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-3.5 py-2.5 font-semibold whitespace-normal text-foreground">
                    {c.name}
                  </TableCell>
                  <TableCell className="max-w-[350px] px-3.5 py-2.5 text-xs whitespace-normal text-muted-foreground">
                    {c.definition || '-'}
                  </TableCell>
                  <TableCell className="px-3.5 py-2.5 text-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => onViewDetail(c)}
                      className="text-xs font-semibold text-primary hover:bg-accent hover:text-primary"
                    >
                      <Info className="size-3.5" aria-hidden="true" />
                      Xem hành vi 1.1 - 5.5
                    </Button>
                  </TableCell>
                  <TableCell className="px-3.5 py-2.5 text-center">
                    <div className="flex justify-center gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon-xs"
                        onClick={() => onEditCompetency(c)}
                        title="Chỉnh sửa năng lực và chi tiết hành vi 1.1 - 5.5"
                        aria-label={`Chỉnh sửa năng lực ${c.code}`}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Edit2 className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => onDeleteCompetency(c.code)}
                        aria-label={`Xóa năng lực ${c.code}`}
                        className="bg-danger-soft text-destructive hover:bg-red-100 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
