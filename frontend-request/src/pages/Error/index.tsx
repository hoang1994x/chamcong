import Box from '@mui/material/Box';
import { error, logo } from '../../assets/images';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import KeyboardReturnIcon from '@mui/icons-material/KeyboardReturn';

function Error() {
    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: '#F8FAFC',
                p: 3,
            }}
        >
            <Paper
                elevation={0}
                sx={{
                    p: { xs: 4, md: 6 },
                    borderRadius: 4,
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 20px 40px rgba(15, 23, 42, 0.06)',
                    maxWidth: 760,
                    width: '100%',
                }}
            >
                <Stack
                    direction={{ xs: 'column-reverse', md: 'row' }}
                    spacing={4}
                    alignItems="center"
                    justifyContent="space-between"
                >
                    <Stack spacing={2} sx={{ textAlign: { xs: 'center', md: 'left' } }}>
                        <Box sx={{ display: 'flex', justifyContent: { xs: 'center', md: 'flex-start' } }}>
                            <img src={logo} alt="DK Pharma Logo" style={{ width: 150, height: 'auto' }} />
                        </Box>
                        <Typography
                            variant="h3"
                            sx={{
                                fontWeight: 800,
                                fontSize: '3.6rem',
                                color: '#2563EB',
                                letterSpacing: '-0.02em',
                            }}
                        >
                            404 — Không tìm thấy trang
                        </Typography>
                        <Typography sx={{ fontSize: '1.5rem', color: '#64748B', maxWidth: 420 }}>
                            Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi trong hệ thống DK Request.
                        </Typography>
                        <Box sx={{ pt: 1 }}>
                            <Button
                                variant="contained"
                                color="primary"
                                href="/"
                                startIcon={<KeyboardReturnIcon aria-hidden="true" />}
                                sx={{
                                    fontSize: '1.4rem',
                                    px: 3,
                                    py: 1.2,
                                    borderRadius: 2.5,
                                }}
                            >
                                Quay lại trang chủ
                            </Button>
                        </Box>
                    </Stack>

                    <img src={error} alt="404 illustration" style={{ height: 190, width: 'auto' }} />
                </Stack>
            </Paper>
        </Box>
    );
}

export default Error;
