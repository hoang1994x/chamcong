import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { cn } from '@/lib/utils';
import type { ShiftAssignmentFormState, ShiftAssignmentItem, ShiftItem } from './types';

export interface AssignmentsTabProps {
  assignments: ShiftAssignmentItem[];
  departments: string[];
  shifts: ShiftItem[];
  newAssign: ShiftAssignmentFormState;
  setNewAssign: Dispatch<SetStateAction<ShiftAssignmentFormState>>;
  readOnly: boolean;
  onCreateAssign: (e: FormEvent<HTMLFormElement>) => void;
  onDeleteAssign: (id: number) => void;
}

export default function AssignmentsTab({
  assignments,
  departments,
  shifts,
  newAssign,
  setNewAssign,
  readOnly,
  onCreateAssign,
  onDeleteAssign,
}: AssignmentsTabProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-1 items-start gap-5',
        !readOnly && 'lg:grid-cols-[minmax(0,1fr)_340px]',
      )}
    >
      <Card className="gap-4">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Phân ca làm việc theo Phòng ban
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>Đối tượng</TableHead>
                <TableHead>Phòng ban</TableHead>
                <TableHead>Ca làm việc</TableHead>
                <TableHead>Hiệu lực từ</TableHead>
                {!readOnly && <TableHead>Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={readOnly ? 4 : 5}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Chưa gán ca riêng (mặc định áp dụng Ca hành chính cho tất cả)
                  </TableCell>
                </TableRow>
              ) : (
                assignments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="border-info/30 bg-info-soft font-semibold text-info"
                      >
                        {a.targetType}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-normal font-bold">{a.targetCode}</TableCell>
                    <TableCell className="whitespace-normal">
                      {a.shiftName || `Ca #${a.shiftId}`}
                    </TableCell>
                    <TableCell className="tabular-nums">{a.effectiveFrom}</TableCell>
                    {!readOnly && (
                      <TableCell>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => onDeleteAssign(a.id)}
                          title="Xóa phân ca"
                          aria-label={`Xóa phân ca ${a.targetCode}`}
                        >
                          <Trash2 className="size-3.5 text-destructive" aria-hidden="true" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {!readOnly && (
        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Gán ca cho phòng ban</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={onCreateAssign} className="flex flex-col gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="assign-department">Chọn phòng ban</Label>
                <Select
                  value={newAssign.targetCode || '__none__'}
                  onValueChange={(value) =>
                    setNewAssign({
                      ...newAssign,
                      targetCode: value === '__none__' ? '' : value,
                    })
                  }
                >
                  <SelectTrigger id="assign-department" className="w-full">
                    <SelectValue placeholder="-- Chọn phòng ban --" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">-- Chọn phòng ban --</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="assign-shift">Chọn ca áp dụng</Label>
                <Select
                  value={newAssign.shiftId || '__none__'}
                  onValueChange={(value) =>
                    setNewAssign({
                      ...newAssign,
                      shiftId: value === '__none__' ? '' : value,
                    })
                  }
                >
                  <SelectTrigger id="assign-shift" className="w-full">
                    <SelectValue placeholder="-- Chọn ca --" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">-- Chọn ca --</SelectItem>
                    {shifts.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name} ({s.startTime} - {s.endTime})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="assign-effective-from">Ngày bắt đầu áp dụng</Label>
                <Input
                  id="assign-effective-from"
                  type="date"
                  required
                  value={newAssign.effectiveFrom}
                  onChange={(e) =>
                    setNewAssign({ ...newAssign, effectiveFrom: e.target.value })
                  }
                />
              </div>

              <Button type="submit" className="mt-1 w-full">
                <Plus className="size-4" aria-hidden="true" />
                <span>Lưu phân ca</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
