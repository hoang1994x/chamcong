import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Menu, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import BrandLogo from '../components/BrandLogo';
import { MENU_GROUPS, ROLES, canAccess, type MenuItem } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import UserCard from './UserCard';

export interface TopbarProps {
  onToggleSidebar: () => void;
}

interface SearchableMenuItem extends MenuItem {
  groupTitle?: string;
}

export default function Topbar({ onToggleSidebar }: TopbarProps) {
  const { user, rolesMap } = useAuth();
  const navigate = useNavigate();
  const role = user?.role;
  const currentRoleLabel =
    (role && rolesMap?.[role]?.label) ||
    (role && ROLES[role]?.label) ||
    role ||
    '';

  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState<boolean>(false);

  const searchWrapRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const searchableItems = useMemo<SearchableMenuItem[]>(() => {
    const items: SearchableMenuItem[] = [];
    for (const group of MENU_GROUPS) {
      for (const item of group.items) {
        if (canAccess(user?.role, item.path, rolesMap)) {
          items.push({ ...item, groupTitle: group.title });
        }
      }
    }
    return items;
  }, [user?.role, rolesMap]);

  const filteredPages = useMemo<SearchableMenuItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchableItems.slice(0, 6);
    return searchableItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.groupTitle || '').toLowerCase().includes(q),
    );
  }, [searchableItems, searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) {
        setSearchFocused(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleNavigatePage = (path: string) => {
    navigate(path);
    setSearchQuery('');
    setSearchFocused(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card pt-[env(safe-area-inset-top)] pr-[max(0.875rem,env(safe-area-inset-right))] pl-[max(0.875rem,env(safe-area-inset-left))] md:pr-[max(1rem,env(safe-area-inset-right))] md:pl-[max(1rem,env(safe-area-inset-left))]">
      <div className="flex h-[60px] items-center justify-between gap-2.5">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleSidebar}
            aria-label="Mở menu điều hướng"
            title="Thu gọn / Mở rộng Menu"
            className="text-muted-foreground hover:text-foreground"
          >
            <Menu className="size-5" aria-hidden="true" />
          </Button>

          <div className="flex items-center gap-3">
            <BrandLogo />
            <Separator
              orientation="vertical"
              className="hidden bg-border data-[orientation=vertical]:h-[22px] min-[480px]:block"
            />
            <h1 className="m-0 hidden text-[15px] font-bold tracking-[0.4px] whitespace-nowrap text-foreground uppercase min-[480px]:block sm:text-[16.5px]">
              CHẤM CÔNG
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="relative hidden sm:block" ref={searchWrapRef}>
            <div className="relative flex items-center">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 text-muted-foreground"
              />
              <Input
                ref={searchInputRef}
                type="text"
                placeholder="Tìm trang (Ctrl+K)..."
                aria-label="Tìm kiếm nhanh chức năng"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredPages.length > 0) {
                    handleNavigatePage(filteredPages[0].path);
                  } else if (e.key === 'Escape') {
                    setSearchFocused(false);
                    searchInputRef.current?.blur();
                  }
                }}
                className="h-8 w-[140px] border-transparent bg-secondary pr-2.5 pl-8 text-[13px] shadow-none focus-visible:border-ring focus-visible:bg-card min-[901px]:w-[190px]"
              />
            </div>

            {searchFocused && (
              <div
                className="absolute top-[calc(100%+6px)] left-0 z-50 max-h-80 w-[280px] overflow-y-auto rounded-md border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
                role="listbox"
                aria-label="Kết quả tìm kiếm trang"
              >
                {filteredPages.length === 0 ? (
                  <div className="rounded-md border border-dashed border-border bg-muted p-3 text-center text-xs text-muted-foreground">
                    Không tìm thấy chức năng phù hợp
                  </div>
                ) : (
                  filteredPages.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.path}
                        type="button"
                        role="option"
                        aria-selected={false}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[13.5px] text-foreground transition-colors hover:bg-secondary hover:text-primary focus-visible:bg-secondary focus-visible:outline-none"
                        onClick={() => handleNavigatePage(item.path)}
                      >
                        <Icon size={15} aria-hidden="true" className="shrink-0" />
                        <span className="truncate">{item.label}</span>
                        {item.groupTitle && (
                          <span className="ml-auto shrink-0 text-[11.5px] text-muted-foreground/80">
                            {item.groupTitle}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <Popover open={notifOpen} onOpenChange={setNotifOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Thông báo hệ thống"
                aria-expanded={notifOpen}
                aria-haspopup="dialog"
                className="text-muted-foreground hover:text-foreground"
              >
                <Bell className="size-[18px]" aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={8}
              className="w-[300px] max-w-[calc(100vw-2rem)] p-3"
              role="region"
              aria-label="Thông báo hệ thống"
            >
              <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2 text-[13.5px] font-bold text-foreground">
                <span>Thông báo hệ thống</span>
                {currentRoleLabel && (
                  <Badge
                    variant="secondary"
                    className="border border-info/20 bg-info-soft text-info"
                  >
                    {currentRoleLabel}
                  </Badge>
                )}
              </div>
              <div className="flex flex-col gap-2.5">
                <div className="rounded-md border-l-[3px] border-l-info bg-info-soft/60 px-3.5 py-3 text-[13px] leading-relaxed text-foreground">
                  <strong className="mb-0.5 block text-[13.5px] font-semibold">
                    Phím tắt điều hướng
                  </strong>
                  Nhấn{' '}
                  <code className="rounded border border-border bg-card px-1 py-0.5 font-mono text-xs">
                    Ctrl + K
                  </code>{' '}
                  để tìm và chuyển nhanh tới bất kỳ chức năng nào.
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <UserCard />
        </div>
      </div>
    </header>
  );
}
