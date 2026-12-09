import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import type { HolidayFormState, HolidayItem } from './types';

export interface HolidaysTabProps {
  holidays: HolidayItem[];
  newHoliday: HolidayFormState;
  setNewHoliday: Dispatch<SetStateAction<HolidayFormState>>;
  readOnly: boolean;
  onCreateHoliday: (e: FormEvent<HTMLFormElement>) => void;
  onDeleteHoliday: (id: number) => void;
}

export default function HolidaysTab({
  holidays,
  newHoliday,
  setNewHoliday,
  readOnly,
  onCreateHoliday,
  onDeleteHoliday,
}: HolidaysTabProps) {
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
            Danh sách ngày nghỉ lễ (Ký hiệu: NL)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>Ngày</TableHead>
                <TableHead>Tên dịp lễ</TableHead>
                <TableHead>Hưởng lương</TableHead>
                {!readOnly && <TableHead>Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {holidays.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={readOnly ? 3 : 4}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Chưa cấu hình ngày lễ nào
                  </TableCell>
                </TableRow>
              ) : (
                holidays.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="font-bold tabular-nums">{h.date}</TableCell>
                    <TableCell className="whitespace-normal">{h.name}</TableCell>
                    <TableCell>{h.isPaid ? 'Có (100%)' : 'Không'}</TableCell>
                    {!readOnly && (
                      <TableCell>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => onDeleteHoliday(h.id)}
                          title="Xóa ngày lễ"
                          aria-label={`Xóa ngày lễ ${h.name}`}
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
            <CardTitle className="text-base font-semibold">Thêm ngày lễ mới</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={onCreateHoliday} className="flex flex-col gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="holiday-date">Ngày lễ (YYYY-MM-DD)</Label>
                <Input
                  id="holiday-date"
                  type="date"
                  required
                  value={newHoliday.date}
                  onChange={(e) => setNewHoliday({ ...newHoliday, date: e.target.value })}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="holiday-name">Tên dịp lễ</Label>
                <Input
                  id="holiday-name"
                  type="text"
                  required
                  placeholder="VD: Quốc Khánh 2/9, Tết Dương Lịch"
                  value={newHoliday.name}
                  onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })}
                />
              </div>

              <div className="flex items-center gap-2 py-1">
                <Checkbox
                  id="holiday-is-paid"
                  checked={newHoliday.isPaid}
                  onCheckedChange={(checked) =>
                    setNewHoliday({ ...newHoliday, isPaid: checked === true })
                  }
                />
                <Label htmlFor="holiday-is-paid" className="cursor-pointer font-normal">
                  Tính nguyên lương (Ký hiệu NL)
                </Label>
              </div>

              <Button type="submit" className="mt-1 w-full">
                <Plus className="size-4" aria-hidden="true" />
                <span>Thêm ngày lễ</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
