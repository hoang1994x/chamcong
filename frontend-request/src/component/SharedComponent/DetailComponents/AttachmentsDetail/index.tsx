import { Stack, Typography, Paper, Box } from '@mui/material';
import { useSelector } from 'react-redux';
import TextSnippetIcon from '@mui/icons-material/TextSnippet';
import FolderIcon from '@mui/icons-material/Folder';
import PreviewFile from '../../PreviewFile';
import { useState } from 'react';

// Sửa FileItem để mở preview
const FileItem = ({ file, onPreview }) => (
    <Paper
        elevation={0}
        sx={{
            display: 'flex',
            alignItems: 'center',
            p: 1.5,
            borderRadius: 2,
            bgcolor: 'grey.50',
            mb: 1,
        }}
    >
        <TextSnippetIcon sx={{ color: 'primary.main', fontSize: 32, mr: 2 }} />
        <Typography
            variant="body1"
            sx={{
                flex: 1,
                fontWeight: 500,
                color: 'primary.main',
                fontSize: '1.2rem',
                cursor: 'pointer',
                textDecoration: 'underline',
                '&:hover': {
                    color: 'primary.dark',
                },
            }}
            title={file.file_name}
            onClick={() => onPreview(file)}
        >
            {file.file_name}
        </Typography>
    </Paper>
);

const FileGroupSection = ({ groupName, files, onPreview }) => {
    const getGroupLabel = (group) => {
        switch (group) {
            case 'invoices':
                return 'Hóa đơn';
            case 'receipts':
                return 'Bảng kê vật tư';
            case 'contracts':
                return 'Hợp đồng';
            case 'documents':
                return 'Tài liệu';
            case 'others':
                return 'Khác';
            default:
                return group || 'Không xác định';
        }
    };

    return (
        <Box sx={{ mb: 3 }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                <FolderIcon sx={{ color: 'primary.main', fontSize: 24 }} />
                <Typography
                    variant="h6"
                    sx={{
                        fontSize: '1.4rem',
                        fontWeight: 600,
                        color: 'text.primary',
                    }}
                >
                    {getGroupLabel(groupName)} ({files.length} tệp)
                </Typography>
            </Stack>

            <Box sx={{ ml: 4 }}>
                {files.map((file) => (
                    <FileItem key={file.id} file={file} onPreview={onPreview} />
                ))}
            </Box>
        </Box>
    );
};

export default function AttachmentsDetail() {
    const requestDetail = useSelector((state) => state.requestDetail.requestDetailvalue);

    // Safe access to attachments data
    const attachments = requestDetail?.attachments;

    // Group attachments by file_group
    const groupedAttachments = attachments?.reduce((groups, file) => {
        const group = file.file_group || 'others';
        if (!groups[group]) {
            groups[group] = [];
        }
        groups[group].push(file);
        return groups;
    }, {});

    // State cho preview file
    const [previewFile, setPreviewFile] = useState(null);

    if (!attachments || attachments.length === 0) {
        return (
            <Box sx={{ p: 3, textAlign: 'center' }}>
                <Typography sx={{ fontSize: '1.4rem', color: 'text.secondary' }}>Không có tệp đính kèm</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: 3 }}>
            <Typography
                variant="h5"
                sx={{
                    fontSize: '1.6rem',
                    fontWeight: 600,
                    mb: 3,
                    color: 'text.primary',
                }}
            >
                Tệp đính kèm ({attachments.length})
            </Typography>

            <Stack spacing={2}>
                {Object.entries(groupedAttachments).map(([groupName, files]) => (
                    <FileGroupSection key={groupName} groupName={groupName} files={files} onPreview={setPreviewFile} />
                ))}
            </Stack>

            {/* PreviewFile dialog */}
            <PreviewFile open={!!previewFile} file={previewFile} onClose={() => setPreviewFile(null)} />
        </Box>
    );
}
