import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

function ErrorMessage({ message = 'Đã xảy ra lỗi. Vui lòng thử lại!' }: { message?: string }) {
    return (
        <Alert variant="destructive" className="items-center border-destructive/20 bg-danger-soft text-destructive">
            <AlertCircle className="size-5" aria-hidden="true" />
            <AlertDescription className="text-sm font-medium text-destructive">{message}</AlertDescription>
        </Alert>
    );
}

export default ErrorMessage;
