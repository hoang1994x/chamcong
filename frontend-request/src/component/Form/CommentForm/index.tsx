import { useState, useRef } from 'react';
import { Paperclip, Send, X, FileText } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { createComment } from '../../../redux/slice/commentSlice';

function CommentForm() {
    const dispatch: any = useDispatch();
    const requestId: any = useSelector((state: any) => state.requestId.requestId);
    const user: any = useSelector((state: any) => state.user.userInfo);
    const [value, setValue] = useState('');
    const [attachments, setAttachments] = useState<any[]>([]);
    const [atMention, setAtMention] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (event: any) => {
        const files = Array.from(event.target.files || []);
        setAttachments((prev) => [...prev, ...files]);
        event.target.value = '';
    };

    const handleRemoveFile = (index: number) => {
        setAttachments((prev) => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = async () => {
        if (!value.trim() && attachments.length === 0) return;

        const formData = new FormData();
        formData.append('request_id', requestId);
        formData.append('comment_text', value);
        formData.append('user_id', user.id);

        attachments.forEach((file: any) => {
            formData.append('files', file);
        });

        await dispatch(createComment(formData as any));
        setValue('');
        setAttachments([]);
    };

    // sự kiện người dùng gõ @
    const handleChange = (event: any) => {
        const newValue = event.target.value;
        const curPos = event.target.selectionStart;
        setValue(newValue);

        // Check if @ was just typed
        if (newValue[curPos - 1] === '@') {
            setAtMention(true);
            // Here you can show user list or handle @ mention logic
        }

        // Check if space was typed after @
        if (atMention && newValue[curPos - 1] === ' ') {
            setAtMention(false);
        }
    };

    return (
        <div className="mb-4">
            {/* File Preview Area */}
            {attachments.length > 0 && (
                <div className="mb-3 flex flex-col gap-2">
                    {attachments.map((file, idx) => (
                        <div
                            key={idx}
                            className="flex items-center gap-3 rounded-lg border border-border bg-muted/60 p-2.5"
                        >
                            <FileText className="size-7 shrink-0 text-primary" aria-hidden="true" />
                            <span
                                className="min-w-0 flex-1 truncate text-sm font-medium text-foreground"
                                title={file.name}
                            >
                                {file.name}
                            </span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="shrink-0 text-destructive hover:bg-danger-soft hover:text-destructive"
                                aria-label={`Xóa ${file.name}`}
                                onClick={() => handleRemoveFile(idx)}
                            >
                                <X className="size-4" aria-hidden="true" />
                            </Button>
                        </div>
                    ))}
                </div>
            )}

            {/* Comment Input Area */}
            <div className="flex items-center gap-1.5 rounded-3xl border border-input bg-card px-2 py-1.5 shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    multiple
                    className="hidden"
                />

                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Đính kèm tệp"
                    className="shrink-0 rounded-full text-muted-foreground hover:text-foreground"
                >
                    <Paperclip className="size-4 rotate-45" aria-hidden="true" />
                </Button>

                <Textarea
                    rows={1}
                    value={value}
                    onChange={handleChange}
                    placeholder="Nhập nội dung..."
                    className="min-h-9 flex-1 resize-none border-0 bg-transparent px-2 py-1.5 text-sm shadow-none focus-visible:ring-0"
                />

                <Button
                    type="button"
                    size="icon-sm"
                    onClick={handleSubmit}
                    disabled={!value.trim() && attachments.length === 0}
                    aria-label="Gửi bình luận"
                    className="shrink-0 rounded-full"
                >
                    <Send className="size-4" aria-hidden="true" />
                </Button>
            </div>
        </div>
    );
}

export default CommentForm;
