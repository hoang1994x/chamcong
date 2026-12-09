import { Edit2, Plus, Search, Trash2, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatVND } from '../../utils/format';
import type { SalaryGrade } from './types';

interface Props {
  readOnly: boolean;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  filteredGrades: SalaryGrade[];
  totalGrades: number;
  onCreateGrade: () => void;
  onEditGrade: (grade: SalaryGrade) => void;
  onDeleteGrade: (code: string, name: string) => void;
}

export function GradesTab({
  readOnly,
  searchQuery,
  onSearchChange,
  filteredGrades,
  totalGrades,
  onCreateGrade,
  onEditGrade,
  onDeleteGrade,
}: Props) {
  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[260px] max-w-[380px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="text"
              aria-label="Tìm theo mã ngạch, tên chức danh, JD"
              placeholder="Tìm theo mã ngạch, tên chức danh, JD..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="bg-card pl-8"
            />
          </div>
          <span className="text-xs font-semibold text-muted-foreground">
            Hiển thị {filteredGrades.length} / {totalGrades} ngạch lương P1
          </span>
        </div>

        {!readOnly && (
          <Button type="button" onClick={onCreateGrade} className="text-xs">
            <Plus className="size-4" aria-hidden="true" />
            Tạo Ngạch Lương Mới
          </Button>
        )}
      </div>

      {/* Grid các ngạch lương */}
      {filteredGrades.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted p-9 text-center text-sm text-muted-foreground">
          Không tìm thấy ngạch lương nào phù hợp với từ khóa &quot;{searchQuery}&quot;. Bấm
          &quot;Tạo Ngạch Lương Mới&quot; để thêm mới.
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(360px,1fr))] gap-4">
          {filteredGrades.map((g) => (
            <Card key={g.code} className="justify-between gap-3 py-4.5 shadow-xs">
              <CardContent className="flex flex-1 flex-col justify-between px-4.5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Badge
                        variant="secondary"
                        className="rounded-md bg-indigo-100 px-2 py-0.5 font-mono text-xs font-extrabold text-indigo-800"
                      >
                        {g.code}
                      </Badge>
                      <h4 className="mt-2 mb-0.5 text-[1.05rem] font-bold text-foreground">
                        {g.name}
                      </h4>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="block text-xs font-semibold text-muted-foreground">
                        Lương chuẩn P1
                      </span>
                      <strong className="text-[1.2rem] font-extrabold text-primary tabular-nums">
                        {formatVND(g.salaryP1)}
                      </strong>
                    </div>
                  </div>

                  <div className="mt-2 mb-3">
                    {Number(g.employeeCount || 0) > 0 ? (
                      <Badge
                        variant="outline"
                        className="border-emerald-200 bg-success-soft text-xs font-bold text-emerald-700"
                      >
                        <Users className="size-3" aria-hidden="true" />
                        {g.employeeCount} nhân sự đang áp dụng
                      </Badge>
                    ) : (
                      <Badge
                        variant="secondary"
                        className="text-xs font-normal text-muted-foreground"
                      >
                        Chưa có nhân sự gán ngạch này
                      </Badge>
                    )}
                  </div>

                  <div className="my-2.5 flex flex-col gap-2 text-xs">
                    <div className="rounded-lg border border-border/70 bg-muted p-2.5">
                      <strong className="mb-0.5 block text-foreground">Mô tả công việc (JD):</strong>
                      <p className="m-0 leading-relaxed text-muted-foreground">
                        {g.description || 'Chưa cập nhật mô tả chi tiết'}
                      </p>
                    </div>

                    <div className="rounded-lg border border-border/70 bg-muted p-2.5">
                      <strong className="mb-0.5 block text-foreground">
                        Tiêu chuẩn năng lực yêu cầu:
                      </strong>
                      <p className="m-0 leading-relaxed text-muted-foreground">
                        {g.competencyStandards || 'Chưa cập nhật tiêu chuẩn'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-1.5 flex items-center justify-end gap-2 border-t border-border/70 pt-3">
                  {!readOnly && (
                    <>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => onEditGrade(g)}
                        className="text-xs"
                      >
                        <Edit2 className="size-3" aria-hidden="true" />
                        Sửa
                      </Button>

                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => onDeleteGrade(g.code, g.name)}
                        title={
                          Number(g.employeeCount || 0) > 0
                            ? `Đang có ${g.employeeCount} nhân sự sử dụng ngạch này`
                            : 'Xóa ngạch lương'
                        }
                        className="border-red-200 bg-danger-soft text-xs text-destructive hover:bg-red-100 hover:text-destructive"
                      >
                        <Trash2 className="size-3" aria-hidden="true" />
                        Xóa
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
