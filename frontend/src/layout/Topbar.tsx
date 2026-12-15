import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellRing, CheckCheck, Menu, Search, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import BrandLogo from '../components/BrandLogo';
import { MENU_GROUPS, ROLES, canAccess, type MenuItem } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import {
  fetchNotifications,
  initMobileNotifications,
  isNativeMobile,
  isShiftRemindersEnabled,
  markAllNotificationsRead,
  markNotificationRead,
  sendTestNotification,
  setShiftRemindersEnabled,
  syncShiftReminderNotifications,
  type NotificationItem,
} from '../services/mobileNotifications';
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
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loadingNotifs, setLoadingNotifs] = useState<boolean>(false);
  const [shiftRemindersOn, setShiftRemindersOn] = useState<boolean>(() => isShiftRemindersEnabled());
  const [sendingTest, setSendingTest] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState<boolean>(false);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoadingNotifs(true);
    try {
      const res = await fetchNotifications();
      setNotifications(res.result);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore transient network errors
    } finally {
      setLoadingNotifs(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void loadNotifications();
    void initMobileNotifications(navigate, loadNotifications);
    void syncShiftReminderNotifications();

    const interval = window.setInterval(() => {
      void loadNotifications();
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [user, navigate, loadNotifications]);

  useEffect(() => {
    if (notifOpen) {
      void loadNotifications();
    }
  }, [notifOpen, loadNotifications]);

  const handleClickNotif = async (item: NotificationItem) => {
    if (!item.is_read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      void markNotificationRead(item.id).catch(() => {});
    }
    setNotifOpen(false);
    if (item.endpoint && item.endpoint.startsWith('/')) {
      navigate(item.endpoint);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead();
    } catch {
      void loadNotifications();
    }
  };

  const handleToggleShiftReminders = async () => {
    const next = !shiftRemindersOn;
    setShiftRemindersOn(next);
    setShiftRemindersEnabled(next);
    const count = await syncShiftReminderNotifications();
    toast.success(
      next
        ? `Đã bật nhắc lịch vào/ra ca tự động (${count} lịch nhắc cho 7 ngày tới).`
        : 'Đã tắt nhắc lịch vào/ra ca trên thiết bị này.',
    );
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    try {
      const res = await sendTestNotification();
      await loadNotifications();
      toast.success(
        res.fcmConfigured
          ? `Đã gửi thông báo thử (Push gửi: ${res.pushSent} thiết bị).`
          : 'Đã tạo thông báo thử trên app (FCM chưa nạp khóa Firebase nên chưa đẩy ra ngoài khi tắt app).',
      );
    } catch {
      toast.error('Không gửi được thông báo thử.');
    } finally {
      setSendingTest(false);
    }
  };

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
                className="relative text-muted-foreground hover:text-foreground"
              >
                <Bell className="size-[18px]" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex min-w-[16px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={8}
              className="w-[360px] max-w-[calc(100vw-1.5rem)] p-0"
              role="region"
              aria-label="Thông báo hệ thống"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-[13.5px] font-bold text-foreground">Thông báo</span>
                  {unreadCount > 0 && (
                    <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">
                      {unreadCount} mới
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {unreadCount > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      className="h-7 text-[11px] text-primary"
                      onClick={handleMarkAllRead}
                    >
                      <CheckCheck className="size-3.5 mr-1" /> Đọc tất cả
                    </Button>
                  )}
                  {(role === 'admin' || role === 'hr') && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      className="h-7 text-[11px]"
                      disabled={sendingTest}
                      onClick={handleSendTest}
                      title="Gửi 1 thông báo thử nghiệm tới tài khoản & điện thoại của bạn"
                    >
                      <Send className="size-3 mr-1" /> Test
                    </Button>
                  )}
                </div>
              </div>

              {isNativeMobile() && (
                <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3.5 py-2 text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    <BellRing className="size-3.5 text-primary" />
                    Nhắc vào/ra ca tự động
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    variant={shiftRemindersOn ? 'default' : 'outline'}
                    className="h-6 px-2 text-[11px]"
                    onClick={handleToggleShiftReminders}
                  >
                    {shiftRemindersOn ? 'Đang bật' : 'Đang tắt'}
                  </Button>
                </div>
              )}

              <div className="max-h-[340px] overflow-y-auto divide-y divide-border">
                {loadingNotifs && notifications.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                    Đang tải thông báo...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                    Chưa có thông báo nào. Khi có lịch phân ca, đơn từ hoặc phiếu lương mới sẽ hiển thị tại đây.
                  </div>
                ) : (
                  notifications.slice(0, 25).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void handleClickNotif(item)}
                      className={`flex w-full cursor-pointer items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50 ${
                        !item.is_read ? 'bg-primary/5' : ''
                      }`}
                    >
                      <span
                        className={`mt-1.5 size-2 shrink-0 rounded-full ${
                          !item.is_read ? 'bg-primary' : 'bg-transparent'
                        }`}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        {item.title && (
                          <div className="text-xs font-semibold text-foreground line-clamp-1">
                            {item.title}
                          </div>
                        )}
                        <div className="text-xs leading-snug text-foreground/85 line-clamp-2">
                          {item.message}
                        </div>
                        <div className="text-[10.5px] text-muted-foreground">
                          {item.created_at
                            ? new Date(item.created_at).toLocaleString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                day: '2-digit',
                                month: '2-digit',
                              })
                            : ''}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between border-t border-border bg-muted/20 px-3.5 py-2 text-[11px] text-muted-foreground">
                <span>Phím tắt tìm nhanh: Ctrl + K</span>
                {currentRoleLabel && (
                  <Badge variant="secondary" className="h-5 text-[10px]">
                    {currentRoleLabel}
                  </Badge>
                )}
              </div>
            </PopoverContent>
          </Popover>

          <UserCard />
        </div>
      </div>
    </header>
  );
}
