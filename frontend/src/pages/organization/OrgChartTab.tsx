import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Building2,
  ChevronDown,
  ChevronRight,
  CloudDownload,
  Edit3,
  FolderTree,
  GripVertical,
  Layers,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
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
import { NativeSelect } from '../../components/ui/native-select';
import { Textarea } from '../../components/ui/textarea';
import { invalidateOrgFilterCache } from '../../hooks/useOrgFilter';
import {
  orgStructureApi,
  UNIT_TYPE_LABELS,
  type OrgTreeResponse,
  type OrgUnitNode,
  type OrgUnitType,
} from '../../services/orgStructureApi';

const UNIT_TYPE_BADGE_COLORS: Record<OrgUnitType, string> = {
  GROUP: 'bg-purple-100 text-purple-800 border-purple-200',
  COMPANY: 'bg-blue-100 text-blue-800 border-blue-200',
  BRANCH: 'bg-sky-100 text-sky-800 border-sky-200',
  FACTORY: 'bg-amber-100 text-amber-800 border-amber-200',
  DIVISION: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  DEPARTMENT: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  SECTION: 'bg-teal-100 text-teal-800 border-teal-200',
  TEAM: 'bg-slate-100 text-slate-700 border-slate-200',
};

const UNIT_TYPES: OrgUnitType[] = [
  'GROUP',
  'COMPANY',
  'BRANCH',
  'FACTORY',
  'DIVISION',
  'DEPARTMENT',
  'SECTION',
  'TEAM',
];

const FUNCTIONAL_TAGS = [
  { value: '', label: '— Không gắn nhãn chức năng —' },
  { value: 'BGD', label: 'BGD — Ban Giám đốc / Tổng Giám đốc' },
  { value: 'TO_CHUC', label: 'TO_CHUC — Tổ chức / Hành chính / Nhân sự' },
  { value: 'KE_TOAN', label: 'KE_TOAN — Kế toán / Tài chính' },
  { value: 'KY_THUAT', label: 'KY_THUAT — Kỹ thuật / CNTT / Cơ điện' },
  { value: 'SAN_XUAT', label: 'SAN_XUAT — Khối Sản xuất / Nhà máy' },
  { value: 'KINH_DOANH', label: 'KINH_DOANH — Khối Kinh doanh / Marketing' },
  { value: 'CONG_DOAN', label: 'CONG_DOAN — Công đoàn' },
];

interface Props {
  data: OrgTreeResponse | null;
  canEdit: boolean;
  onRefresh: () => Promise<void>;
  onSelectUnitForPositions: (unitId: number) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

interface UnitFormState {
  id: number | null;
  code: string;
  name: string;
  shortName: string;
  unitType: OrgUnitType;
  parentId: string;
  functionalTag: string;
  description: string;
  autoCreateDefaultPositions: boolean;
}

const EMPTY_FORM: UnitFormState = {
  id: null,
  code: '',
  name: '',
  shortName: '',
  unitType: 'DEPARTMENT',
  parentId: '',
  functionalTag: '',
  description: '',
  autoCreateDefaultPositions: true,
};

export default function OrgChartTab({
  data,
  canEdit,
  onRefresh,
  onSelectUnitForPositions,
  showToast,
}: Props) {
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Set<number>>(new Set([1]));
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncingHrm, setSyncingHrm] = useState(false);
  const [form, setForm] = useState<UnitFormState>(EMPTY_FORM);

  // Quick Transfer Unit (Chuyển bộ phận / công ty con sang Công ty / Đơn vị cha khác)
  const [transferUnit, setTransferUnit] = useState<OrgUnitNode | null>(null);
  const [transferTargetParentId, setTransferTargetParentId] = useState('');
  const [transferring, setTransferring] = useState(false);

  // Drag & Drop state
  const [draggingUnit, setDraggingUnit] = useState<OrgUnitNode | null>(null);
  const [dragOverUnitId, setDragOverUnitId] = useState<number | null>(null);

  const flat = data?.flat || [];

