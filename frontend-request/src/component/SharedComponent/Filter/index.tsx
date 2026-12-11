import { ListFilter, RotateCcw } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { changeValue } from '../../../redux/slice/searchSlice';

function Filter() {
    const dispatch = useDispatch<any>();
    const user = useSelector((state: any) => state.user?.userInfo || {});
    const searchValue = useSelector((state: any) => state.search?.value || '');
    const department = useSelector((state: any) => state.requestId?.department || 'Tất cả phòng ban');

    return (
        <div className="p-2">
            <div className="mb-4 flex items-center gap-2">
                <ListFilter className="size-5 text-primary" aria-hidden="true" />
                <h3 className="text-base font-extrabold text-foreground">Bộ Lọc Đề Nghị</h3>
            </div>

            <Separator className="mb-4" />

            <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-slate-600">Bộ phận / Nghiệp vụ đang xem:</span>
                    <Badge variant="outline" className="border-primary/40 bg-accent/50 px-3 py-1 text-xs font-bold text-primary">
                        {department || 'Tất cả đề nghị'}
                    </Badge>
                </div>

                <div className="flex flex-col gap-2">
                    <Label htmlFor="filter-search-input" className="text-xs font-bold text-slate-600">
                        Tìm theo tên đề nghị / người tạo:
                    </Label>
                    <Input
                        id="filter-search-input"
                        placeholder="Nhập từ khóa lọc nhanh..."
                        value={searchValue}
                        onChange={(e) => dispatch(changeValue(e.target.value))}
                    />
                </div>

                <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-slate-600">Lọc nhanh theo người tạo:</span>
                    <div className="flex flex-wrap gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant={searchValue === user?.name ? 'default' : 'secondary'}
                            className="rounded-full text-xs font-semibold"
                            onClick={() => dispatch(changeValue(user?.name || ''))}
                        >
                            Đề nghị của tôi
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={!searchValue ? 'default' : 'secondary'}
                            className="rounded-full text-xs font-semibold"
                            onClick={() => dispatch(changeValue(''))}
                        >
                            Tất cả mọi người
                        </Button>
                    </div>
                </div>

                <Button
                    type="button"
                    variant="outline"
                    className="mt-1 w-full"
                    onClick={() => dispatch(changeValue(''))}
                >
                    <RotateCcw className="size-4" aria-hidden="true" />
                    Đặt lại bộ lọc
                </Button>
            </div>
        </div>
    );
}

export default Filter;
