import { Divider, List, Stack, Typography, Box, Tooltip, Collapse } from '@mui/material';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { useSelector, useDispatch } from 'react-redux';
import { fetchDepartments } from '../../../redux/slice/departmentSlice';
import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import PaymentIcon from '@mui/icons-material/Payment';
import TimeToLeaveIcon from '@mui/icons-material/TimeToLeave';
import WorkIcon from '@mui/icons-material/Work';
import AssignmentIcon from '@mui/icons-material/Assignment';
import LocalMallIcon from '@mui/icons-material/LocalMall';
import SchoolIcon from '@mui/icons-material/School';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import AssessmentIcon from '@mui/icons-material/Assessment';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import FeedbackOutlinedIcon from '@mui/icons-material/FeedbackOutlined';
import useMediaQuery from '@mui/material/useMediaQuery';
import { setActiveSideBar, setIsOpen } from '../../../redux/slice/sidebarSlice';
import MeetingRoomIcon from '@mui/icons-material/MeetingRoom';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import BuildIcon from '@mui/icons-material/Build';
import FolderSharedIcon from '@mui/icons-material/FolderShared';
import AssignmentIndIcon from '@mui/icons-material/AssignmentInd';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import { hasPermission } from '../../../utils/rbac';
import { REQUEST_TYPE_CODES, getRequestTypeByPath } from '../../../constants/requestTypes.constants';

const getRequestTypesForDepartment = (dept: any) => {
    return Array.isArray(dept?.requestTypes) ? dept.requestTypes : [];
};

const REQUEST_TYPE_ICONS_BY_ID: Record<number, any> = {
    [REQUEST_TYPE_CODES.PAYMENT]: PaymentIcon,
    [REQUEST_TYPE_CODES.ADVANCE_MONEY]: AddCircleOutlineIcon,
    [REQUEST_TYPE_CODES.LEAVE]: TimeToLeaveIcon,
    [REQUEST_TYPE_CODES.OVERTIME]: WorkIcon,
    [REQUEST_TYPE_CODES.TASK_CONFIRM]: AssignmentIcon,
    [REQUEST_TYPE_CODES.STATIONERY]: LocalMallIcon,
    [REQUEST_TYPE_CODES.OFFICE_EQUIPMENT]: LocalMallIcon,
    [REQUEST_TYPE_CODES.RECRUITMENT]: GroupAddIcon,
    [REQUEST_TYPE_CODES.MEETING_ROOM]: MeetingRoomIcon,
    [REQUEST_TYPE_CODES.EXPRESS_DELIVERY]: LocalShippingIcon,
    [REQUEST_TYPE_CODES.EQUIPMENT_REPAIR]: BuildIcon,
    [REQUEST_TYPE_CODES.OFFICE_DOCUMENT]: FolderSharedIcon,
    [REQUEST_TYPE_CODES.TRAINING]: SchoolIcon,
    [REQUEST_TYPE_CODES.PROMOTION]: AssignmentIndIcon,
    [REQUEST_TYPE_CODES.TRANSFER]: SwapHorizIcon,
    [REQUEST_TYPE_CODES.RESIGNATION]: ExitToAppIcon,
    [REQUEST_TYPE_CODES.BUSINESS_PAYMENT]: PaymentIcon,
    [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY]: AddCircleOutlineIcon,
};

const REQUEST_TYPE_ICONS_BY_NAME: Record<string, any> = {
    'Đề nghị thanh toán': PaymentIcon,
    'Đề nghị tạm ứng': AddCircleOutlineIcon,
    'Đề nghị xin nghỉ': TimeToLeaveIcon,
    'Đề nghị đăng ký làm thêm': WorkIcon,
    'Đề nghị xác nhận công việc': AssignmentIcon,
    'Đề nghị cung ứng VPP': LocalMallIcon,
    'Đề nghị cung ứng thiết bị văn phòng': LocalMallIcon,
    'Đề nghị cung ứng BHLĐ': LocalMallIcon,
    'Đề nghị đào tạo': SchoolIcon,
    'Đề nghị tuyển dụng': GroupAddIcon,
    'Đề nghị đánh giá NL': AssessmentIcon,
    'Yêu cầu chuẩn bị phòng họp': MeetingRoomIcon,
    'Đề nghị chuyển phát nhanh': LocalShippingIcon,
    'Đề nghị sửa chữa thiết bị văn phòng': BuildIcon,
    'Công tác văn thư': FolderSharedIcon,
    'Đề nghị bổ nhiệm': AssignmentIndIcon,
    'Đề nghị thuyên chuyển': SwapHorizIcon,
    'Đơn xin thôi việc': ExitToAppIcon,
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
        AssignmentIcon;

    return (
        <Tooltip
            title={description || name}
            arrow
            placement="right"
            slotProps={{
                tooltip: {
                    sx: { fontSize: '1.2rem', padding: '6px 12px', borderRadius: 1.5 },
                },
            }}
            disableInteractive={true}
        >
            <IconComponent sx={{ fontSize: 19 }} />
        </Tooltip>
    );
};

