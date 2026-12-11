import { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    ArrowLeftRight,
    BarChart3,
    Briefcase,
    CalendarOff,
    ChevronDown,
    ChevronUp,
    CirclePlus,
    ClipboardList,
    CreditCard,
    DoorOpen,
    FolderKanban,
    FolderOpen,
    GraduationCap,
    LogOut,
    MessageSquare,
    ShieldCheck,
    ShoppingBag,
    Star,
    Truck,
    UserCheck,
    UserPlus,
    Wrench,
    type LucideIcon,
} from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { fetchDepartments } from '../../../redux/slice/departmentSlice';
import { setActiveSideBar, setIsOpen } from '../../../redux/slice/sidebarSlice';
import { hasPermission } from '../../../utils/rbac';
import { REQUEST_TYPE_CODES, getRequestTypeByPath } from '../../../constants/requestTypes.constants';

const getRequestTypesForDepartment = (dept: any) => {
    return Array.isArray(dept?.requestTypes) ? dept.requestTypes : [];
};

const REQUEST_TYPE_ICONS_BY_ID: Record<number, LucideIcon> = {
    [REQUEST_TYPE_CODES.PAYMENT]: CreditCard,
    [REQUEST_TYPE_CODES.ADVANCE_MONEY]: CirclePlus,
    [REQUEST_TYPE_CODES.LEAVE]: CalendarOff,
    [REQUEST_TYPE_CODES.OVERTIME]: Briefcase,
    [REQUEST_TYPE_CODES.TASK_CONFIRM]: ClipboardList,
    [REQUEST_TYPE_CODES.STATIONERY]: ShoppingBag,
    [REQUEST_TYPE_CODES.OFFICE_EQUIPMENT]: ShoppingBag,
    [REQUEST_TYPE_CODES.RECRUITMENT]: UserPlus,
    [REQUEST_TYPE_CODES.MEETING_ROOM]: DoorOpen,
    [REQUEST_TYPE_CODES.EXPRESS_DELIVERY]: Truck,
    [REQUEST_TYPE_CODES.EQUIPMENT_REPAIR]: Wrench,
    [REQUEST_TYPE_CODES.OFFICE_DOCUMENT]: FolderKanban,
    [REQUEST_TYPE_CODES.TRAINING]: GraduationCap,
    [REQUEST_TYPE_CODES.PROMOTION]: UserCheck,
    [REQUEST_TYPE_CODES.TRANSFER]: ArrowLeftRight,
    [REQUEST_TYPE_CODES.RESIGNATION]: LogOut,
    [REQUEST_TYPE_CODES.BUSINESS_PAYMENT]: CreditCard,
    [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY]: CirclePlus,
};

const REQUEST_TYPE_ICONS_BY_NAME: Record<string, LucideIcon> = {
    'Đề nghị thanh toán': CreditCard,
    'Đề nghị tạm ứng': CirclePlus,
    'Đề nghị xin nghỉ': CalendarOff,
    'Đề nghị đăng ký làm thêm': Briefcase,
    'Đề nghị xác nhận công việc': ClipboardList,
    'Đề nghị cung ứng VPP': ShoppingBag,
    'Đề nghị cung ứng thiết bị văn phòng': ShoppingBag,
    'Đề nghị cung ứng BHLĐ': ShoppingBag,
    'Đề nghị đào tạo': GraduationCap,
    'Đề nghị tuyển dụng': UserPlus,
    'Đề nghị đánh giá NL': BarChart3,
    'Yêu cầu chuẩn bị phòng họp': DoorOpen,
    'Đề nghị chuyển phát nhanh': Truck,
    'Đề nghị sửa chữa thiết bị văn phòng': Wrench,
    'Công tác văn thư': FolderKanban,
    'Đề nghị bổ nhiệm': UserCheck,
    'Đề nghị thuyên chuyển': ArrowLeftRight,
    'Đơn xin thôi việc': LogOut,
};

