import { LayoutGrid, LogOut, Settings, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { canAccess, ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';

function getInitials(name = ''): string {
  const trimmed = name.trim();
  if (!trimmed) return 'NV';
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }
  return trimmed.substring(0, 2).toUpperCase();
}

export default function UserCard() {
  const { user, logout, rolesMap } = useAuth();
  const navigate = useNavigate();

  const portalUrl: string =
    import.meta.env.VITE_PORTAL_URL || 'https://app.dkpharma.io.vn';
  const role = user?.role;
  const currentRoleLabel =
    (role && rolesMap?.[role]?.label) ||
    (role && ROLES[role]?.label) ||
    role ||
    '';
  const canOpenSettings = canAccess(user?.role, '/cai-dat-he-thong', rolesMap);

  const subtitleText = [
    user?.title ? user.title : '',
    user?.departmentName && user.departmentName !== 'Chưa phân bổ'
      ? user.departmentName
      : currentRoleLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={
            user?.employeeName
              ? `Tài khoản ${user.employeeName}`
              : 'Menu tài khoản'
          }
          className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors select-none hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-secondary"
        >
          <div className="hidden flex-col text-right leading-tight sm:flex">
            <span className="text-[13.5px] font-bold text-foreground">
              {user?.employeeName || 'Đang tải...'}
            </span>
            <span className="text-[11.5px] text-muted-foreground">
              {subtitleText}
            </span>
          </div>

          <Avatar className="size-9 shrink-0 border-2 border-border">
            {user?.avatar && (
              <AvatarImage
                key={user.avatar}
                src={user.avatar}
                alt={user?.employeeName || 'Avatar'}
                className="object-cover"
              />
            )}
            <AvatarFallback className="bg-red-700 text-[13px] font-bold text-white">
              {getInitials(user?.employeeName)}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="min-w-[220px] p-1"
      >
        <div className="flex flex-col gap-0.5 px-3 py-2 text-xs text-muted-foreground">
          <strong className="text-[13px] font-semibold text-foreground">
            {user?.employeeName}
          </strong>
          <span>Mã NV: {user?.employeeCode}</span>
          <span className="font-semibold text-success">
            Vai trò: {currentRoleLabel}
          </span>
        </div>

        <DropdownMenuSeparator />

        {canOpenSettings && (
          <DropdownMenuItem
            className="cursor-pointer gap-2.5 px-3 py-2 text-[13px]"
            onSelect={() => navigate('/cai-dat-he-thong')}
          >
            <Settings className="size-4 text-muted-foreground" aria-hidden="true" />
            <span>Cài đặt</span>
          </DropdownMenuItem>
        )}

        <DropdownMenuItem
          className="cursor-pointer gap-2.5 px-3 py-2 text-[13px]"
          onSelect={() => {
            window.location.href = `${portalUrl.replace(/\/$/, '')}/profile`;
          }}
        >
          <User className="size-4 text-muted-foreground" aria-hidden="true" />
          <span>Hồ sơ cá nhân</span>
        </DropdownMenuItem>

        <DropdownMenuItem
          className="cursor-pointer gap-2.5 px-3 py-2 text-[13px]"
          onSelect={() => {
            window.location.href = portalUrl;
          }}
        >
          <LayoutGrid className="size-4 text-muted-foreground" aria-hidden="true" />
          <span>Tất cả ứng dụng</span>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          variant="destructive"
          className="cursor-pointer gap-2.5 px-3 py-2 text-[13px] font-semibold"
          onSelect={() => {
            logout();
          }}
        >
          <LogOut className="size-4" aria-hidden="true" />
          <span>Đăng xuất</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
