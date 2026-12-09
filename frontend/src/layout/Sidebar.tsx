import { X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import BrandLogo from '../components/BrandLogo';
import { MENU_GROUPS, ROLES, canAccess } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import type { RoleDefinition } from '../types';

export interface SidebarProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  onNavigate?: () => void;
  collapsed?: boolean;
}

interface SidebarContentProps {
  role?: string;
  rolesMap?: Record<string, RoleDefinition> | null;
  roleLabel: string;
  onNavigate?: () => void;
}

function SidebarContent({ role, rolesMap, roleLabel, onNavigate }: SidebarContentProps) {
  return (
    <>
      <nav
        className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-4"
        aria-label="Điều hướng chính"
      >
        {MENU_GROUPS.map((group, gi) => {
          const visibleItems = group.items.filter((item) =>
            canAccess(role, item.path, rolesMap),
          );
          if (visibleItems.length === 0) return null;

          return (
            <div className="flex flex-col gap-0.5" key={group.title || gi}>
              {group.title && (
                <div className="px-3 pb-1.5 text-[11.5px] font-bold tracking-[0.04em] text-muted-foreground/75 uppercase">
                  {group.title}
                </div>
              )}
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium text-slate-600 no-underline transition-colors',
                        'hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isActive &&
                          'bg-success-soft font-semibold text-success hover:bg-success-soft hover:text-success',
                      )
                    }
                    onClick={() => onNavigate?.()}
                  >
                    <Icon size={17} aria-hidden="true" className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border px-4 py-4 text-xs text-muted-foreground">
        <div className="flex items-center justify-between gap-2">
          <span>DK Chấm công v1.0</span>
          {roleLabel && (
            <Badge
              variant="secondary"
              className={cn(
                'px-1.5 py-0.5 text-[11px] font-semibold',
                role === 'admin'
                  ? 'bg-warning-soft text-warning'
                  : 'bg-success-soft text-success',
              )}
            >
              {roleLabel}
            </Badge>
          )}
        </div>
      </div>
    </>
  );
}

export default function Sidebar({
  open,
  onOpenChange,
  onNavigate,
  collapsed = false,
}: SidebarProps) {
  const { user, rolesMap } = useAuth();
  const role = user?.role;
  const roleLabel =
    (role && rolesMap?.[role]?.label) ||
    (role && ROLES[role]?.label) ||
    role ||
    '';

  const handleSheetOpenChange = (nextOpen: boolean) => {
    if (onOpenChange) {
      onOpenChange(nextOpen);
    } else if (!nextOpen && onNavigate) {
      onNavigate();
    }
  };

  return (
    <>
      {!collapsed && (
        <aside className="hidden w-[250px] shrink-0 flex-col justify-between border-r border-sidebar-border bg-sidebar text-sidebar-foreground min-[901px]:flex">
          <SidebarContent
            role={role}
            rolesMap={rolesMap}
            roleLabel={roleLabel}
            onNavigate={onNavigate}
          />
        </aside>
      )}

      <Sheet open={open} onOpenChange={handleSheetOpenChange}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="flex w-[270px] max-w-[85vw] flex-col gap-0 border-r border-sidebar-border bg-sidebar p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-sidebar-foreground min-[901px]:hidden"
        >
          <SheetHeader className="flex-row items-center justify-between border-b border-sidebar-border px-4 py-3">
            <div className="flex items-center gap-2.5">
              <BrandLogo compact />
              <SheetTitle className="text-sm font-bold tracking-wide text-foreground uppercase">
                CHẤM CÔNG
              </SheetTitle>
            </div>
            <SheetDescription className="sr-only">
              Menu điều hướng chức năng hệ thống chấm công
            </SheetDescription>
            <SheetClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Đóng menu điều hướng"
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </SheetClose>
          </SheetHeader>

          <SidebarContent
            role={role}
            rolesMap={rolesMap}
            roleLabel={roleLabel}
            onNavigate={onNavigate}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
