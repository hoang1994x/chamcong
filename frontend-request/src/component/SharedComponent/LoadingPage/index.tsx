import { Loader2 } from 'lucide-react';

export default function LoadingPage() {
    return (
        <div role="status" className="flex h-full min-h-[320px] w-full flex-col items-center justify-center gap-3">
            <Loader2 aria-hidden="true" className="size-[42px] animate-spin text-primary" />
            <span className="text-sm font-semibold text-muted-foreground">Đang tải dữ liệu...</span>
        </div>
    );
}
