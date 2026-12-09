import type React from 'react';
import { Info, Upload, X } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { ImportFormState } from './types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: ImportFormState;
  setForm: React.Dispatch<React.SetStateAction<ImportFormState>>;
  loading: boolean;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onImport: () => void;
}

export function ImportPositionModal({
  open,
  onOpenChange,
  form,
  setForm,
  loading,
  onFileUpload,
  onImport,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[95vw] max-w-[600px] gap-0 overflow-hidden p-0 sm:max-w-[600px]"
      >
        <div className="flex items-center justify-between gap-3 bg-slate-900 px-5 py-4 text-white">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-[1.05rem] font-bold text-white">
              <Upload className="size-[18px] text-emerald-400" aria-hidden="true" />
              Import Khung Tiêu Chuẩn Năng Lực Vị Trí
            </DialogTitle>
            <DialogDescription className="sr-only">
              Tải lên file CSV hoặc dán nội dung bảng khung tiêu chuẩn năng lực vị trí
            </DialogDescription>
          </DialogHeader>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onOpenChange(false)}
            aria-label="Đóng cửa sổ import"
            className="text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex flex-col gap-3.5 p-5 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-1">
              <Label htmlFor="import-pos-code" className="text-xs font-semibold text-foreground">
                Mã vị trí (*):
              </Label>
              <Input
                id="import-pos-code"
                type="text"
                placeholder="VD: CHUYEN_VIEN_QC"
                value={form.positionCode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    positionCode: e.target.value.toUpperCase().replace(/\s+/g, '_'),
                  })
                }
              />
            </div>

            <div className="grid gap-1">
              <Label htmlFor="import-pos-name" className="text-xs font-semibold text-foreground">
                Tên vị trí (*):
              </Label>
              <Input
                id="import-pos-name"
                type="text"
                placeholder="VD: Chuyên viên QC"
                value={form.positionName}
                onChange={(e) => setForm({ ...form, positionName: e.target.value })}
              />
            </div>
          </div>

          <div className="grid gap-1">
            <Label htmlFor="import-pos-file" className="text-xs font-semibold text-foreground">
              Chọn file CSV / Excel từ máy tính:
            </Label>
            <Input
              id="import-pos-file"
              type="file"
              accept=".csv, text/csv, .txt"
              onChange={onFileUpload}
              className="bg-muted"
            />
          </div>

          <div className="grid gap-1">
            <Label htmlFor="import-pos-csv" className="text-xs font-semibold text-foreground">
              Hoặc dán nội dung CSV vào đây:
            </Label>
            <Textarea
              id="import-pos-csv"
              rows={5}
              placeholder="Dán nội dung bảng CSV vào đây..."
              value={form.csvContent}
              onChange={(e) => setForm({ ...form, csvContent: e.target.value })}
              className="font-mono text-xs"
            />
          </div>

          <Alert className="border-blue-200 bg-blue-50 text-blue-900">
            <Info className="text-blue-600" aria-hidden="true" />
            <AlertDescription className="text-xs text-blue-900">
              <strong>Tự động thêm mới:</strong> Nếu file import có các mã năng lực mới chưa có
              trong Từ điển ASK, hệ thống sẽ tự động thêm mới vào từ điển dùng chung.
            </AlertDescription>
          </Alert>

          <div className="flex justify-end gap-2 border-t border-border/70 pt-2.5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button
              type="button"
              onClick={onImport}
              disabled={loading}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <Upload className="size-3.5" aria-hidden="true" />
              Xác nhận Import Khung
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
