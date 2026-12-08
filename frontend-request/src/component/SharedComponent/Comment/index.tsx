import { Box, Stack, Typography, Paper, Avatar } from '@mui/material';
import TextSnippetIcon from '@mui/icons-material/TextSnippet';
import CommentForm from '../../Form/CommentForm';
import PreviewFile from '../PreviewFile';
import { useSelector, useDispatch } from 'react-redux';
import { fetchComments } from '../../../redux/slice/commentSlice';
import { useEffect, useState } from 'react';
import LoadingPage from '../../SharedComponent/LoadingPage';

function CommentItem({ comment, onFileClick }: { comment: any; onFileClick: (file: any) => void }) {
    const commenterName = comment?.commenter?.name || 'Người dùng';
    return (
        <Box
            sx={{
                p: 2,
                borderRadius: 2.5,
                bgcolor: '#F8FAFC',
                border: '1px solid #F1F5F9',
            }}
        >
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 1 }}>
                <Avatar
                    src={comment?.commenter?.avatar}
                    alt={commenterName}
                    sx={{ width: 36, height: 36, bgcolor: '#2563EB', fontSize: '1.3rem', fontWeight: 700 }}
                >
                    {commenterName.charAt(0)}
                </Avatar>
                <Box>
                    <Typography sx={{ fontWeight: 700, fontSize: '1.35rem', color: '#0F172A' }}>
                        {commenterName}
                    </Typography>
                    <Typography sx={{ color: '#64748B', fontSize: '1.15rem' }}>
                        {new Date(comment.createdAt).toLocaleString('vi-VN', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                        })}
                    </Typography>
                </Box>
            </Stack>
            <Typography sx={{ fontSize: '1.4rem', color: '#1E293B', ml: 6, mb: comment.files?.length ? 1.2 : 0 }}>
                {comment.comment_text}
            </Typography>
            {comment.files && comment.files.length > 0 && (
                <Stack spacing={1} sx={{ ml: 6 }}>
                    {comment.files.map((file: any) => (
                        <Paper
                            key={file.id}
                            elevation={0}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                p: 1,
                                borderRadius: 2,
                                bgcolor: '#FFFFFF',
                                border: '1px solid #E2E8F0',
                                maxWidth: 400,
                                transition: 'border-color 0.2s ease',
                                '&:hover': { borderColor: '#2563EB' },
                            }}
                        >
                            <TextSnippetIcon sx={{ color: '#2563EB', fontSize: 24, mr: 1.2 }} />
                            <Typography
                                variant="body2"
                                sx={{
                                    flex: 1,
                                    fontWeight: 600,
                                    color: '#2563EB',
                                    fontSize: '1.25rem',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    cursor: 'pointer',
                                    '&:hover': { textDecoration: 'underline' },
                                }}
                                title={file.file_name}
                                onClick={() => onFileClick(file)}
                            >
                                {file.file_name}
                            </Typography>
                        </Paper>
                    ))}
                </Stack>
            )}
        </Box>
    );
}

function Comment() {
    const dispatch = useDispatch();
    const requestId = useSelector((state) => state.requestId.requestId);
    const comments = useSelector((state) => state.comment.comments);
    const loading = useSelector((state) => state.comment.loading);
    const error = useSelector((state) => state.comment.error);
    
    // State cho preview file
    const [previewFile, setPreviewFile] = useState(null);
    const [openPreview, setOpenPreview] = useState(false);

    useEffect(() => {
        if (requestId) {
            dispatch(fetchComments(requestId));
        }
    }, [requestId, dispatch]);

    // Xử lý click vào file
    const handleFileClick = (file) => {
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
        <Box
            sx={{
                bgcolor: 'background.paper',
                p: 3,
                borderRadius: 3,
                border: '1px solid #E2E8F0',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
            }}
        >
            <Typography
                variant="h6"
                sx={{
                    fontSize: '1.5rem',
                    fontWeight: 700,
                    mb: 2,
                    color: '#1E293B',
                }}
            >
                BÌNH LUẬN & TRAO ĐỔI ({comments?.length || 0})
            </Typography>
            <CommentForm />
            <Stack spacing={1.5} sx={{ mt: 2 }}>
                {error && <Typography color="error">{error}</Typography>}
                {comments &&
                    [...comments].reverse().map((comment) => (
                        <CommentItem key={comment.id} comment={comment} onFileClick={handleFileClick} />
                    ))}
            </Stack>

            {/* Preview File Dialog */}
            <PreviewFile
                open={openPreview}
                file={previewFile}
                onClose={handleClosePreview}
            />
        </Box>
    );
}

export default Comment;
