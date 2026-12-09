import { Briefcase, Copy, Download, Info, Plus, Search, Sliders, Trash2, Upload } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { PositionFramework } from './types';

interface Props {
  readOnly: boolean;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  filteredPositions: PositionFramework[];
  totalPositions: number;
  dictionaryLength: number;
  onOpenNewPosition: () => void;
  onOpenImportModal: () => void;
  onDownloadTemplate: () => void;
  onEditPosition: (position: PositionFramework) => void;
  onCopyPosition: (position: PositionFramework) => void;
  onDeletePosition: (positionCode: string, positionName: string) => void;
}

export function PositionsTab({
  readOnly,
  searchQuery,
  onSearchChange,
  filteredPositions,
  totalPositions,
  dictionaryLength,
  onOpenNewPosition,
  onOpenImportModal,
  onDownloadTemplate,
  onEditPosition,
  onCopyPosition,
  onDeletePosition,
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
              aria-label="Tìm vị trí công việc, chức danh"
              placeholder="Tìm vị trí công việc, chức danh..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="bg-card pl-8"
            />
          </div>
          <span className="text-xs font-semibold text-muted-foreground">
            Hiển thị {filteredPositions.length} / {totalPositions} khung vị trí
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <>
              <Button type="button" size="sm" onClick={onOpenNewPosition} className="text-xs">
                <Plus className="size-3.5" aria-hidden="true" />
                Tạo Khung Vị Trí Mới
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={onOpenImportModal}
                className="bg-emerald-600 text-xs text-white hover:bg-emerald-700"
              >
                <Upload className="size-3.5" aria-hidden="true" />
                Import CSV
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onDownloadTemplate}
                className="text-xs"
              >
                <Download className="size-3.5" aria-hidden="true" />
                Template Excel
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Notice giải thích */}
      <Alert className="border-blue-200 bg-blue-50 text-blue-900">
        <Info className="text-blue-600" aria-hidden="true" />
        <AlertTitle className="line-clamp-none text-xs font-bold text-blue-900">
          Thiết lập Bộ Khung Tiêu Chuẩn Năng Lực Theo Từng Vị Trí Công Việc:
        </AlertTitle>
        <AlertDescription className="text-xs leading-relaxed text-blue-900/90">
          Mỗi vị trí có thể chọn số lượng tiêu chuẩn phù hợp từ Từ điển ASK (tổng 34 năng lực gốc),
          cài đặt trọng số và cấp độ chuẩn để tính tổng điểm chuẩn (VD: 170 điểm). Bấm{' '}
          <strong>&quot;Sửa &amp; Chọn Tiêu Chí&quot;</strong> để thêm bớt tiêu chuẩn trực tiếp từ
          từ điển.
        </AlertDescription>
      </Alert>

      {/* Grid các vị trí */}
      {filteredPositions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted p-9 text-center text-sm text-muted-foreground">
          Không tìm thấy khung vị trí nào phù hợp. Bấm &quot;Tạo Khung Vị Trí Mới&quot; để bắt đầu
          thiết lập.
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4">
          {filteredPositions.map((p) => (
            <Card key={p.positionCode} className="justify-between gap-3 py-4.5 shadow-xs">
              <CardContent className="flex flex-1 flex-col justify-between px-4.5">
                <div>
                  <div className="flex items-start justify-between gap-2.5">
                    <div>
                      <Badge
                        variant="secondary"
                        className="rounded bg-indigo-100 px-2 py-0.5 font-mono text-xs font-extrabold text-indigo-800"
                      >
                        {p.positionCode}
                      </Badge>
                      <h4 className="mt-2 mb-1 text-[1.05rem] font-bold text-foreground">
                        {p.positionName}
                      </h4>
                    </div>

                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                      <Briefcase className="size-[18px]" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="my-3.5 grid grid-cols-2 gap-2 rounded-lg border border-border/70 bg-muted p-3">
                    <div>
                      <span className="block text-xs font-semibold text-muted-foreground">
                        Số tiêu chuẩn:
                      </span>
                      <strong className="text-[1.05rem] text-foreground tabular-nums">
                        {p.competencyCount} / {dictionaryLength}
                      </strong>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-muted-foreground">
                        Tổng điểm chuẩn:
                      </span>
                      <strong className="text-[1.15rem] font-extrabold text-primary tabular-nums">
                        {p.totalTargetScore} đ
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex gap-1.5 border-t border-border/70 pt-2.5">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onEditPosition(p)}
                    className="h-8 flex-1 text-xs"
                  >
                    <Sliders className="size-3.5" aria-hidden="true" />
                    Sửa &amp; Chọn Tiêu Chí
                  </Button>

                  <Button
                    type="button"
                    size="icon-sm"
                    variant="outline"
                    onClick={() => onCopyPosition(p)}
                    title="Sao chép khung cho vị trí mới"
                    aria-label={`Sao chép khung ${p.positionName}`}
                  >
                    <Copy className="size-3.5" aria-hidden="true" />
                  </Button>

                  {!readOnly && (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="outline"
                      onClick={() => onDeletePosition(p.positionCode, p.positionName)}
                      title="Xóa bộ khung tiêu chuẩn của vị trí này"
                      aria-label={`Xóa khung ${p.positionName}`}
                      className="border-red-200 bg-danger-soft text-destructive hover:bg-red-100 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </Button>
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
