import { useState, useEffect, useMemo, useId } from 'react';
import { X } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import SearchableSelect, { type SearchableSelectOption } from '@/component/SharedComponent/SearchableSelect';
import { fetchUsers } from '../../../redux/slice/usersSlice';
import { setRequestFormData } from '../../../redux/slice/requestFormDataSlice';
import { fetchRequestFollowers } from '../../../redux/slice/requestFollowerSlice';

function RequestFollowers() {
    const selectId = useId();
    const dispatch = useDispatch();
    const [followers, setFollowers] = useState<any[]>([]);
    const rawUsers = useSelector((state: any) => state.users.users);
    const users = useMemo(
        () => (Array.isArray(rawUsers) ? rawUsers : rawUsers?.result || rawUsers?.data || []),
        [rawUsers],
    );
    const requestTypeId = useSelector((state: any) => state.requestId.requestTypeId);
    const user = useSelector((state: any) => state.user.userInfo);
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const rawRequestFollowers = useSelector((state: any) => state.requestFollower.followerData);
    const requestFollowers = useMemo(
        () => (Array.isArray(rawRequestFollowers) ? rawRequestFollowers : []),
        [rawRequestFollowers],
    );

    useEffect(() => {
        if (requestTypeId && user?.id) {
            dispatch(fetchRequestFollowers({ requestTypeId, userId: user.id }) as any);
        }
        if (users.length === 0) {
            dispatch(fetchUsers() as any);
        }
    }, [dispatch, requestTypeId, user?.id, users.length]);

    // Khởi tạo followers khi có dữ liệu
    useEffect(() => {
        if (requestFollowers.length > 0) {
            setFollowers(requestFollowers);
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    followers: requestFollowers.map((follower) => {
                        return { user_id: follower.id };
                    }),
                }),
            );
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [requestFollowers, dispatch]);

    const syncFollowers = (nextFollowers: any[]) => {
        setFollowers(nextFollowers);
        dispatch(
            setRequestFormData({
                ...requestFormData,
                followers: nextFollowers.map((follower) => {
                    return { user_id: follower.id };
                }),
            }),
        );
    };

    const selectedIds = useMemo(
        () => new Set(followers.map((f) => String(f.id))),
        [followers],
    );

    const availableOptions: SearchableSelectOption<any>[] = useMemo(
        () =>
            users
                .filter((u: any) => u?.id != null && !selectedIds.has(String(u.id)))
                .map((u: any) => ({
                    value: String(u.id),
                    label: u.name || '',
                    description: u.department || u.email || undefined,
                    raw: u,
                })),
        [users, selectedIds],
    );

    const handleAddFollower = (selectedValue: string, option?: SearchableSelectOption<any>) => {
        if (!selectedValue) return;
        const pickedUser =
            option?.raw || users.find((u: any) => String(u.id) === String(selectedValue));
        if (!pickedUser || selectedIds.has(String(pickedUser.id))) return;
        syncFollowers([...followers, pickedUser]);
    };

    const handleRemoveFollower = (followerId: any) => {
        syncFollowers(followers.filter((f) => String(f.id) !== String(followerId)));
    };

    return (
        <div className="grid items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]">
            <Label htmlFor={selectId} className="text-sm sm:min-h-9">
                Người theo dõi:
            </Label>
            <div className="space-y-2">
                <SearchableSelect
                    id={selectId}
                    options={availableOptions}
                    value=""
                    onChange={handleAddFollower}
                    placeholder="Chọn người theo dõi..."
                    searchPlaceholder="Tìm kiếm người dùng..."
                    emptyText="Không tìm thấy người dùng."
                />
                {followers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                        {followers.map((follower) => (
                            <Badge
                                key={follower.id}
                                variant="secondary"
                                className="gap-1 border border-success/20 bg-success-soft px-2.5 py-1 text-xs font-medium text-success"
                            >
                                <span>{follower.name}</span>
                                <button
                                    type="button"
                                    onClick={() => handleRemoveFollower(follower.id)}
                                    aria-label={`Xóa ${follower.name}`}
                                    className="ml-0.5 rounded-full p-0.5 transition-colors hover:bg-success/15 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                    <X className="size-3" aria-hidden="true" />
                                </button>
                            </Badge>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

export default RequestFollowers;
