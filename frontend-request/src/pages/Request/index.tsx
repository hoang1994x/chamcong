import Requests from '../../component/SharedComponent/Requests';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import ArrowBackIosNewRoundedIcon from '@mui/icons-material/ArrowBackIosNewRounded';
import { useLocation, useSearchParams } from 'react-router-dom';
import { setRequestTypeId, setRequestId, setDepartment } from '../../redux/slice/requestId';
import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchRequestDetail } from '../../redux/slice/requestDetailSlice';
import { useRequestTypesQuery } from '../../hooks/queries';
import RequestDetail from '../../component/SharedComponent/RequestDetail';
import Comment from '../../component/SharedComponent/Comment';
import Grid2 from '@mui/material/Unstable_Grid2';
import Approver from '../../component/SharedComponent/Approver';
import Follower from '../../component/SharedComponent/Follower';
import Progress from '../../component/SharedComponent/Progress';
import { useElementWidth } from '../../hooks/useElementWidth';

export default function Request() {
    const requestId = useSelector((state: any) => state.requestId?.requestId);
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const dispatch = useDispatch();
    const { data: requestTypes = [] } = useRequestTypesQuery();
    const elementRef = useRef<any>(null);
    const width = useElementWidth(elementRef);

    useEffect(() => {
        if (requestId) {
            dispatch(fetchRequestDetail(requestId) as any);
        }
        return () => {
            dispatch({ type: 'requestDetail/clearRequestDetail' });
        };
    }, [requestId, dispatch]);

    // Update requestTypeId based on path
    useEffect(() => {
        if (requestTypes.length > 0) {
            const currentPath = location.pathname;
            if (currentPath === '/') {
                dispatch(setRequestTypeId('all'));
                return;
            }

            const cleanPath = (p) => (p || '').replace(/^\/+|\/+$/g, '').trim().toLowerCase();
            const currentSlug = cleanPath(currentPath);

            const matchedType = requestTypes.find((type) => {
                const typeSlug = cleanPath(type.path);
                return typeSlug === currentSlug || currentPath === type.path;
            });

            if (matchedType) {
                dispatch(setRequestTypeId(matchedType.id));
                dispatch(setDepartment(matchedType.departmentName || matchedType.despartmentName));
            } else {
                dispatch(setRequestTypeId('all'));
            }
        }
    }, [location.pathname, requestTypes, dispatch]);

    // Handle requestId changes from searchParams
    useEffect(() => {
        const idFromParams = searchParams.get('requestid');
        const view = searchParams.get('view');
        if (view === 'detail' && idFromParams && requestId !== parseInt(idFromParams, 10)) {
            dispatch(setRequestId(parseInt(idFromParams, 10)));
        } else if (view !== 'detail' && requestId) {
            dispatch(setRequestId(null));
        }
    }, [searchParams, dispatch, requestId]);

    const view = searchParams.get('view');

    return (
        <Grid2
            container
            spacing={1.5}
            sx={{
                width: '100%',
                height: '100%',
                overflow: 'hidden',
            }}
            ref={elementRef}
        >
            <Grid2
                xs={view === 'detail' ? 5 : 12}
                sx={{
                    borderRadius: 3,
                    height: '100%',
                    display: view === 'detail' && width < 720 ? 'none' : 'block',
                }}
            >
                <Box
                    sx={{
                        height: '100%',
                        overflowY: 'auto',
                        backgroundColor: '#FFFFFF',
                        borderRadius: 3,
                        border: '1px solid #E2E8F0',
                        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                    }}
                >
                    <Requests />
                </Box>
            </Grid2>

            {view === 'detail' && (
                <Grid2
                    xs={width < 720 ? 12 : 7}
                    container
                    spacing={1.5}
                    sx={{
                        height: '100%',
                        overflow: 'auto',
                    }}
                >
                    {width < 720 && (
                        <Grid2 xs={12}>
                            <Button
                                variant="outlined"
                                size="small"
                                startIcon={<ArrowBackIosNewRoundedIcon sx={{ fontSize: 14 }} />}
                                onClick={() => {
                                    setSearchParams({});
                                    dispatch(setRequestId(null));
                                }}
                                sx={{
                                    bgcolor: '#FFFFFF',
                                    borderColor: '#CBD5E1',
                                    color: '#0F172A',
                                    fontWeight: 700,
                                    borderRadius: 2,
                                    px: 2,
                                    py: 0.7,
                                }}
                            >
                                Quay lại danh sách đề nghị
                            </Button>
                        </Grid2>
                    )}
                    <Grid2
                        xs={width < 1200 ? 12 : 7}
                        sx={{
                            height: width > 1200 ? '100%' : 'auto',
                        }}
                    >
                        <Stack
                            sx={{
                                overflow: 'auto',
                                height: '100%',
                                pr: 0.5,
                            }}
                            spacing={1.5}
                        >
                            <RequestDetail />
                            <Comment />
                        </Stack>
                    </Grid2>

                    <Grid2
                        xs={width < 1200 ? 12 : 5}
                        sx={{
                            height: width > 1200 ? '100%' : 'auto',
                        }}
                    >
                        <Stack
                            sx={{
                                overflow: 'auto',
                                height: '100%',
                                pr: 0.5,
                            }}
                            spacing={1.5}
                        >
                            <Approver />
                            <Follower />
                            <Progress />
                        </Stack>
                    </Grid2>
                </Grid2>
            )}
        </Grid2>
    );
}
