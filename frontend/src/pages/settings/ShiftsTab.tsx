import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { ShiftFormState, ShiftItem } from './types';

export interface ShiftsTabProps {
  shifts: ShiftItem[];
  newShift: ShiftFormState;
  setNewShift: Dispatch<SetStateAction<ShiftFormState>>;
  readOnly: boolean;
  onCreateShift: (e: FormEvent<HTMLFormElement>) => void;
  onDeleteShift: (id: number) => void;
}

export default function ShiftsTab({
  shifts,
  newShift,
  setNewShift,
  readOnly,
  onCreateShift,
  onDeleteShift,
}: ShiftsTabProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-1 items-start gap-5',
        !readOnly && 'lg:grid-cols-[minmax(0,1fr)_340px]',
      )}
    >
      <Card className="gap-4">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Danh sách ca làm việc</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>Mã ca</TableHead>
                <TableHead>Tên ca</TableHead>
                <TableHead>Giờ bắt đầu</TableHead>
                <TableHead>Giờ kết thúc</TableHead>
                <TableHead>Nghỉ trưa</TableHead>
                <TableHead>Số giờ</TableHead>
                {!readOnly && <TableHead>Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {shifts.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={readOnly ? 6 : 7}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Chưa cấu hình ca làm việc nào
                  </TableCell>
                </TableRow>
              ) : (
                shifts.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-bold">{s.code}</TableCell>
                    <TableCell className="whitespace-normal">{s.name}</TableCell>
                    <TableCell className="tabular-nums">{s.startTime}</TableCell>
                    <TableCell className="tabular-nums">{s.endTime}</TableCell>
                    <TableCell className="tabular-nums">
                      {s.breakStart && s.breakEnd ? `${s.breakStart} - ${s.breakEnd}` : '--'}
                    </TableCell>
                    <TableCell className="tabular-nums">{s.workHours}h</TableCell>
                    {!readOnly && (
                      <TableCell>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => onDeleteShift(s.id)}
                          title="Xóa ca"
                          aria-label={`Xóa ca ${s.code}`}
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
            <CardTitle className="text-base font-semibold">Thêm ca làm việc mới</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={onCreateShift} className="flex flex-col gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="shift-code">Mã ca (VD: HC, SANG, TOI)</Label>
                <Input
                  id="shift-code"
                  type="text"
                  required
                  value={newShift.code}
                  onChange={(e) => setNewShift({ ...newShift, code: e.target.value })}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="shift-name">Tên ca</Label>
                <Input
                  id="shift-name"
                  type="text"
                  required
                  value={newShift.name}
                  onChange={(e) => setNewShift({ ...newShift, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="grid gap-1.5">
                  <Label htmlFor="shift-start">Giờ vào (HH:mm)</Label>
                  <Input
                    id="shift-start"
                    type="time"
                    required
                    value={newShift.startTime}
                    onChange={(e) => setNewShift({ ...newShift, startTime: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="shift-end">Giờ ra (HH:mm)</Label>
                  <Input
                    id="shift-end"
                    type="time"
                    required
                    value={newShift.endTime}
                    onChange={(e) => setNewShift({ ...newShift, endTime: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="grid gap-1.5">
                  <Label htmlFor="shift-break-start">Nghỉ từ</Label>
                  <Input
                    id="shift-break-start"
                    type="time"
                    value={newShift.breakStart}
                    onChange={(e) => setNewShift({ ...newShift, breakStart: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="shift-break-end">Nghỉ đến</Label>
                  <Input
                    id="shift-break-end"
                    type="time"
                    value={newShift.breakEnd}
                    onChange={(e) => setNewShift({ ...newShift, breakEnd: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="shift-work-hours">Số giờ công tính</Label>
                <Input
                  id="shift-work-hours"
                  type="number"
                  step="0.5"
                  value={newShift.workHours}
                  onChange={(e) =>
                    setNewShift({ ...newShift, workHours: Number(e.target.value) })
                  }
                />
              </div>

              <Button type="submit" className="mt-1 w-full">
                <Plus className="size-4" aria-hidden="true" />
                <span>Tạo ca làm việc</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
