import { Search as SearchIcon, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useDispatch, useSelector } from 'react-redux';
import { changeValue } from '../../../redux/slice/searchSlice';
import { filterRequests } from '../../../redux/slice/requestSlice';

function Search() {
    const dispatch = useDispatch();
    const value = useSelector((state: any) => state.search.value);

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const newValue = event.target.value;
        dispatch(changeValue(newValue));
        dispatch(filterRequests(newValue));
    };

    const handleClear = () => {
        dispatch(changeValue(''));
        dispatch(filterRequests(''));
    };

    return (
        <div className="relative w-full max-w-[360px]">
            <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
                type="text"
                placeholder="Tìm đề xuất theo tên, người tạo, mô tả..."
                value={value}
                onChange={handleChange}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-label="Tìm kiếm đề xuất"
                className="rounded-lg bg-muted pr-10 pl-9 font-medium focus-visible:bg-card"
            />
            {value && (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
                    onClick={handleClear}
                    aria-label="Xóa từ khóa tìm kiếm"
                >
                    <X aria-hidden="true" />
                </Button>
            )}
        </div>
    );
}

export default Search;
