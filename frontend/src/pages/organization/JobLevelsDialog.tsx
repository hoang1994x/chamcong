import { useState } from 'react';
import { Award, Edit3, Plus, Trash2 } from 'lucide-react';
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
import { Label } from '../../components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table';
import { orgStructureApi, type OrgJobLevel } from '../../services/orgStructureApi';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobLevels: OrgJobLevel[];
  onSaved: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export default function JobLevelsDialog({
  open,
  onOpenChange,
  jobLevels,
  onSaved,
  showToast,
}: Props) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [rankOrder, setRankOrder] = useState('15');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setName('');
    setRankOrder('15');
    setDescription('');
  };

  const startEdit = (lvl: OrgJobLevel) => {
    setEditingId(lvl.id);
    setCode(lvl.code);
    setName(lvl.name);
    setRankOrder(String(lvl.rankOrder));
    setDescription(lvl.description || '');
  };

  const handleSave = async () => {
    if (!name.trim() || (!editingId && !code.trim())) {
      showToast('Vui lòng nhập đầy đủ mã cấp bậc và tên chức vụ.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await orgStructureApi.updateJobLevel(editingId, {
          name: name.trim(),
          rankOrder: Number(rankOrder || 10),
          description: description.trim() || null,
        });
        showToast('Đã cập nhật cấp bậc chức vụ.', 'success');
      } else {
        await orgStructureApi.createJobLevel({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          rankOrder: Number(rankOrder || 10),
          description: description.trim() || null,
        });
        showToast('Đã thêm cấp bậc chức vụ mới.', 'success');
      }
      resetForm();
      await onSaved();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu cấp bậc chức vụ.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lvl: OrgJobLevel) => {
    if (!window.confirm(`Vô hiệu hóa cấp bậc "${lvl.name}" (${lvl.code})?`)) return;
    try {
      await orgStructureApi.deleteJobLevel(lvl.id);
      showToast('Đã xóa cấp bậc chức vụ.', 'success');
      await onSaved();
    } catch (err: any) {
      showToast(err?.message || 'Không thể xóa cấp bậc chức vụ.', 'error');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] flex-col overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Award className="size-5 text-primary" />
            Quản lý Danh mục Cấp bậc Chức vụ (Rank)
          </DialogTitle>
          <DialogDescription>
            Thứ tự <strong>rank_order</strong> quyết định cấp duyệt tự động (VD: Leo tuyến đến Trưởng phòng rank ≥ 40; người kiêm nhiệm mặc định dùng cấp bậc cao nhất).
          </DialogDescription>
        </DialogHeader>

        {/* Add / Edit inline form */}
        <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-border bg-muted/40 p-3 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <Label className="text-xs">Mã cấp bậc *</Label>
            <Input
              value={code}
              disabled={Boolean(editingId)}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="VD: SENIOR_STAFF"
              className="h-8 bg-card text-xs"
            />
          </div>
          <div className="sm:col-span-4">
            <Label className="text-xs">Tên chức vụ / cấp bậc *</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Chuyên viên chính"
              className="h-8 bg-card text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-xs">Thứ tự Rank *</Label>
            <Input
              type="number"
              min={1}
              max={99}
              value={rankOrder}
              onChange={(e) => setRankOrder(e.target.value)}
              className="h-8 bg-card text-xs"
            />
          </div>
          <div className="flex items-end gap-1 sm:col-span-3">
            <Button size="sm" className="h-8 flex-1" onClick={handleSave} disabled={saving}>
              <Plus className="size-3.5 mr-1" />
              {editingId ? 'Lưu' : 'Thêm'}
            </Button>
            {editingId && (
              <Button size="sm" variant="outline" className="h-8 px-2" onClick={resetForm}>
                Hủy
              </Button>
            )}
          </div>
        </div>

        {/* Job Levels list */}
        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Rank</TableHead>
                <TableHead>Mã</TableHead>
                <TableHead>Tên chức vụ / Cấp bậc</TableHead>
                <TableHead className="w-24 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobLevels.map((lvl) => (
                <TableRow key={lvl.id}>
                  <TableCell>
                    <Badge variant="secondary" className="font-mono">
                      {lvl.rankOrder}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <code className="text-xs">{lvl.code}</code>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-sm">{lvl.name}</div>
                    {lvl.description && (
                      <div className="text-xs text-muted-foreground">{lvl.description}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button size="icon-sm" variant="ghost" onClick={() => startEdit(lvl)}>
                        <Edit3 className="size-3.5" />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => handleDelete(lvl)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
