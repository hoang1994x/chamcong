import Stack from '@mui/material/Stack';
import Box from '@mui/material/Box';
import Header from '../../component/LayoutComponent/Header';
import LoadingPage from '../../component/SharedComponent/LoadingPage';
import { useSelector } from 'react-redux';

function HeaderOnlyLayout({ children }: { children: React.ReactNode }) {
    const userInfo = useSelector((state: any) => state.user?.userInfo || {});

    if (userInfo.name === '') {
        return <LoadingPage />;
    }
    return (
        <Stack sx={{ height: '100vh', bgcolor: '#F1F5F9', overflow: 'hidden' }}>
            <Header />
            <Box sx={{ flex: 1, height: 'calc(100vh - 64px)', overflowY: 'auto' }}>{children}</Box>
        </Stack>
    );
}

export default HeaderOnlyLayout;
