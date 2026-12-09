import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { CheckCircle2 } from 'lucide-react';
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
import { DAYS_OF_WEEK, type GeneralSettings } from './types';

export interface GeneralSettingsTabProps {
  general: GeneralSettings;
  setGeneral: Dispatch<SetStateAction<GeneralSettings>>;
  readOnly: boolean;
  loading: boolean;
  onToggleDay: (val: number) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

export default function GeneralSettingsTab({
  general,
  setGeneral,
  readOnly,
  loading,
  onToggleDay,
  onSubmit,
}: GeneralSettingsTabProps) {
  return (
    <Card className="max-w-[800px] gap-4">
      <CardHeader>
        <CardTitle className="text-base font-semibold">
          Quy tắc tính công &amp; Thời gian làm việc
        </CardTitle>
      </CardHeader>

      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <div className="grid gap-2">
            <Label className="font-semibold">
              Các ngày làm việc trong tuần (bỏ chọn = tính ngày Nghỉ N)
            </Label>
            <div className="flex flex-wrap gap-2.5">
              {DAYS_OF_WEEK.map((d) => {
                const checked = general.workingDays.includes(d.val);
                return (
                  <Button
                    key={d.val}
                    type="button"
                    size="sm"
                    variant={checked ? 'default' : 'outline'}
                    disabled={readOnly}
                    onClick={() => onToggleDay(d.val)}
                    className="min-w-20"
                  >
                    {checked && <CheckCircle2 className="size-3.5" aria-hidden="true" />}
                    <span>{d.label}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="late-grace-minutes">Cho phép đi muộn (phút)</Label>
              <Input
                id="late-grace-minutes"
                type="number"
                disabled={readOnly}
                value={general.lateGraceMinutes}
                onChange={(e) =>
                  setGeneral({ ...general, lateGraceMinutes: Number(e.target.value) })
                }
                min={0}
                max={120}
              />
              <p className="text-xs text-muted-foreground">
                Vượt quá số phút này sẽ tính là Đi muộn
              </p>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="early-leave-grace-minutes">Cho phép về sớm (phút)</Label>
              <Input
                id="early-leave-grace-minutes"
                type="number"
                disabled={readOnly}
                value={general.earlyLeaveGraceMinutes}
                onChange={(e) =>
                  setGeneral({ ...general, earlyLeaveGraceMinutes: Number(e.target.value) })
                }
                min={0}
                max={120}
              />
              <p className="text-xs text-muted-foreground">
                Về sớm trước giờ kết thúc ca quá số phút này
              </p>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="standard-hours-per-day">Số giờ công chuẩn 1 ngày</Label>
              <Input
                id="standard-hours-per-day"
                type="number"
                disabled={readOnly}
                value={general.standardHoursPerDay}
                onChange={(e) =>
                  setGeneral({ ...general, standardHoursPerDay: Number(e.target.value) })
                }
                min={1}
                max={24}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="half-day-min-hours">Giờ tối thiểu tính 0.5 công</Label>
              <Input
                id="half-day-min-hours"
                type="number"
                step="0.5"
                disabled={readOnly}
                value={general.halfDayMinHours ?? 3.5}
                onChange={(e) =>
                  setGeneral({ ...general, halfDayMinHours: Number(e.target.value) })
                }
                min={0.5}
                max={12}
              />
              <p className="text-xs text-muted-foreground">
                Mặc định 3.5h — thấp hơn sẽ tính 0 công
              </p>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="full-day-min-hours">Giờ tối thiểu tính 1.0 công</Label>
              <Input
                id="full-day-min-hours"
                type="number"
                step="0.5"
                disabled={readOnly}
                value={general.fullDayMinHours ?? 6.5}
                onChange={(e) =>
                  setGeneral({ ...general, fullDayMinHours: Number(e.target.value) })
                }
                min={1}
                max={24}
              />
              <p className="text-xs text-muted-foreground">
                Mặc định 6.5h — từ 0.5 đến dưới mức này tính 0.5 công
              </p>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="single-punch-credit">Khi chỉ quẹt 1 lần (thiếu 1 đầu)</Label>
              <Select
                disabled={readOnly}
                value={String(general.singlePunchCredit ?? 0.5)}
                onValueChange={(value) =>
                  setGeneral({ ...general, singlePunchCredit: Number(value) })
                }
              >
                <SelectTrigger id="single-punch-credit" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0.5">Tính 0.5 công (mặc định 4h)</SelectItem>
                  <SelectItem value="0">Không tính công (0 công)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Áp dụng khi chưa có đơn bù chấm công
              </p>
            </div>
          </div>

          {!readOnly && (
            <div>
              <Button type="submit" disabled={loading}>
                {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
              </Button>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
