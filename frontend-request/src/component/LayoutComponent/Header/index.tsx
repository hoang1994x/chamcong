import AppBar from '@mui/material/AppBar';
import { Box, Toolbar, Typography, Chip, Stack } from '@mui/material';
import Avatar from '../../SharedComponent/Avatar';
import Notification from '../../SharedComponent/Notification';
import { logo } from '../../../assets/images';
import { Link } from 'react-router-dom';
import Search from '../../SharedComponent/Search';
import { useSelector, useDispatch } from 'react-redux';
import { setIsOpen } from '../../../redux/slice/sidebarSlice';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import MenuIcon from '@mui/icons-material/Menu';
import IconButton from '@mui/material/IconButton';

function Header({ onMenuButtonClick }: { onMenuButtonClick?: () => void } = {}) {
    const isSidebarOpen = useSelector((state: any) => state.sidebar?.isOpen);
    const dispatch = useDispatch();

    function handleMenuClick() {
        if (onMenuButtonClick) {
            onMenuButtonClick();
        } else {
            dispatch(setIsOpen(!isSidebarOpen));
        }
    }

    return (
        <AppBar
            position="static"
            elevation={0}
            sx={{
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                backdropFilter: 'blur(12px)',
                borderBottom: '1px solid #E2E8F0',
                height: '64px',
                color: '#0F172A',
                zIndex: 10,
            }}
        >
            <Toolbar sx={{ minHeight: '64px !important', height: 64, px: { xs: 1.5, sm: 2.5 }, gap: 1 }}>
                <IconButton
                    onClick={handleMenuClick}
                    size="medium"
                    aria-label="Đóng mở thanh điều hướng"
                    sx={{
                        color: '#334155',
                        borderRadius: 2,
                        p: 1,
                        '&:hover': {
                            backgroundColor: '#F1F5F9',
                            color: '#2563EB',
                        },
                    }}
                >
                    {isSidebarOpen ? <MenuOpenIcon sx={{ fontSize: 22 }} /> : <MenuIcon sx={{ fontSize: 22 }} />}
                </IconButton>

                <Link
                    to="/"
                    style={{
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        textDecoration: 'none',
                        paddingLeft: 4,
                        gap: 10,
                    }}
                >
                    <img
                        src={logo}
                        alt="DK Pharma Logo"
                        style={{
                            display: 'block',
                            maxHeight: 36,
                            width: 'auto',
                        }}
                    />
                    <Stack
                        direction="row"
                        alignItems="center"
                        spacing={1}
                        sx={{ display: { xs: 'none', md: 'flex' } }}
                    >
                        <Typography
                            sx={{
                                fontWeight: 800,
                                fontSize: '1.75rem',
                                letterSpacing: '-0.02em',
                                background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            DK REQUEST
                        </Typography>
                        <Chip
                            label="Enterprise"
                            size="small"
                            sx={{
                                height: 20,
                                fontSize: '1.05rem',
                                fontWeight: 700,
                                bgcolor: '#EFF6FF',
                                color: '#2563EB',
                                border: '1px solid #BFDBFE',
                            }}
                        />
                    </Stack>
                </Link>

                {/* Spacer */}
                <Box flexGrow={1} />

                {/* Search Input */}
                <Box sx={{ display: { xs: 'none', sm: 'block' }, flex: { sm: '0 1 260px', md: '0 1 360px' } }}>
                    <Search />
                </Box>

                {/* Notification & User Profile */}
                <Stack direction="row" alignItems="center" spacing={1}>
                    <Notification />
                    <Box sx={{ pl: 0.5 }}>
                        <Avatar />
                    </Box>
                </Stack>
            </Toolbar>
        </AppBar>
    );
}

export default Header;
