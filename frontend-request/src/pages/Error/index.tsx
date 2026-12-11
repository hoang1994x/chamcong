import { CornerDownLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { error, logo } from '../../assets/images';

function Error() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-6">
            <Card className="w-full max-w-[760px] rounded-2xl border-border p-6 shadow-[0_20px_40px_rgba(15,23,42,0.06)] sm:p-10">
                <CardContent className="flex flex-col-reverse items-center justify-between gap-8 p-0 md:flex-row">
                    <div className="flex flex-col items-center gap-4 text-center md:items-start md:text-left">
                        <div className="flex justify-center md:justify-start">
                            <img src={logo} alt="DK Pharma Logo" className="h-auto w-[150px]" />
                        </div>
                        <h1 className="text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">
                            404 — Không tìm thấy trang
                        </h1>
                        <p className="max-w-[420px] text-sm text-muted-foreground sm:text-base">
                            Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi trong hệ thống DK Request.
                        </p>
                        <div className="pt-2">
                            <Button asChild size="lg" className="rounded-xl px-6 text-sm font-semibold">
                                <a href="/">
                                    <CornerDownLeft className="size-4" aria-hidden="true" />
                                    Quay lại trang chủ
                                </a>
                            </Button>
                        </div>
                    </div>

                    <img src={error} alt="404 illustration" className="h-[190px] w-auto shrink-0" />
                </CardContent>
            </Card>
        </div>
    );
}

export default Error;
