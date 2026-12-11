import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import RequestDetail from '../RequestDetail';
import Comment from '../Comment';
import Approver from '../Approver';
import Follower from '../Follower';
import Progress from '../Progress';
import { fetchRequestDetail } from '../../../redux/slice/requestDetailSlice';

export default function DetailWrap() {
    const dispatch = useDispatch<any>();
    const requestId = useSelector((state: any) => state.requestId.requestId);

    useEffect(() => {
        if (requestId) {
            dispatch(fetchRequestDetail(requestId));
        }
        return () => {
            dispatch({ type: 'requestDetail/clearRequestDetail' });
        };
    }, [requestId, dispatch]);

    return (
        <div className="flex flex-1 flex-col gap-4 md:flex-row">
            <div className="h-full flex-1 rounded-2xl bg-card md:min-w-[300px]">
                <div className="flex h-full flex-col gap-6 overflow-auto rounded-2xl border border-border bg-card p-6 shadow-sm">
                    <RequestDetail />
                    <Comment />
                </div>
            </div>

            <div className="h-full w-full max-w-[400px] flex-1 rounded-2xl bg-card md:min-w-[300px]">
                <div className="flex h-full flex-col gap-6 overflow-auto rounded-2xl border border-border bg-card p-6 shadow-sm">
                    <Approver />
                    <Follower />
                    <div>
                        <Progress />
                    </div>
                </div>
            </div>
        </div>
    );
}
