import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Stack from '@mui/material/Stack';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import Header from '../../component/LayoutComponent/Header';
import Sidebar from '../../component/LayoutComponent/Sidebar';
import LoadingPage from '../../component/SharedComponent/LoadingPage';
import { useSelector, useDispatch } from 'react-redux';
import { setActiveSideBar, setIsOpen } from '../../redux/slice/sidebarSlice';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';

function DefaultLayout({ children }: { children: React.ReactNode }) {
    const dispatch = useDispatch();
    const location = useLocation();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const segments = location.pathname.split('/');
    const targetSegment = segments[1] || '';

    const isOpen = useSelector((state: any) => state.sidebar?.isOpen);
    const userInfo = useSelector((state: any) => state.user?.userInfo);

    useEffect(() => {
        if (isMobile) {
            dispatch(setIsOpen(false));
        }
    }, [isMobile, dispatch]);

    useEffect(() => {
        dispatch(setActiveSideBar(`/${targetSegment}`));
    }, [targetSegment, dispatch]);

    const handleSidebarClose = () => {
        if (isMobile) {
            dispatch(setIsOpen(false));
        }
    };

    const handleSidebarToggle = () => {
        dispatch(setIsOpen(!isOpen));
    };

    if (!userInfo || !userInfo.name) {
        return <LoadingPage />;
    }

    const headerHeight = '64px';
    const desktopSidebarWidthOpen = '268px';
    const desktopSidebarWidthClosed = '76px';
    const mobileDrawerWidth = '280px';

    const sidebarContent = <Sidebar />;

    return (
        <Stack sx={{ height: '100vh', overflow: 'hidden', bgcolor: '#F1F5F9' }}>
            <Header onMenuButtonClick={handleSidebarToggle} />

            <Box
                sx={{
                    display: 'flex',
                    height: `calc(100vh - ${headerHeight})`,
                    overflow: 'hidden',
                }}
            >
                {/* === Sidebar Section === */}
                {isMobile ? (
                    <Drawer
                        variant="temporary"
                        open={isOpen}
                        onClose={handleSidebarClose}
                        ModalProps={{
                            keepMounted: true,
                        }}
                        sx={{
                            '& .MuiDrawer-paper': {
                                boxSizing: 'border-box',
                                width: isOpen ? '85vw' : mobileDrawerWidth,
                                maxWidth: 300,
                                borderRight: '1px solid #E2E8F0',
                            },
                        }}
                    >
                        {sidebarContent}
                    </Drawer>
                ) : (
                    <Box
                        component="aside"
                        sx={{
                            width: isOpen ? desktopSidebarWidthOpen : desktopSidebarWidthClosed,
                            flexShrink: 0,
                            height: '100%',
                            borderRight: '1px solid #E2E8F0',
                            bgcolor: '#FFFFFF',
                            transition: theme.transitions.create('width', {
                                easing: theme.transitions.easing.easeInOut,
                                duration: 220,
                            }),
                            overflowY: 'auto',
                            overflowX: 'hidden',
                            boxShadow: '1px 0 3px rgba(15, 23, 42, 0.02)',
                            zIndex: 2,
                        }}
                    >
                        {sidebarContent}
                    </Box>
                )}

                {/* === Main Content Section === */}
                <Box
                    component="main"
                    sx={{
                        display: isMobile && isOpen ? 'none' : 'block',
                        flexGrow: 1,
                        height: '100%',
                        overflowY: 'auto',
                        p: { xs: 1, sm: 1.5 },
                        backgroundColor: '#F1F5F9',
                    }}
                >
                    {children}
                </Box>
            </Box>
        </Stack>
    );
}

export default DefaultLayout;
