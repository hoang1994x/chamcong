import { Typography, Stack, TextField, Button, Divider, Chip } from '@mui/material';
import Box from '@mui/system/Box';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { useSelector, useDispatch } from 'react-redux';
import { changeValue } from '../../../redux/slice/searchSlice';

function Filter() {
    const dispatch = useDispatch();
    const user = useSelector((state: any) => state.user?.userInfo || {});
    const searchValue = useSelector((state: any) => state.search?.value || '');
    const department = useSelector((state: any) => state.requestId?.department || 'Tất cả phòng ban');

    return (
        <Box sx={{ p: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                <FilterAltOutlinedIcon sx={{ color: '#2563EB', fontSize: 22 }} />
                <Typography variant="h6" sx={{ fontWeight: 800, fontSize: '1.55rem', color: '#0F172A' }}>
                    Bộ Lọc Đề Nghị
                </Typography>
            </Stack>

            <Divider sx={{ mb: 2, borderColor: '#E2E8F0' }} />

            <Stack spacing={2.5}>
                <Box>
                    <Typography sx={{ fontSize: '1.25rem', fontWeight: 700, color: '#475569', mb: 0.8 }}>
                        Bộ phận / Nghiệp vụ đang xem:
                    </Typography>
                    <Chip
                        label={department || 'Tất cả đề nghị'}
                        color="primary"
                        variant="outlined"
                        sx={{ fontWeight: 700, fontSize: '1.2rem' }}
                    />
                </Box>

                <Box>
                    <Typography sx={{ fontSize: '1.25rem', fontWeight: 700, color: '#475569', mb: 0.8 }}>
                        Tìm theo tên đề nghị / người tạo:
                    </Typography>
                    <TextField
                        fullWidth
                        size="small"
                        placeholder="Nhập từ khóa lọc nhanh..."
                        value={searchValue}
                        onChange={(e) => dispatch(changeValue(e.target.value))}
                    />
                </Box>

                <Box>
                    <Typography sx={{ fontSize: '1.25rem', fontWeight: 700, color: '#475569', mb: 0.8 }}>
                        Lọc nhanh theo người tạo:
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        <Chip
                            label="Đề nghị của tôi"
                            clickable
                            onClick={() => dispatch(changeValue(user?.name || ''))}
                            color={searchValue === user?.name ? 'primary' : 'default'}
                            sx={{ fontWeight: 600 }}
                        />
                        <Chip
                            label="Tất cả mọi người"
                            clickable
                            onClick={() => dispatch(changeValue(''))}
                            color={!searchValue ? 'primary' : 'default'}
                            sx={{ fontWeight: 600 }}
                        />
                    </Stack>
                </Box>

                <Button
                    variant="outlined"
                    startIcon={<RestartAltIcon />}
                    onClick={() => dispatch(changeValue(''))}
                    fullWidth
                    sx={{ mt: 1 }}
                >
                    Đặt lại bộ lọc
                </Button>
            </Stack>
        </Box>
    );
}

export default Filter;