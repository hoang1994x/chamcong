import { ChevronUp, Plus } from 'lucide-react';
import { useSelector } from 'react-redux';
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import LoadingPage from '../LoadingPage';

function Follower() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const loading = useSelector((state: any) => state.requestDetail.loading);
    const error = useSelector((state: any) => state.requestDetail.error);

    if (loading) {
        return <LoadingPage />;
    }

    if (error) {
        return <p className="text-sm font-medium text-destructive">Error: {error}</p>;
    }

    const followers = Array.isArray(requestDetail?.followers) ? requestDetail.followers : [];
    const maxVisible = 5;
    const visibleFollowers = followers.length > maxVisible ? followers.slice(0, maxVisible - 1) : followers;
    const extraCount = followers.length > maxVisible ? followers.length - (maxVisible - 1) : 0;

    return (
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-slate-800">NGƯỜI THEO DÕI ({followers.length})</h3>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Thu gọn danh sách người theo dõi"
                    className="text-muted-foreground hover:text-foreground"
                >
                    <ChevronUp className="size-4" aria-hidden="true" />
                </Button>
            </div>

            <div className="flex items-center gap-2">
                <AvatarGroup>
                    {visibleFollowers.map((item: any) => (
                        <Avatar key={item.follower.id} title={item.follower.name}>
                            <AvatarImage src={item.follower.avatar} alt={item.follower.name} />
                            <AvatarFallback>{item.follower.name?.charAt(0)}</AvatarFallback>
                        </Avatar>
                    ))}
                    {extraCount > 0 && <AvatarGroupCount>+{extraCount}</AvatarGroupCount>}
                </AvatarGroup>
                <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    aria-label="Thêm người theo dõi"
                    className="size-8 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
                >
                    <Plus className="size-4" aria-hidden="true" />
                </Button>
            </div>
        </div>
    );
}

export default Follower;
