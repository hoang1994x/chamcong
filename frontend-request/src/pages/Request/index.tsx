import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import Requests from '../../component/SharedComponent/Requests';
import { useLocation, useSearchParams } from 'react-router-dom';
import { setRequestTypeId, setRequestId, setDepartment } from '../../redux/slice/requestId';
import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchRequestDetail } from '../../redux/slice/requestDetailSlice';
import { useRequestTypesQuery } from '../../hooks/queries';
import RequestDetail from '../../component/SharedComponent/RequestDetail';
import Comment from '../../component/SharedComponent/Comment';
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

    const narrow = width < 768;
    const splitDetail = width >= 1120;

    return (
        <div
            ref={elementRef}
            className={cn(
                'grid h-full w-full min-w-0 gap-3 overflow-hidden',
                view === 'detail' && !narrow && 'grid-cols-[minmax(280px,360px)_minmax(0,1fr)]',
            )}
        >
            <section
                className={cn(
                    'h-full min-w-0 overflow-y-auto rounded-xl border border-border bg-card shadow-xs',
                    view === 'detail' && narrow && 'hidden',
                )}
            >
                <Requests />
            </section>

            {view === 'detail' && (
                <div className="h-full min-w-0 overflow-y-auto overflow-x-hidden">
                    {narrow && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="mb-3 bg-card font-semibold"
                            onClick={() => {
                                setSearchParams({});
                                dispatch(setRequestId(null));
                            }}
                        >
                            <ChevronLeft aria-hidden="true" />
                            Quay lại danh sách đề nghị
                        </Button>
                    )}
                    <div
                        className={cn(
                            'grid min-w-0 grid-cols-1 gap-3',
                            splitDetail && 'h-full grid-cols-[minmax(0,1fr)_minmax(260px,310px)]',
                        )}
                    >
                        <div className={cn('flex min-w-0 flex-col gap-3', splitDetail && 'overflow-y-auto overflow-x-hidden pr-0.5')}>
                            <RequestDetail />
                            <Comment />
                        </div>
                        <div className={cn('flex min-w-0 flex-col gap-3', splitDetail && 'overflow-y-auto overflow-x-hidden pr-0.5')}>
                            <Approver />
                            <Follower />
                            <Progress />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