export default function Sidebar() {
    const isMobile = useMediaQuery('(max-width:600px)');
    const dispatch = useDispatch();
    const navigator = useNavigate();
    const location = useLocation();
    const activeSidebarFromStore = useSelector((state: any) => state.sidebar?.activeSidebar);

    const normalizePath = (p?: string) => {
        if (!p) return '/';
        const trimmed = p.trim();
        if (trimmed === '' || trimmed === '/') return '/';
        return `/${trimmed.replace(/^\/+|\/+$/g, '').toLowerCase()}`;
    };

    const currentSegment = location.pathname.split('/')[1] || '';
    const activeSidebar = normalizePath(currentSegment ? `/${currentSegment}` : activeSidebarFromStore || '/');

    const [activeCollapse, setActiveCollapse] = useState<string[]>(() => {
        const saved = localStorage.getItem('activeCollapse');
        return saved ? JSON.parse(saved) : [];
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

    const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
        const buttonId = event.currentTarget.id;

        setActiveCollapse((prevCollapse) => {
            const newCollapse = prevCollapse.includes(buttonId)
                ? prevCollapse.filter((item) => item !== buttonId)
                : [...prevCollapse, buttonId];

            localStorage.setItem('activeCollapse', JSON.stringify(newCollapse));
            return newCollapse;
        });
    };

    const getNavItemSx = (isActive: boolean, isChild = false) => ({
        mx: 1,
        my: 0.3,
        px: isOpen ? (isChild ? 2.5 : 1.5) : 1.5,
        py: 0.9,
        borderRadius: '10px',
        justifyContent: isOpen ? 'initial' : 'center',
        backgroundColor: isActive ? '#EFF6FF' : 'transparent',
        color: isActive ? '#2563EB' : '#334155',
        transition: 'all 0.16s ease',
        '&:hover': {
            backgroundColor: isActive ? '#DBEAFE' : '#F8FAFC',
            color: isActive ? '#1D4ED8' : '#0F172A',
        },
    });

    const getIconSx = (isActive: boolean) => ({
        minWidth: isOpen ? 34 : 'auto',
        mr: isOpen ? 0.5 : 0,
        justifyContent: 'center',
        color: isActive ? '#2563EB' : '#64748B',
    });

    const getTextProps = (isActive: boolean) => ({
        sx: {
            fontSize: '1.35rem',
            fontWeight: isActive ? 700 : 500,
            color: isActive ? '#1D4ED8' : '#334155',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
        },
    });

    return (
        <Stack
            sx={{
                width: '100%',
                height: '100%',
                backgroundColor: '#FFFFFF',
                overflowY: 'auto',
                overflowX: 'hidden',
                pt: 1,
            }}
        >
            <List disablePadding>
                {/* Menu Quan trọng / Tất cả đề xuất */}
                <Tooltip title={!isOpen ? 'Tất cả đề nghị (Quan trọng)' : ''} placement="right" arrow>
                    <ListItemButton
                        id="Quan trọng"
                        sx={getNavItemSx(activeSidebar === '/')}
                        onClick={() => switchActiveSidebar('/')}
                    >
                        <ListItemIcon sx={getIconSx(activeSidebar === '/')}>
                            <StarRoundedIcon sx={{ fontSize: 22, color: activeSidebar === '/' ? '#2563EB' : '#F59E0B' }} />
                        </ListItemIcon>
                        {isOpen && (
                            <ListItemText
                                primary="Tất cả đề nghị"
                                primaryTypographyProps={getTextProps(activeSidebar === '/')}
                            />
                        )}
                    </ListItemButton>
                </Tooltip>

                <Divider sx={{ my: 1, mx: 1.5, borderColor: '#F1F5F9' }} />

                {isOpen && (
                    <Typography
                        variant="caption"
                        sx={{
                            px: 2.5,
                            py: 0.5,
                            display: 'block',
                            fontWeight: 700,
                            fontSize: '1.05rem',
                            color: '#94A3B8',
                            textTransform: 'uppercase',
                            letterSpacing: '0.06em',
                        }}
                    >
                        Phòng ban & Nghiệp vụ
                    </Typography>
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
                        <Box key={dept.departmentName}>
                            <Tooltip title={!isOpen ? dept.departmentName : ''} placement="right" arrow>
                                <ListItemButton
                                    id={dept.departmentName}
                                    onClick={handleClick}
                                    sx={getNavItemSx(hasActiveChild && !isDeptExpanded)}
                                >
                                    <ListItemIcon sx={getIconSx(hasActiveChild)}>
                                        <FolderOpenOutlinedIcon sx={{ fontSize: 20 }} />
                                    </ListItemIcon>
                                    {isOpen && (
                                        <>
                                            <ListItemText
                                                primary={dept.departmentName}
                                                primaryTypographyProps={{
                                                    sx: {
                                                        fontSize: '1.35rem',
                                                        fontWeight: hasActiveChild ? 700 : 600,
                                                        color: hasActiveChild ? '#1D4ED8' : '#1E293B',
                                                    },
                                                }}
                                            />
                                            {isDeptExpanded ? (
                                                <ExpandLess sx={{ fontSize: 18, color: '#94A3B8' }} />
                                            ) : (
                                                <ExpandMore sx={{ fontSize: 18, color: '#94A3B8' }} />
                                            )}
                                        </>
                                    )}
                                </ListItemButton>
                            </Tooltip>

                            <Collapse in={isDeptExpanded} timeout="auto" unmountOnExit>
                                <List
                                    component="div"
                                    disablePadding
                                    sx={{
                                        position: 'relative',
                                        ...(isOpen
                                            ? {
                                                  '&::before': {
                                                      content: '""',
                                                      position: 'absolute',
                                                      left: '26px',
                                                      top: 4,
                                                      bottom: 4,
                                                      width: '1.5px',
                                                      backgroundColor: '#E2E8F0',
                                                  },
                                              }
                                            : {}),
                                    }}
                                >
                                    {deptRequestTypes.map((requestType: any) => {
                                        const isActive = activeSidebar === normalizePath(requestType.requestTypePath);
                                        return (
                                            <ListItemButton
                                                key={requestType.requestTypeName}
                                                sx={{
                                                    ...getNavItemSx(isActive, true),
                                                    ...(isOpen ? { ml: 2.5, mr: 1, pl: 1.5 } : {}),
                                                }}
                                                onClick={() => switchActiveSidebar(requestType.requestTypePath)}
                                            >
                                                <ListItemIcon sx={getIconSx(isActive)}>
                                                    {getRequestIcon(requestType)}
                                                </ListItemIcon>
                                                {isOpen && (
                                                    <ListItemText
                                                        primary={requestType.requestTypeName}
                                                        primaryTypographyProps={getTextProps(isActive)}
                                                    />
                                                )}
                                            </ListItemButton>
                                        );
                                    })}
                                </List>
                            </Collapse>
                        </Box>
                    );
                })}

                <Divider sx={{ my: 1.5, mx: 1.5, borderColor: '#F1F5F9' }} />

                {isOpen && (
                    <Typography
                        variant="caption"
                        sx={{
                            px: 2.5,
                            py: 0.5,
                            display: 'block',
                            fontWeight: 700,
                            fontSize: '1.05rem',
                            color: '#94A3B8',
                            textTransform: 'uppercase',
                            letterSpacing: '0.06em',
                        }}
                    >
                        Quản trị & Hỗ trợ
                    </Typography>
                )}

                {/* Menu Cài đặt & Phân quyền Hệ thống */}
                {canAccessSettings && (
                    <Tooltip title={!isOpen ? 'Cài đặt hệ thống' : ''} placement="right" arrow>
                        <ListItemButton
                            id="Cài đặt hệ thống"
                            sx={getNavItemSx(activeSidebar === '/settings')}
                            onClick={() => switchActiveSidebar('/settings')}
                        >
                            <ListItemIcon sx={getIconSx(activeSidebar === '/settings')}>
                                <AdminPanelSettingsIcon sx={{ fontSize: 20 }} />
                            </ListItemIcon>
                            {isOpen && (
                                <ListItemText
                                    primary="Cài đặt hệ thống"
                                    primaryTypographyProps={getTextProps(activeSidebar === '/settings')}
                                />
                            )}
                        </ListItemButton>
                    </Tooltip>
                )}

                {/* Menu Góp ý */}
                <Tooltip title={!isOpen ? 'Đóng góp ý kiến' : ''} placement="right" arrow>
                    <ListItemButton
                        id="Góp ý"
                        sx={getNavItemSx(false)}
                        onClick={handleFeedbackClick}
                    >
                        <ListItemIcon sx={getIconSx(false)}>
                            <FeedbackOutlinedIcon sx={{ fontSize: 20 }} />
                        </ListItemIcon>
                        {isOpen && (
                            <ListItemText
                                primary="Đóng góp ý kiến"
                                primaryTypographyProps={getTextProps(false)}
                            />
                        )}
                    </ListItemButton>
                </Tooltip>
            </List>

            <Box flexGrow={1} />

            <Box
                sx={{
                    textAlign: 'center',
                    fontSize: '1.1rem',
                    fontWeight: 600,
                    color: '#94A3B8',
                    py: 1.2,
                    borderTop: '1px solid #F1F5F9',
                    background: '#F8FAFC',
                    letterSpacing: 0.5,
                }}
            >
                {isOpen ? 'DK Request • v2.0 Prisma' : 'v2.0'}
            </Box>
        </Stack>
    );
}