  const filteredTree = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data?.tree || [];
    const filterNode = (node: OrgUnitNode): OrgUnitNode | null => {
      const matchedChildren = node.children
        .map(filterNode)
        .filter((c): c is OrgUnitNode => c !== null);
      const selfMatch =
        node.name.toLowerCase().includes(q) ||
        node.code.toLowerCase().includes(q) ||
        node.headAssignees.some((a) => a.employeeName.toLowerCase().includes(q));
      if (selfMatch || matchedChildren.length > 0) {
        return { ...node, children: matchedChildren };
      }
      return null;
    };
    return (data?.tree || [])
      .map(filterNode)
      .filter((n): n is OrgUnitNode => n !== null);
  }, [data, search]);

  const toggleExpand = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setExpanded(new Set(flat.map((u) => u.id)));
  const collapseAll = () => setExpanded(new Set(data?.tree.map((r) => r.id) || []));

  const openCreateDialog = (parent?: OrgUnitNode) => {
    const suggestedChildType: OrgUnitType =
      parent?.unitType === 'COMPANY'
        ? 'DIVISION'
        : parent?.unitType === 'DIVISION' || parent?.unitType === 'FACTORY' || parent?.unitType === 'BRANCH'
          ? 'DEPARTMENT'
          : parent?.unitType === 'DEPARTMENT'
            ? 'SECTION'
            : parent?.unitType === 'SECTION'
              ? 'TEAM'
              : 'DEPARTMENT';

    setForm({
      ...EMPTY_FORM,
      unitType: parent ? suggestedChildType : 'COMPANY',
      parentId: parent ? String(parent.id) : '',
    });
    setDialogOpen(true);
  };

  const openEditDialog = (unit: OrgUnitNode) => {
    setForm({
      id: unit.id,
      code: unit.code,
      name: unit.name,
      shortName: unit.shortName || '',
      unitType: unit.unitType,
      parentId: unit.parentId != null ? String(unit.parentId) : '',
      functionalTag: unit.functionalTag || '',
      description: unit.description || '',
      autoCreateDefaultPositions: false,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || (!form.id && !form.code.trim())) {
      showToast('Vui lòng nhập đầy đủ mã và tên đơn vị.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (form.id) {
        await orgStructureApi.updateUnit(form.id, {
          name: form.name.trim(),
          shortName: form.shortName.trim() || null,
          unitType: form.unitType,
          parentId: form.parentId ? Number(form.parentId) : null,
          functionalTag: form.functionalTag || null,
          description: form.description.trim() || null,
        });
        showToast('Đã cập nhật đơn vị tổ chức.', 'success');
      } else {
        await orgStructureApi.createUnit({
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
          shortName: form.shortName.trim() || undefined,
          unitType: form.unitType,
          parentId: form.parentId ? Number(form.parentId) : null,
          functionalTag: form.functionalTag || null,
          description: form.description.trim() || null,
          autoCreateDefaultPositions: form.autoCreateDefaultPositions,
        });
        showToast('Đã thêm đơn vị tổ chức mới.', 'success');
      }
      setDialogOpen(false);
      invalidateOrgFilterCache();
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu đơn vị.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncHrmCompanies = async () => {
    setSyncingHrm(true);
    try {
      const res = await orgStructureApi.syncHrmCompanies();
      showToast(
        `Đã đồng bộ ${res.total} công ty từ HRM (mới: ${res.created}, cập nhật: ${res.updated}).`,
        'success',
      );
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể kéo danh sách công ty từ HRM.', 'error');
    } finally {
      setSyncingHrm(false);
    }
  };

  const openTransferDialog = (unit: OrgUnitNode) => {
    setTransferUnit(unit);
    setTransferTargetParentId(unit.parentId != null ? String(unit.parentId) : '');
  };

  const handleTransfer = async () => {
    if (!transferUnit) return;
    setTransferring(true);
    try {
      await orgStructureApi.updateUnit(transferUnit.id, {
        parentId: transferTargetParentId ? Number(transferTargetParentId) : null,
      });
      const targetName =
        flat.find((u) => String(u.id) === transferTargetParentId)?.name || 'Đơn vị gốc';
      showToast(
        `Đã chuyển "${transferUnit.name}" trực thuộc "${targetName}" (đã đồng bộ phòng ban & nhân sự).`,
        'success',
      );
      setTransferUnit(null);
      invalidateOrgFilterCache();
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể chuyển đơn vị trực thuộc.', 'error');
    } finally {
      setTransferring(false);
    }
  };

  const canDropOnto = (source: OrgUnitNode | null, target: OrgUnitNode): boolean => {
    if (!source) return false;
    if (source.id === target.id) return false;
    if (source.parentId === target.id) return false;
    // Prevent dropping a parent into its own descendant
    if (target.treePath.startsWith(source.treePath)) return false;
    return true;
  };

  const handleDropOnUnit = async (target: OrgUnitNode) => {
    const source = draggingUnit;
    setDraggingUnit(null);
    setDragOverUnitId(null);
    if (!source || !canDropOnto(source, target)) return;

    try {
      await orgStructureApi.updateUnit(source.id, { parentId: target.id });
      setExpanded((prev) => new Set([...prev, target.id]));
      showToast(
        `Đã chuyển "${source.name}" trực thuộc "${target.name}" (đã đồng bộ phòng ban & nhân sự).`,
        'success',
      );
      invalidateOrgFilterCache();
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể chuyển đơn vị trực thuộc.', 'error');
    }
  };

  const handleDelete = async (unit: OrgUnitNode) => {
    if (!window.confirm(`Vô hiệu hóa đơn vị "${unit.name}" (${unit.code})?`)) return;
    try {
      await orgStructureApi.deleteUnit(unit.id);
      showToast(`Đã vô hiệu hóa đơn vị ${unit.name}.`, 'success');
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể xóa đơn vị.', 'error');
    }
  };

  const renderNode = (node: OrgUnitNode, depth = 0) => {
    const isExpanded = search.trim().length > 0 || expanded.has(node.id);
    const hasChildren = node.children.length > 0;
    const isVacantHead = node.headPositionId != null && node.headAssignees.length === 0;
    const isDraggable = canEdit && node.parentId != null;
    const isDraggingThis = draggingUnit?.id === node.id;
    const isValidTarget = canDropOnto(draggingUnit, node);
    const isDragOverThis = dragOverUnitId === node.id && isValidTarget;

    return (
      <div key={node.id} className={depth > 0 ? 'ml-5 border-l border-border pl-4 mt-2' : 'mt-2'}>
        <div
          draggable={isDraggable}
          onDragStart={(e) => {
            if (!isDraggable) return;
            e.stopPropagation();
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(node.id));
            setDraggingUnit(node);
          }}
          onDragEnd={() => {
            setDraggingUnit(null);
            setDragOverUnitId(null);
          }}
          onDragOver={(e) => {
            if (!canEdit || !isValidTarget) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'move';
            if (dragOverUnitId !== node.id) setDragOverUnitId(node.id);
          }}
          onDragLeave={(e) => {
            e.stopPropagation();
            if (dragOverUnitId === node.id) setDragOverUnitId(null);
          }}
          onDrop={(e) => {
            if (!canEdit || !isValidTarget) return;
            e.preventDefault();
            e.stopPropagation();
            void handleDropOnUnit(node);
          }}
          className={`group flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-xs transition-all ${
            isDraggingThis
              ? 'border-primary/50 bg-primary/5 opacity-50'
              : isDragOverThis
                ? 'border-2 border-dashed border-sky-500 bg-sky-50/80 ring-2 ring-sky-200'
                : 'border-border bg-card hover:border-primary/40'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            {isDraggable && (
              <span
                className="mt-1 shrink-0 cursor-grab text-muted-foreground/60 hover:text-foreground active:cursor-grabbing"
                title="Kéo thả vào Công ty / Đơn vị khác để chuyển trực thuộc"
              >
                <GripVertical className="size-4" />
              </span>
            )}
            <button
              type="button"
              onClick={() => hasChildren && toggleExpand(node.id)}
              className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-muted/60 text-muted-foreground ${
                hasChildren ? 'cursor-pointer hover:bg-muted' : 'opacity-30 cursor-default'
              }`}
              aria-label={isExpanded ? 'Thu gọn' : 'Mở rộng'}
            >
              {hasChildren ? (
                isExpanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />
              ) : (
                <Building2 className="size-3" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-foreground">{node.name}</span>
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                  {node.code}
                </code>
                <Badge
                  variant="outline"
                  className={`text-[11px] font-medium ${UNIT_TYPE_BADGE_COLORS[node.unitType]}`}
                >
                  {UNIT_TYPE_LABELS[node.unitType]}
                </Badge>
                {node.functionalTag && (
                  <Badge variant="secondary" className="text-[11px]">
                    {node.functionalTag}
                  </Badge>
                )}
                {isDragOverThis && (
                  <Badge className="bg-sky-600 text-white hover:bg-sky-600 text-[11px]">
                    Thả để chuyển vào đây
                  </Badge>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3.5" />
                  <strong className="text-foreground">{node.totalEmployeeCount}</strong> nhân sự
                  {node.children.length > 0 && ` (trực tiếp: ${node.directEmployeeCount})`}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Layers className="size-3.5" />
                  <strong className="text-foreground">{node.positionCount}</strong> vị trí
                </span>
                {node.headAssignees.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <UserCheck className="size-3.5" />
                    Lãnh đạo:{' '}
                    <strong>
                      {node.headAssignees
                        .map(
                          (a) =>
                            `${a.employeeName}${a.assignmentType === 'CONCURRENT' ? ' (Kiêm nhiệm)' : ''}`,
                        )
                        .join(', ')}
                    </strong>
                  </span>
                ) : isVacantHead ? (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <AlertTriangle className="size-3.5" />
                    Chưa gán người đứng đầu ({node.headPositionTitle || 'Trưởng đơn vị'})
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => onSelectUnitForPositions(node.id)}
              title="Xem & cấu hình vị trí, tuyến báo cáo của đơn vị này"
            >
              Vị trí ({node.positionCount})
            </Button>
            {canEdit && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openCreateDialog(node)}
                  title="Thêm đơn vị con (Chi nhánh / Khối / Phòng / Mảng / Tổ / Nhóm)"
                >
                  <Plus className="size-3.5 mr-1" />
                  Đơn vị con
                </Button>
                {node.parentId != null && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-sky-200 text-sky-700 hover:bg-sky-50"
                    onClick={() => openTransferDialog(node)}
                    title="Chuyển bộ phận / công ty con này sang Công ty hoặc Đơn vị cha khác"
                  >
                    <ArrowRightLeft className="size-3.5 mr-1" />
                    Chuyển
                  </Button>
                )}
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => openEditDialog(node)}
                  title="Chỉnh sửa đơn vị"
                >
                  <Edit3 className="size-3.5" />
                </Button>
                {node.parentId != null && (
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleDelete(node)}
                    title="Vô hiệu hóa đơn vị"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div>{node.children.map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm phòng ban, nhà máy, tổ nhóm, lãnh đạo..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={expandAll}>
            <FolderTree className="size-3.5 mr-1.5" />
            Mở toàn bộ cây
          </Button>
          <Button size="sm" variant="outline" onClick={collapseAll}>
            Thu gọn
          </Button>
          {canEdit && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleSyncHrmCompanies()}
                disabled={syncingHrm}
                title="Kéo danh sách Công ty từ máy chủ HRM cũ vào Sơ đồ Tổ chức & bảng congty"
              >
                <CloudDownload className="size-3.5 mr-1.5" />
                {syncingHrm ? 'Đang kéo HRM...' : 'Kéo Công ty từ HRM'}
              </Button>
              <Button size="sm" onClick={() => openCreateDialog(data?.tree[0])}>
                <Plus className="size-4 mr-1" />
                Thêm đơn vị mới
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Org Tree */}
      <div className="rounded-xl border border-border bg-muted/30 p-3 sm:p-4">
        {filteredTree.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Không tìm thấy đơn vị tổ chức phù hợp.
          </div>
        ) : (
          filteredTree.map((root) => renderNode(root, 0))
        )}
      </div>

      {/* Create / Edit Unit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Chỉnh sửa đơn vị tổ chức' : 'Thêm đơn vị tổ chức mới'}</DialogTitle>
            <DialogDescription>
              Hỗ trợ đa tầng: Công ty → Chi nhánh / Nhà máy → Khối → Phòng / Ban → Mảng → Tổ / Nhóm.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Mã đơn vị *</Label>
                <Input
                  value={form.code}
                  disabled={Boolean(form.id)}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="VD: PKT_CNTT, NM_BACNINH"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Loại đơn vị *</Label>
                <NativeSelect
                  value={form.unitType}
                  onChange={(e) => setForm({ ...form, unitType: e.target.value as OrgUnitType })}
                >
                  {UNIT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {UNIT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Tên đơn vị *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: Nhóm CNTT, Tổ Cơ điện, Nhà máy Dược Khoa..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Trực thuộc đơn vị cha</Label>
              <NativeSelect
                value={form.parentId}
                onChange={(e) => setForm({ ...form, parentId: e.target.value })}
              >
                <option value="">— Đơn vị gốc (không có cha) —</option>
                {flat
                  .filter((u) => u.id !== form.id)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {'— '.repeat(u.treeLevel)}
                      {u.name} ({UNIT_TYPE_LABELS[u.unitType]})
                    </option>
                  ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label>Nhãn chức năng (cho luồng duyệt tự động)</Label>
              <NativeSelect
                value={form.functionalTag}
                onChange={(e) => setForm({ ...form, functionalTag: e.target.value })}
              >
                {FUNCTIONAL_TAGS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label>Mô tả chức năng / nhiệm vụ</Label>
              <Textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Ghi chú quyết định thành lập, phạm vi phụ trách..."
              />
            </div>

            {!form.id && (
              <label className="flex items-center gap-2 pt-1 text-sm cursor-pointer">
                <Checkbox
                  checked={form.autoCreateDefaultPositions}
                  onCheckedChange={(v) => setForm({ ...form, autoCreateDefaultPositions: Boolean(v) })}
                />
                <span>Tự động tạo sẵn vị trí Trưởng đơn vị & Nhân viên mặc định</span>
              </label>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Đang lưu...' : form.id ? 'Lưu thay đổi' : 'Tạo đơn vị'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Transfer Unit / Sub-company / Department Dialog */}
      <Dialog
        open={Boolean(transferUnit)}
        onOpenChange={(open) => {
          if (!open) setTransferUnit(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sky-700">
              <ArrowRightLeft className="size-5" />
              Chuyển đơn vị trực thuộc
            </DialogTitle>
            <DialogDescription>
              Chuyển <strong>{transferUnit?.name}</strong> ({transferUnit ? UNIT_TYPE_LABELS[transferUnit.unitType] : ''}) cùng toàn bộ đơn vị con sang Công ty / Khối / Phòng ban khác.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Chọn Công ty / Đơn vị cha mới *</Label>
              <NativeSelect
                value={transferTargetParentId}
                onChange={(e) => setTransferTargetParentId(e.target.value)}
              >
                <option value="">— Đưa lên cấp gốc (không có đơn vị cha) —</option>
                {flat
                  .filter(
                    (u) =>
                      transferUnit &&
                      u.id !== transferUnit.id &&
                      !u.treePath.startsWith(transferUnit.treePath),
                  )
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {'— '.repeat(u.treeLevel)}
                      {u.name} ({UNIT_TYPE_LABELS[u.unitType]})
                    </option>
                  ))}
              </NativeSelect>
            </div>
            <p className="rounded-lg border border-sky-200 bg-sky-50/60 p-2.5 text-xs text-sky-900">
              Hệ thống sẽ tự động cập nhật lại cây <code>tree_path</code>, <code>phongban.MaCongTy</code> và <code>nhanvien.MaCongTy</code> cho toàn bộ phòng ban và nhân sự trong nhánh này.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferUnit(null)}>
              Hủy
            </Button>
            <Button
              className="bg-sky-600 text-white hover:bg-sky-700"
              onClick={handleTransfer}
              disabled={transferring}
            >
              {transferring ? 'Đang chuyển...' : 'Xác nhận chuyển'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
