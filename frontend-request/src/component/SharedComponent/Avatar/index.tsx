import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { LayoutGrid, LogOut, ShieldCheck, User } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import StyledBadge from './StyleBadge';
import { logoutService } from '../../../services/logoutService';
import { hasPermission } from '../../../utils/rbac';

function MyAvatar() {
    const user = useSelector((state: any) => state.user.userInfo);
    const canAccessSettings =
        hasPermission(user, 'rbac:view') ||
        (Array.isArray(user?.roles) && (user.roles.includes('ADMIN') || user.roles.includes('BGD'))) ||
        (user?.position && ['CEO', 'TP', 'Trưởng phòng', 'Phó Giám đốc', 'Giám đốc'].some((p) => user.position.includes(p)));

    // Hàm xử lý logout
    const handleLogout = async () => {
        await logoutService({ id: user.id });
        window.location.href = '/login';
    };

    if (!user) {
        return null;
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label="Mở menu tài khoản"
                    className="flex cursor-pointer items-center rounded-lg py-1 transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <div className="hidden flex-col items-start pr-2 pl-3 text-left md:flex">
                        <span className="text-sm font-medium leading-tight text-foreground">
                            {user.name || 'loading...'}
                        </span>
                        <span className="text-xs leading-tight text-muted-foreground">
                            {user.position + ' ' + user.department || 'loading...'}
                        </span>
                    </div>

                    <StyledBadge
                        overlap="circular"
                        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                        variant="dot"
                    >
                        <Avatar className="size-10 border border-border">
                            <AvatarImage src={user.avatar || ''} alt={user.name || 'loading...'} />
                            <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                                {(user.name || 'U').charAt(0).toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                    </StyledBadge>
                </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-56 p-1.5">
                <DropdownMenuItem asChild>
                    <Link to="/profile" className="flex cursor-pointer items-center gap-2 text-foreground no-underline">
                        <User className="size-4" aria-hidden="true" />
                        <span>Hồ sơ của bạn</span>
                    </Link>
                </DropdownMenuItem>

                {canAccessSettings && (
                    <DropdownMenuItem asChild>
                        <Link
                            to="/settings"
                            className="flex cursor-pointer items-center gap-2 font-semibold text-primary no-underline focus:text-primary"
                        >
                            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
                            <span>Cài đặt &amp; Phân quyền</span>
                        </Link>
                    </DropdownMenuItem>
                )}

                <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => {
                        const portalUrl = process.env.REACT_APP_EXTERNAL_PORTAL_URL;
                        if (portalUrl) window.location.href = portalUrl;
                        else window.location.href = '/';
                    }}
                >
                    <LayoutGrid className="size-4" aria-hidden="true" />
                    <span>Tất cả ứng dụng</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem variant="destructive" onClick={handleLogout} className="cursor-pointer">
                    <LogOut className="size-4" aria-hidden="true" />
                    <span>Đăng xuất</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export default MyAvatar;
