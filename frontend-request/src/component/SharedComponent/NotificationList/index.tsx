import { useState } from 'react';
import { Bell, Check, Volume2, VolumeX } from 'lucide-react';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { markAllAsRead, markAsRead, fetchNotifications } from '../../../redux/slice/notificationSlice';
import {
    isNotificationSoundEnabled,
    setNotificationSoundEnabled,
    playNotificationSound,
    requestDesktopNotificationPermission,
} from '../../../utils/notificationSound';

interface NotificationListProps {
    onClose?: () => void;
}

function NotificationList({ onClose }: NotificationListProps) {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isNotificationSoundEnabled());

    const handleToggleSound = () => {
        const nextState = !soundEnabled;
        setSoundEnabled(nextState);
        setNotificationSoundEnabled(nextState);
        if (nextState) {
            playNotificationSound(true);
            requestDesktopNotificationPermission();
        }
    };

    // Fetch notifications from Redux store
    const { notifications: rawNotifications, loading } = useSelector((state: any) => state.notification || {});
    const notifications = Array.isArray(rawNotifications) ? rawNotifications : [];

    // Get user ID at top level of component - not inside function
    const userId = useSelector((state: any) => state.user.userInfo.id);

    const formatNotificationTime = (date: string | Date) => {
        try {
            return format(new Date(date), 'HH:mm - dd/MM/yyyy', { locale: vi });
        } catch {
            return 'Thời gian không hợp lệ';
        }
    };

    const renderNotificationAvatar = (notification: any) => {
        const isRead = notification.is_read;
        const senderAvatar = notification.sender?.avatar;
        const senderName = notification.sender?.name || 'N/A';

        return (
            <Avatar
                className={cn(
                    'size-10 shrink-0 border-2',
                    isRead ? 'border-transparent opacity-70' : 'border-primary',
                )}
            >
                {senderAvatar && <AvatarImage src={senderAvatar} alt={senderName} />}
                <AvatarFallback className="bg-muted">
                    {senderAvatar && !senderAvatar.includes('http') ? (
                        <span className="text-sm font-semibold text-foreground">
                            {senderName.charAt(0).toUpperCase()}
                        </span>
                    ) : (
                        <Bell
                            className={cn('size-4', isRead ? 'text-muted-foreground' : 'text-primary')}
                            aria-hidden="true"
                        />
                    )}
                </AvatarFallback>
            </Avatar>
        );
    };

    const handleNotificationClick = (notification: any) => {
        // Mark as read if not already read
        if (!notification.is_read) {
            dispatch(markAsRead(notification.id) as any);
            dispatch(fetchNotifications(userId) as any);
        }

        // Close the notification popup
        if (onClose) {
            onClose();
        }

        // Navigate to the notification endpoint
        if (notification.endpoint) {
            navigate(notification.endpoint);
        } else {
            console.warn('No endpoint defined for notification:', notification);
        }
    };

    const handleMarkAllAsRead = () => {
        // Use userId that was already selected at top level
        dispatch(markAllAsRead(userId) as any);
        dispatch(fetchNotifications(userId) as any);
    };

    if (loading) {
        return (
            <div className="w-full bg-popover p-4 text-sm text-muted-foreground">
                Đang tải thông báo...
            </div>
        );
    }

    return (
        <div className="w-full bg-popover">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h3 className="text-base font-semibold text-primary">Thông báo</h3>

                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={handleToggleSound}
                            aria-label={soundEnabled ? 'Tắt chuông thông báo' : 'Bật chuông thông báo'}
                            className={soundEnabled ? 'text-primary' : 'text-muted-foreground'}
                        >
                            {soundEnabled ? (
                                <Volume2 className="size-4" aria-hidden="true" />
                            ) : (
                                <VolumeX className="size-4" aria-hidden="true" />
                            )}
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        {soundEnabled
                            ? 'Đang bật chuông thông báo (Nhấn để tắt)'
                            : 'Đang tắt chuông thông báo (Nhấn để bật)'}
                    </TooltipContent>
                </Tooltip>
            </div>

            {/* Notifications List */}
            <ScrollArea className="[&>[data-slot=scroll-area-viewport]]:max-h-[460px]">
                {notifications.length === 0 ? (
                    <div className="py-10 text-center text-sm text-muted-foreground">
                        Không có thông báo nào
                    </div>
                ) : (
                    <div className="divide-y divide-border/50">
                        {notifications.map((notification: any) => (
                            <button
                                type="button"
                                key={notification.id}
                                onClick={() => handleNotificationClick(notification)}
                                className={cn(
                                    'flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/60',
                                    !notification.is_read && 'border-l-4 border-l-primary bg-accent/40',
                                )}
                            >
                                {renderNotificationAvatar(notification)}

                                <div className="min-w-0 flex-1">
                                    <div className="flex items-start gap-2">
                                        <span
                                            className={cn(
                                                'flex-1 text-sm leading-snug break-words',
                                                notification.is_read
                                                    ? 'font-normal text-muted-foreground'
                                                    : 'font-semibold text-foreground',
                                            )}
                                        >
                                            {notification.message}
                                        </span>
                                        {!notification.is_read && (
                                            <span
                                                className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        <strong className="font-semibold text-foreground/80">
                                            {notification.sender?.name || 'Hệ thống'}
                                        </strong>{' '}
                                        • {formatNotificationTime(notification.created_at)}
                                    </p>
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </ScrollArea>

            {/* Mark All as Read Button */}
            <div className="border-t border-border p-3">
                <Button
                    type="button"
                    variant="outline"
                    className="w-full rounded-lg text-sm"
                    onClick={handleMarkAllAsRead}
                >
                    <Check className="size-4" aria-hidden="true" />
                    Đánh dấu tất cả đã đọc
                </Button>
            </div>
        </div>
    );
}

export default NotificationList;
