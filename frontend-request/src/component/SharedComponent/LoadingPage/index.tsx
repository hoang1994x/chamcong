import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CircularProgress from '@mui/material/CircularProgress';

const LoadingPage = () => {
    return (
        <Stack
            spacing={1.5}
            sx={{
                width: '100%',
                minHeight: '320px',
                height: '100%',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: 'transparent',
            }}
        >
            <CircularProgress size={42} thickness={4} sx={{ color: '#2563EB' }} />
            <Typography sx={{ fontSize: '1.3rem', fontWeight: 600, color: '#64748B' }}>
                Đang tải dữ liệu...
            </Typography>
        </Stack>
    );
};

export default LoadingPage;