const getRequestIcon = (requestTypeOrName: any, fallbackDescription?: string) => {
    let typeId: number | null = null;
    let name = '';
    let description = '';

    if (requestTypeOrName && typeof requestTypeOrName === 'object') {
        typeId = Number(requestTypeOrName.requestTypeId || requestTypeOrName.id);
        name = requestTypeOrName.requestTypeName || requestTypeOrName.name || '';
        description = requestTypeOrName.description || fallbackDescription || name;
        if (!typeId && requestTypeOrName.requestTypePath) {
            const meta = getRequestTypeByPath(requestTypeOrName.requestTypePath);
            if (meta) typeId = meta.id;
        }
    } else {
        name = String(requestTypeOrName || '');
        description = fallbackDescription || name;
    }

    const IconComponent =
        (typeId && REQUEST_TYPE_ICONS_BY_ID[typeId]) ||
        REQUEST_TYPE_ICONS_BY_NAME[name] ||
        ClipboardList;

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <span className="inline-flex items-center justify-center">
                    <IconComponent className="size-[18px] shrink-0" aria-hidden="true" />
                </span>
            </TooltipTrigger>
            <TooltipContent side="right">
                {description || name}
            </TooltipContent>
        </Tooltip>
    );
};

function SidebarTooltip({
    label,
    enabled,
    children,
}: {
    label: string;
    enabled: boolean;
    children: React.ReactNode;
}) {
    if (!enabled) return <>{children}</>;
    return (
        <Tooltip>
            <TooltipTrigger asChild>{children}</TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
        </Tooltip>
    );
}

