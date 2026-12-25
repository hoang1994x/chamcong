import { useState, useRef, useId } from 'react';
import { Paperclip, X, FileText, AlertCircle } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { setRequestFormData } from '../../../redux/slice/requestFormDataSlice';

function FileUpload({ fieldName, label, accept = '*/*', multiple = true, maxSize = 100 }: any) {
    const inputId = useId();
    const dispatch: any = useDispatch();
    const requestFormData: any = useSelector((state: any) => state.requestFormData.value);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [uploadProgress] = useState<any>({});
    const [error, setError] = useState('');

    // Get current files from Redux
    const currentFiles = requestFormData?.files?.[fieldName] || [];

    const handleFileSelect = (event: any) => {
        const selectedFiles = Array.from((event.target as HTMLInputElement).files || []) as File[];
        setError('');

        // Validate file size (MB)
        const invalidFiles = selectedFiles.filter((file) => file.size > maxSize * 1024 * 1024);
        if (invalidFiles.length > 0) {
            setError(`File không được vượt quá ${maxSize}MB`);
            return;
        }

        // Process files and add to Redux
        const processedFiles = selectedFiles.map((file) => ({
            id: Date.now() + Math.random(),
            file: file,
            file_group: fieldName,
            name: file.name,
            size: file.size,
            type: file.type,
            url: URL.createObjectURL(file), // For preview
            uploadStatus: 'pending',
        }));

        // Update Redux with new files
        const updatedFiles = multiple ? [...currentFiles, ...processedFiles] : processedFiles;

        dispatch(
            setRequestFormData({
                ...requestFormData,
                files: {
                    ...(requestFormData?.files || {}),
                    [fieldName]: updatedFiles,
                },
            }),
        );

        // Reset input
        event.target.value = '';
    };

    const handleRemoveFile = (fileId: any) => {
        const updatedFiles = currentFiles.filter((file: any) => file.id !== fileId);

        dispatch(
            setRequestFormData({
                ...requestFormData,
                files: {
                    ...(requestFormData?.files || {}),
                    [fieldName]: updatedFiles,
                },
            }),
        );
    };

    const formatFileSize = (bytes: number) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    return (
        <div className="flex flex-col gap-3">
            {/* Upload Button */}
            <div className="grid items-center gap-2 sm:grid-cols-[160px_minmax(0,1fr)]">
                <Label htmlFor={inputId} className="text-sm">
                    {label}:
                </Label>
                <div>
                    <input
                        id={inputId}
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileSelect}
                        multiple={multiple}
                        accept={accept}
                        className="hidden"
                    />
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex w-fit items-center gap-2 rounded-full border border-input bg-card px-3.5 py-2 text-sm text-muted-foreground shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                        <Paperclip className="size-4 shrink-0 rotate-45" aria-hidden="true" />
                        <span>{multiple ? 'Thêm files' : 'Thêm file'}</span>
                    </button>
                </div>
            </div>

            {/* Error Message */}
            {error && (
                <div className="sm:pl-[168px]">
                    <Alert variant="destructive">
                        <AlertCircle className="size-4" aria-hidden="true" />
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                </div>
            )}

            {/* Files Preview */}
            {currentFiles.length > 0 && (
                <div className="flex flex-col gap-2 sm:pl-[168px]">
                    {currentFiles.map((fileItem: any) => (
                        <div
                            key={fileItem.id}
                            className="flex items-center gap-3 rounded-lg border border-border bg-muted/60 p-3"
                        >
                            <FileText className="size-8 shrink-0 text-primary" aria-hidden="true" />

                            <div className="min-w-0 flex-1">
                                <p
                                    className="truncate text-sm font-medium text-foreground"
                                    title={fileItem.name}
                                >
                                    {fileItem.name}
                                </p>
                                <p className="text-xs text-muted-foreground">{formatFileSize(fileItem.size)}</p>

                                {/* Upload Progress */}
                                {uploadProgress[fileItem.id] && (
                                    <Progress value={uploadProgress[fileItem.id]} className="mt-2 h-1.5" />
                                )}
                            </div>

                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="shrink-0 text-destructive hover:bg-danger-soft hover:text-destructive"
                                aria-label={`Xóa ${fileItem.name}`}
                                onClick={() => handleRemoveFile(fileItem.id)}
                            >
                                <X className="size-4" aria-hidden="true" />
                            </Button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default FileUpload;
