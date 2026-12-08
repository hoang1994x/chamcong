import { Stack, Typography, Avatar, Box, Paper, Chip } from '@mui/material';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import { useSelector, useDispatch } from 'react-redux';
import { setRequestFormData } from '../../../redux/slice/requestFormDataSlice';
import { fetchRequestApprovers } from '../../../redux/slice/requestApproverSlice';
import { useEffect } from 'react';

function RequestApprovers() {
    const dispatch = useDispatch();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const requestTypeId = useSelector((state: any) => state.requestId.requestTypeId);
    const user = useSelector((state: any) => state.user.userInfo);
    const requestApprovers = useSelector((state: any) => state.requestApprover.approverData || []);

    useEffect(() => {
        if (requestTypeId && user.id) {
            dispatch(fetchRequestApprovers({ requestTypeId, userId: user.id }) as any);
        }
    }, [requestTypeId, user.id, dispatch]);

    useEffect(() => {
        if (requestApprovers.length > 0) {
            const approversData = requestApprovers.map((approver: any) => ({
                user_id: approver.id || '',
                step: approver.level,
            }));

            approversData.sort((a: any, b: any) => a.step - b.step);

            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    approvers: approversData,
                }),
            );
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [requestApprovers, dispatch]);

    if (!Array.isArray(requestApprovers) || requestApprovers.length === 0) {
        return null;
    }

    return (
        <Paper
            elevation={0}
            sx={{
                p: 2,
                borderRadius: 2.5,
                bgcolor: '#F8FAFC',
                border: '1px solid #E2E8F0',
            }}
        >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <AccountTreeOutlinedIcon sx={{ fontSize: 18, color: '#2563EB' }} />
                <Typography sx={{ fontSize: '1.35rem', fontWeight: 700, color: '#0F172A' }}>
                    Trình tự các cấp phê duyệt ({requestApprovers.length} cấp)
                </Typography>
            </Stack>

            <Stack spacing={1.2}>
                {requestApprovers.map((approver: any) => (
                    <Box
                        key={approver.level}
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.5,
                            p: 1.2,
                            borderRadius: 2,
                            bgcolor: '#FFFFFF',
                            border: '1px solid #F1F5F9',
                        }}
                    >
                        <Chip
                            label={`Cấp ${approver.level}`}
                            size="small"
                            sx={{
                                fontWeight: 700,
                                fontSize: '1.15rem',
                                bgcolor: '#EFF6FF',
                                color: '#2563EB',
                                minWidth: 62,
                            }}
                        />
                        <Avatar
                            src={approver.avatar}
                            alt={approver.name}
                            sx={{ width: 32, height: 32, bgcolor: '#2563EB', fontSize: '1.25rem', fontWeight: 700 }}
                        >
                            {approver.name?.charAt(0)}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontSize: '1.35rem', fontWeight: 700, color: '#0F172A' }}>
                                {approver.name}
                            </Typography>
                            <Typography sx={{ fontSize: '1.2rem', color: '#64748B' }}>
                                {approver.position} • {approver.department}
                            </Typography>
                        </Box>
                    </Box>
                ))}
            </Stack>
        </Paper>
    );
}

export default RequestApprovers;
