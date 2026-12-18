import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import CommentForm from '../../Form/CommentForm';
import PreviewFile from '../PreviewFile';
import { fetchComments } from '../../../redux/slice/commentSlice';
import LoadingPage from '../../SharedComponent/LoadingPage';

function CommentItem({ comment, onFileClick }: { comment: any; onFileClick: (file: any) => void }) {
    const commenterName = comment?.commenter?.name || 'Người dùng';
    return (
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="mb-2 flex items-center gap-3">
                <Avatar className="size-9 shrink-0">
                    <AvatarImage src={comment?.commenter?.avatar} alt={commenterName} />
                    <AvatarFallback className="bg-blue-600 text-[13px] font-bold text-white">
                        {commenterName.charAt(0)}
                    </AvatarFallback>
                </Avatar>
                <div>
                    <p className="text-[13.5px] font-bold text-slate-900">
                        {commenterName}
                    </p>
                    <p className="text-xs text-slate-500">
                        {new Date(comment.createdAt).toLocaleString('vi-VN', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                        })}
                    </p>
                </div>
            </div>
            <p className={cn('ml-12 text-sm text-slate-800', comment.files?.length ? 'mb-2.5' : 'mb-0')}>
                {comment.comment_text}
            </p>
            {comment.files && comment.files.length > 0 && (
                <div className="ml-12 flex flex-col gap-2">
                    {comment.files.map((file: any) => (
                        <button
                            key={file.id}
                            type="button"
                            title={file.file_name}
                            onClick={() => onFileClick(file)}
                            className="flex w-full max-w-[400px] cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2 text-left transition-colors hover:border-blue-600"
                        >
                            <FileText className="size-5 shrink-0 text-blue-600" aria-hidden="true" />
                            <span className="flex-1 truncate text-xs font-semibold text-blue-600 hover:underline">
                                {file.file_name}
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

function Comment() {
    const dispatch = useDispatch<any>();
    const requestId = useSelector((state: any) => state.requestId.requestId);
    const comments = useSelector((state: any) => state.comment.comments);
    const loading = useSelector((state: any) => state.comment.loading);
    const error = useSelector((state: any) => state.comment.error);

    // State cho preview file
    const [previewFile, setPreviewFile] = useState<any>(null);
    const [openPreview, setOpenPreview] = useState(false);

    useEffect(() => {
        if (requestId) {
            dispatch(fetchComments(requestId));
        }
    }, [requestId, dispatch]);

    // Xử lý click vào file
    const handleFileClick = (file: any) => {
        setPreviewFile(file);
        setOpenPreview(true);
    };

    // Đóng preview
    const handleClosePreview = () => {
        setOpenPreview(false);
        setPreviewFile(null);
    };

    if (loading) {
        return <LoadingPage />;
    }

    return (
        <div className="min-w-0 rounded-xl border border-border bg-card p-6 shadow-xs">
            <h3 className="mb-4 text-[15px] font-bold text-slate-800">
                BÌNH LUẬN &amp; TRAO ĐỔI ({comments?.length || 0})
            </h3>
            <CommentForm />
            <div className="mt-4 flex flex-col gap-3">
                {error && <p className="text-sm text-destructive">{error}</p>}
                {comments &&
                    [...comments].reverse().map((comment: any) => (
                        <CommentItem key={comment.id} comment={comment} onFileClick={handleFileClick} />
                    ))}
            </div>

            {/* Preview File Dialog */}
            <PreviewFile
                open={openPreview}
                file={previewFile}
                onClose={handleClosePreview}
            />
        </div>
    );
}

export default Comment;
