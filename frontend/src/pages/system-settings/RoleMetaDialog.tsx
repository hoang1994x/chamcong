import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Save } from 'lucide-react';
import type { DataScope } from '../../types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { RoleModalState } from './types';

interface RoleMetaDialogProps {
  roleModal: RoleModalState | null;
  setRoleModal: Dispatch<SetStateAction<RoleModalState | null>>;
  isSavingRole: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

export default function RoleMetaDialog({
  roleModal,
  setRoleModal,
  isSavingRole,
  onClose,
  onSubmit,
}: RoleMetaDialogProps) {
  return (
    <Dialog
      open={Boolean(roleModal)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[460px]">
        <DialogHeader className="border-b border-border px-6 py-4 pr-12 text-left">
          <DialogTitle className="text-base font-bold text-foreground">
            {roleModal?.isNew ? 'Thêm vai trò mới' : 'Chỉnh sửa thông tin vai trò'}
          </DialogTitle>
        </DialogHeader>

        {roleModal && (
          <form onSubmit={onSubmit}>
            <div className="flex flex-col gap-3 px-6 py-4">
              <div className="grid gap-1.5">
                <Label htmlFor="role-meta-key" className="font-semibold">
                  Mã vai trò (không dấu, viết liền) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="role-meta-key"
                  type="text"
                  required
                  disabled={!roleModal.isNew}
                  value={roleModal.roleKey}
                  onChange={(e) =>
                    setRoleModal((prev) =>
                      prev
                        ? {
                            ...prev,
                            roleKey: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '_'),
                          }
                        : prev,
                    )
                  }
                  placeholder="VD: ketoan, to_truong, giam_sat"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="role-meta-label" className="font-semibold">
                  Tên hiển thị vai trò <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="role-meta-label"
                  type="text"
                  required
                  value={roleModal.label}
                  onChange={(e) =>
                    setRoleModal((prev) => (prev ? { ...prev, label: e.target.value } : prev))
                  }
                  placeholder="VD: Kế toán tiền lương"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="role-meta-scope" className="font-semibold">
                  Phạm vi dữ liệu mặc định
                </Label>
                <Select
                  value={roleModal.dataScope}
                  onValueChange={(val) =>
                    setRoleModal((prev) =>
                      prev ? { ...prev, dataScope: val as DataScope } : prev,
                    )
                  }
                >
                  <SelectTrigger id="role-meta-scope" className="w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="self">Chỉ bản thân (Dữ liệu cá nhân)</SelectItem>
                    <SelectItem value="department">
                      Phòng ban trực tiếp (Bộ phận chính đang công tác)
                    </SelectItem>
                    <SelectItem value="org_tree">
                      Nhánh đơn vị quản lý (Toàn bộ cây con + Kiêm nhiệm)
                    </SelectItem>
                    <SelectItem value="company">
                      Trong Công ty thành viên (VD: riêng DKP, DKG, DKSG...)
                    </SelectItem>
                    <SelectItem value="all">Toàn Tập đoàn (Tất cả Công ty)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="role-meta-desc" className="font-semibold">
                  Mô tả vai trò
                </Label>
                <Input
                  id="role-meta-desc"
                  type="text"
                  value={roleModal.description}
                  onChange={(e) =>
                    setRoleModal((prev) =>
                      prev ? { ...prev, description: e.target.value } : prev,
                    )
                  }
                  placeholder="Mô tả ngắn gọn trách nhiệm của vai trò"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border bg-muted/40 px-6 py-3.5">
              <Button type="button" variant="outline" onClick={onClose}>
                Hủy bỏ
              </Button>
              <Button type="submit" disabled={isSavingRole}>
                <Save className="size-4" aria-hidden="true" /> Lưu vai trò
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
