import { useEffect, useMemo, useState } from 'react';
import { Award, Plus, Save, Trash2 } from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { NativeSelect } from '../../components/ui/native-select';
import { orgStructureApi } from '../../services/orgStructureApi';

interface DictItem {
  id: number;
  code: string;
  groupCode: string;
  name: string;
  definition: string;
  levels: Array<{ level: number; title: string; concept: string }>;
}

interface FrameworkRow {
  competencyCode: string;
  competencyName: string;
  groupCode: string;
  weight: number;
  targetLevel: number;
}

interface Props {
  positionId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export default function PositionP2Modal({
  positionId,
  open,
  onOpenChange,
  onSaved,
  showToast,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [posInfo, setPosInfo] = useState<{ code: string; title: string; orgUnitName: string } | null>(null);
  const [dictionary, setDictionary] = useState<DictItem[]>([]);
  const [rows, setRows] = useState<FrameworkRow[]>([]);
  const [selectedCode, setSelectedCode] = useState('');

  useEffect(() => {
    if (!open || !positionId) return;
    let active = true;
    setLoading(true);
    orgStructureApi
      .getPositionP2Framework(positionId)
      .then((res) => {
        if (!active) return;
        setPosInfo(res.position);
        setDictionary(res.dictionary || []);
        setRows(
          (res.items || []).map((it) => ({
            competencyCode: it.competencyCode,
            competencyName: it.competencyName,
            groupCode: it.groupCode,
            weight: it.weight,
            targetLevel: it.targetLevel,
          })),
        );
      })
      .catch((err: any) => {
        if (active) showToast(err?.message || 'Không thể tải khung năng lực P2.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, positionId, showToast]);

  const dictByCode = useMemo(() => new Map(dictionary.map((d) => [d.code, d])), [dictionary]);
  const totalWeight = useMemo(() => rows.reduce((s, r) => s + Number(r.weight || 0), 0), [rows]);

  const handleAdd = () => {
    if (!selectedCode) return;
    if (rows.some((r) => r.competencyCode === selectedCode)) {
      showToast('Năng lực này đã có trong khung P2 của vị trí.', 'error');
      return;
    }
    const meta = dictByCode.get(selectedCode);
    if (!meta) return;
    setRows((prev) => [
      ...prev,
      {
        competencyCode: meta.code,
        competencyName: meta.name,
        groupCode: meta.groupCode,
        weight: 20,
        targetLevel: 3,
      },
    ]);
    setSelectedCode('');
  };

  const handleSave = async () => {
    if (!positionId) return;
    setSaving(true);
    try {
      await orgStructureApi.savePositionP2Framework(
        positionId,
        rows.map((r) => ({
          competencyCode: r.competencyCode,
          weight: Number(r.weight || 10),
          targetLevel: Number(r.targetLevel || 3),
        })),
      );
      showToast(
        `Đã lưu khung P2 (${rows.length} tiêu chí) cho vị trí "${posInfo?.title}" — tự động đồng bộ cho Phỏng vấn & BM01_P2!`,
        'success',
      );
      onOpenChange(false);
      await onSaved();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu khung năng lực P2.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] flex-col overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Award className="size-5 text-primary" />
            Thiết lập Khung Năng lực P2 theo Vị trí
          </DialogTitle>
          <DialogDescription>
            Vị trí: <strong>{posInfo?.title}</strong> ({posInfo?.code}) — {posInfo?.orgUnitName}. Khung này sẽ tự động áp dụng khi <strong>Phỏng vấn trực tiếp (/tuyen-dung)</strong> và <strong>Đánh giá BM01_P2 (/ngach-luong-p2)</strong>.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-10 text-center text-sm text-muted-foreground">Đang tải từ điển P2...</div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col space-y-3">
            {/* Add competency bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 p-3">
              <div className="flex flex-1 items-center gap-2">
                <NativeSelect
                  className="min-w-[260px] flex-1 bg-card text-xs"
                  value={selectedCode}
                  onChange={(e) => setSelectedCode(e.target.value)}
                >
                  <option value="">— Chọn năng lực từ Từ điển 34 năng lực P2 —</option>
                  {dictionary.map((d) => (
                    <option key={d.code} value={d.code}>
                      [{d.code}] {d.name}
                    </option>
                  ))}
                </NativeSelect>
                <Button size="sm" onClick={handleAdd} disabled={!selectedCode}>
                  <Plus className="size-4 mr-1" />
                  Thêm vào khung
                </Button>
              </div>
              <Badge
                variant="outline"
                className={
                  totalWeight === 100
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-amber-300 bg-amber-50 text-amber-800'
                }
              >
                Tổng trọng số: {totalWeight}%
              </Badge>
            </div>

            {/* Competencies list */}
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              {rows.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                  Vị trí này chưa có tiêu chí năng lực P2 nào. Hãy chọn từ Từ điển P2 ở trên để thêm vào khung.
                </div>
              ) : (
                rows.map((r, idx) => {
                  const meta = dictByCode.get(r.competencyCode);
                  const targetMeta = meta?.levels?.find((l) => l.level === r.targetLevel);
                  return (
                    <div
                      key={r.competencyCode}
                      className="rounded-lg border border-border bg-card p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-[11px]">
                            {r.competencyCode}
                          </Badge>
                          <span className="font-semibold text-sm">{r.competencyName}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 text-xs">
                            <span className="text-muted-foreground">Mức yêu cầu:</span>
                            <NativeSelect
                              className="h-7 w-24 text-xs"
                              value={r.targetLevel}
                              onChange={(e) =>
                                setRows((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, targetLevel: Number(e.target.value) } : item,
                                  ),
                                )
                              }
                            >
                              {[1, 2, 3, 4, 5].map((l) => (
                                <option key={l} value={l}>
                                  Mức L{l}
                                </option>
                              ))}
                            </NativeSelect>
                          </div>
                          <div className="flex items-center gap-1 text-xs">
                            <span className="text-muted-foreground">Trọng số (%):</span>
                            <Input
                              type="number"
                              min={1}
                              max={100}
                              value={r.weight}
                              onChange={(e) =>
                                setRows((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, weight: Number(e.target.value) || 0 } : item,
                                  ),
                                )
                              }
                              className="h-7 w-16 text-xs"
                            />
                          </div>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="size-7 text-destructive hover:text-destructive"
                            onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                      {targetMeta && (
                        <div className="mt-1.5 text-[11px] text-muted-foreground">
                          <strong>
                            L{targetMeta.level} ({targetMeta.title}):
                          </strong>{' '}
                          {targetMeta.concept}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={handleSave} disabled={saving || loading}>
            <Save className="size-4 mr-1.5" />
            {saving ? 'Đang lưu...' : 'Lưu Khung P2 cho vị trí'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
