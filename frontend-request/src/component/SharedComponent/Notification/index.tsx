import { useState, useEffect } from 'react';
import { Bell } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import NotificationList from '../NotificationList';
import { fetchNotifications } from '../../../redux/slice/notificationSlice';

function Notification() {
    const [open, setOpen] = useState(false);
    const dispatch = useDispatch();
    const user = useSelector((state: any) => state.user.userInfo);
    const unreadCount = useSelector((state: any) => state.notification.unreadCount);

    useEffect(() => {
        if (user && user.id) {
            dispatch(fetchNotifications(user.id) as any);
        }
    }, [user, dispatch]);

    const handleClose = () => {
        setOpen(false);
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Thông báo"
                    aria-expanded={open}
                    className="relative text-foreground"
                >
                    <Bell className="size-5" aria-hidden="true" />
                    {unreadCount > 0 && (
                        <Badge
                            variant="destructive"
                            className="absolute -top-1 -right-1 h-5 min-w-5 px-1 text-[11px] leading-none font-semibold"
                        >
                            {unreadCount > 99 ? '99+' : unreadCount}
                        </Badge>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 overflow-hidden p-0 sm:w-96">
                <NotificationList onClose={handleClose} />
            </PopoverContent>
        </Popover>
    );
}

export default Notification;
