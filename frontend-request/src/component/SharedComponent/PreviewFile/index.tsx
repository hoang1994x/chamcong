import { Download, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface PreviewFileProps {
    open: boolean;
    file?: {
        file_path?: string;
        file_name?: string;
    } | null;
    onClose?: () => void;
}

export default function PreviewFile({ open, file, onClose }: PreviewFileProps) {
    if (!file) return null;

    const filePath = file.file_path || '';
    const fileName = file.file_name || '';
    const backendUrl = process.env.REACT_APP_BACKEND_URL || 'http://localhost:3005';
    const fileUrl = `${backendUrl}/api/v1/file/getinline?filepath=${encodeURIComponent(filePath)}`;
    const downloadUrl = `${backendUrl}/api/v1/file/get?filepath=${encodeURIComponent(filePath)}`;

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen && onClose) onClose();
            }}
        >
            <DialogContent
                showCloseButton={false}
                aria-describedby={undefined}
                className="flex h-[90vh] max-h-[90vh] w-[calc(100%-2rem)] max-w-6xl flex-col gap-0 overflow-hidden p-4 sm:max-w-6xl"
            >
                <DialogHeader className="flex flex-row items-center justify-between gap-4 border-b pb-3 text-left">
                    <DialogTitle className="min-w-0 truncate text-base font-semibold">{fileName}</DialogTitle>
                    <div className="flex shrink-0 items-center gap-2">
                        <Button asChild size="sm">
                            <a href={downloadUrl} target="_blank" rel="noopener noreferrer">
                                <Download className="size-4" aria-hidden="true" />
                                Tải xuống
                            </a>
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={onClose}
                            aria-label="Đóng"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </Button>
                    </div>
                </DialogHeader>

                <div className="flex flex-1 items-center justify-center overflow-auto pt-4">
                    {fileName.match(/\.(jpg|jpeg|png|gif)$/i) ? (
                        <img
                            src={fileUrl}
                            alt={fileName}
                            className="max-h-[75vh] max-w-full rounded-md object-contain"
                        />
                    ) : fileName.match(/\.pdf$/i) ? (
                        <iframe
                            src={fileUrl}
                            title={fileName}
                            className="h-full min-h-[75vh] w-full rounded-md border"
                        />
                    ) : (
                        <div className="flex h-[70vh] flex-col items-center justify-center gap-6 text-center">
                            <p className="text-xl font-semibold text-foreground">
                                Không hỗ trợ xem trước loại file này.
                            </p>
                            <Button asChild size="lg" className="px-8 py-3 text-base">
                                <a href={downloadUrl} target="_blank" rel="noopener noreferrer">
                                    Tải xuống
                                </a>
                            </Button>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