export default function Sidebar() {
    const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 600px)').matches);
    const dispatch = useDispatch();
    const navigator = useNavigate();
    const location = useLocation();
    const activeSidebarFromStore = useSelector((state: any) => state.sidebar?.activeSidebar);

    useEffect(() => {
        const media = window.matchMedia('(max-width: 600px)');
        const onChange = () => setIsMobile(media.matches);
        media.addEventListener('change', onChange);
        onChange();
        return () => media.removeEventListener('change', onChange);
    }, []);

    const normalizePath = (p?: string) => {
        if (!p) return '/';
        const trimmed = p.trim();
        if (trimmed === '' || trimmed === '/') return '/';
        return `/${trimmed.replace(/^\/+|\/+$/g, '').toLowerCase()}`;
    };

    const currentSegment = location.pathname.split('/')[1] || '';
    const activeSidebar = normalizePath(currentSegment ? `/${currentSegment}` : activeSidebarFromStore || '/');

    const [activeCollapse, setActiveCollapse] = useState<string[]>(() => {
        try {
            const saved = localStorage.getItem('activeCollapse');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });

    const departments = useSelector((state: any) => state.department?.departments || []);
    const isOpen = useSelector((state: any) => state.sidebar?.isOpen);
    const userInfo = useSelector((state: any) => state.user?.userInfo || {});

    const canAccessSettings =
        hasPermission(userInfo, 'rbac:view') ||
        (Array.isArray(userInfo?.roles) && (userInfo.roles.includes('ADMIN') || userInfo.roles.includes('BGD'))) ||
        (userInfo?.position &&
            ['CEO', 'TP', 'Trưởng phòng', 'Phó Giám đốc', 'Giám đốc'].some((p) => userInfo.position.includes(p)));

    const switchActiveSidebar = (path: string) => {
        if (path.startsWith('http')) {
            window.open(path, '_blank');
        } else {
            const targetPath = path.startsWith('/') ? path : `/${path}`;
            dispatch(setActiveSideBar(normalizePath(targetPath)));
            navigator(targetPath);
        }

        if (isMobile) {
            dispatch(setIsOpen(false));
        }
    };

    const handleFeedbackClick = () => {
        const feedbackUrl = process.env.REACT_APP_FEEDBACK_URL;
        if (feedbackUrl) {
            window.open(feedbackUrl, '_blank');
        } else {
            console.warn('[Feedback] REACT_APP_FEEDBACK_URL is not configured.');
        }

        if (isMobile) {
            dispatch(setIsOpen(false));
        }
    };

    useEffect(() => {
        dispatch(fetchDepartments() as any);
    }, [dispatch]);

    // Tự động mở rộng (expand) phòng ban chứa loại đề nghị đang được chọn
    useEffect(() => {
        if (!Array.isArray(departments) || departments.length === 0 || activeSidebar === '/') return;
        const activeDept = departments.find((dept: any) =>
            getRequestTypesForDepartment(dept).some(
                (rt: any) => normalizePath(rt.requestTypePath) === activeSidebar,
            ),
        );
        if (activeDept?.departmentName) {
            setActiveCollapse((prev) => {
                if (prev.includes(activeDept.departmentName)) return prev;
                const next = [...prev, activeDept.departmentName];
                localStorage.setItem('activeCollapse', JSON.stringify(next));
                return next;
            });
        }
    }, [activeSidebar, departments]);

    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
        const buttonId = event.currentTarget.id;

        setActiveCollapse((prevCollapse) => {
            const newCollapse = prevCollapse.includes(buttonId)
                ? prevCollapse.filter((item) => item !== buttonId)
                : [...prevCollapse, buttonId];

            localStorage.setItem('activeCollapse', JSON.stringify(newCollapse));
            return newCollapse;
        });
    };

    const getNavItemClass = (isActive: boolean, isChild = false) =>
        cn(
            'mx-2 my-0.5 flex w-[calc(100%-16px)] cursor-pointer items-center rounded-[10px] py-2 text-left transition-colors duration-150',
            isOpen ? (isChild ? 'ml-5 w-[calc(100%-28px)] px-3' : 'px-3') : 'justify-center px-3',
            isActive
                ? 'bg-accent text-accent-foreground hover:bg-accent/80'
                : 'text-foreground/80 hover:bg-muted hover:text-foreground',
        );

    const getIconClass = (isActive: boolean) =>
        cn(
            'flex shrink-0 items-center justify-center',
            isOpen ? 'mr-2.5 w-6' : 'mr-0',
            isActive ? 'text-primary' : 'text-muted-foreground',
        );

    return (
        <div className="flex h-full w-full flex-col overflow-x-hidden overflow-y-auto bg-card pt-2">
            <nav aria-label="Điều hướng chính" className="flex flex-col">
                {/* Menu Quan trọng / Tất cả đề xuất */}
                <SidebarTooltip label="Tất cả đề nghị (Quan trọng)" enabled={!isOpen}>
                    <button
                        type="button"
                        id="Quan trọng"
                        className={getNavItemClass(activeSidebar === '/')}
                        onClick={() => switchActiveSidebar('/')}
                    >
                        <span className={getIconClass(activeSidebar === '/')}>
                            <Star
                                className={cn(
                                    'size-5',
                                    activeSidebar === '/' ? 'fill-primary text-primary' : 'fill-amber-400 text-amber-500',
                                )}
                                aria-hidden="true"
                            />
                        </span>
                        {isOpen && (
                            <span
                                className={cn(
                                    'truncate text-sm',
                                    activeSidebar === '/' ? 'font-bold text-accent-foreground' : 'font-medium text-foreground/80',
                                )}
                            >
                                Tất cả đề nghị
                            </span>
                        )}
                    </button>
                </SidebarTooltip>

                <div className="mx-3 my-2">
                    <Separator />
                </div>

                {isOpen && (
                    <span className="block px-5 py-1 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        Phòng ban & Nghiệp vụ
                    </span>
                )}

                {/* Render động các phòng ban có nghiệp vụ đề nghị */}
                {departments
                    .filter((dept: any) => getRequestTypesForDepartment(dept).length > 0)
                    .map((dept: any) => {
                        const isDeptExpanded = activeCollapse?.includes(dept.departmentName);
                        const deptRequestTypes = getRequestTypesForDepartment(dept);
                        const hasActiveChild = deptRequestTypes.some(
                            (rt: any) => activeSidebar === normalizePath(rt.requestTypePath),
                        );

                        return (
                            <div key={dept.departmentName}>
                                <SidebarTooltip label={dept.departmentName} enabled={!isOpen}>
                                    <button
                                        type="button"
                                        id={dept.departmentName}
                                        aria-expanded={isDeptExpanded}
                                        onClick={handleClick}
                                        className={getNavItemClass(hasActiveChild && !isDeptExpanded)}
                                    >
                                        <span className={getIconClass(hasActiveChild)}>
                                            <FolderOpen className="size-5" aria-hidden="true" />
                                        </span>
                                        {isOpen && (
                                            <>
                                                <span
                                                    className={cn(
                                                        'flex-1 truncate text-sm',
                                                        hasActiveChild ? 'font-bold text-accent-foreground' : 'font-semibold text-foreground',
                                                    )}
                                                >
                                                    {dept.departmentName}
                                                </span>
                                                {isDeptExpanded ? (
                                                    <ChevronUp className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                                ) : (
                                                    <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                                )}
                                            </>
                                        )}
                                    </button>
                                </SidebarTooltip>

                                {isDeptExpanded && (
                                    <div
                                        className={cn(
                                            'relative flex flex-col',
                                            isOpen && 'before:absolute before:top-1 before:bottom-1 before:left-[26px] before:w-[1.5px] before:bg-border',
                                        )}
                                    >
                                        {deptRequestTypes.map((requestType: any) => {
                                            const isActive = activeSidebar === normalizePath(requestType.requestTypePath);
                                            return (
                                                <button
                                                    type="button"
                                                    key={requestType.requestTypeName}
                                                    className={getNavItemClass(isActive, true)}
                                                    onClick={() => switchActiveSidebar(requestType.requestTypePath)}
                                                >
                                                    <span className={getIconClass(isActive)}>
                                                        {getRequestIcon(requestType)}
                                                    </span>
                                                    {isOpen && (
                                                        <span
                                                            className={cn(
                                                                'truncate text-[13.5px]',
                                                                isActive ? 'font-bold text-accent-foreground' : 'font-medium text-foreground/80',
                                                            )}
                                                        >
                                                            {requestType.requestTypeName}
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })}

                <div className="mx-3 my-2.5">
                    <Separator />
                </div>

                {isOpen && (
                    <span className="block px-5 py-1 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        Quản trị & Hỗ trợ
                    </span>
                )}

                {/* Menu Cài đặt & Phân quyền Hệ thống */}
                {canAccessSettings && (
                    <SidebarTooltip label="Cài đặt hệ thống" enabled={!isOpen}>
                        <button
                            type="button"
                            id="Cài đặt hệ thống"
                            className={getNavItemClass(activeSidebar === '/settings')}
                            onClick={() => switchActiveSidebar('/settings')}
                        >
                            <span className={getIconClass(activeSidebar === '/settings')}>
                                <ShieldCheck className="size-5" aria-hidden="true" />
                            </span>
                            {isOpen && (
                                <span
                                    className={cn(
                                        'truncate text-sm',
                                        activeSidebar === '/settings' ? 'font-bold text-accent-foreground' : 'font-medium text-foreground/80',
                                    )}
                                >
                                    Cài đặt hệ thống
                                </span>
                            )}
                        </button>
                    </SidebarTooltip>
                )}

                {/* Menu Góp ý */}
                <SidebarTooltip label="Đóng góp ý kiến" enabled={!isOpen}>
                    <button
                        type="button"
                        id="Góp ý"
                        className={getNavItemClass(false)}
                        onClick={handleFeedbackClick}
                    >
                        <span className={getIconClass(false)}>
                            <MessageSquare className="size-5" aria-hidden="true" />
                        </span>
                        {isOpen && (
                            <span className="truncate text-sm font-medium text-foreground/80">
                                Đóng góp ý kiến
                            </span>
                        )}
                    </button>
                </SidebarTooltip>
            </nav>

            <div className="flex-1" />

            <div className="border-t border-border bg-muted py-2.5 text-center text-[11px] font-semibold tracking-wide text-muted-foreground">
                {isOpen ? 'DK Request • v2.0 Prisma' : 'v2.0'}
            </div>
        </div>
    );
}
