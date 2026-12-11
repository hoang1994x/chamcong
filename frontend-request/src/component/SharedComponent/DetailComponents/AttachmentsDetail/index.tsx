import { useState } from 'react';
import { useSelector } from 'react-redux';
import { FileText, Folder } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import PreviewFile from '../../PreviewFile';

interface AttachmentFile {
    id: string | number;
    file_name: string;
    file_path?: string;
    file_group?: string;
}

interface FileItemProps {
    file: AttachmentFile;
    onPreview: (file: AttachmentFile) => void;
}

const GROUP_LABELS: Record<string, string> = {
    invoices: 'Hóa đơn',
    receipts: 'Bảng kê vật tư',
    contracts: 'Hợp đồng',
    documents: 'Tài liệu',
    others: 'Khác',
};

// Sửa FileItem để mở preview
const FileItem = ({ file, onPreview }: FileItemProps) => (
    <button
        type="button"
        onClick={() => onPreview(file)}
        title={file.file_name}
        className="group flex w-full items-center gap-3 rounded-lg border border-border/60 bg-muted/50 px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-accent/50"
    >
        <FileText className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-primary underline underline-offset-4 group-hover:text-primary/80">
            {file.file_name}
        </span>
    </button>
);

interface FileGroupSectionProps {
    groupName: string;
    files: AttachmentFile[];
    onPreview: (file: AttachmentFile) => void;
}

const FileGroupSection = ({ groupName, files, onPreview }: FileGroupSectionProps) => {
    const groupLabel = GROUP_LABELS[groupName] || groupName || 'Không xác định';

    return (
        <div className="space-y-2.5">
            <div className="flex items-center gap-2">
                <Folder className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <h4 className="text-sm font-semibold text-foreground">{groupLabel}</h4>
                <Badge variant="outline" className="text-xs">
                    {files.length} tệp
                </Badge>
            </div>

            <div className="space-y-2 pl-6">
                {files.map((file) => (
                    <FileItem key={file.id} file={file} onPreview={onPreview} />
                ))}
            </div>
        </div>
    );
};

export default function AttachmentsDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    // Safe access to attachments data
    const attachments: AttachmentFile[] | undefined = requestDetail?.attachments;

    // Group attachments by file_group
    const groupedAttachments = (attachments || []).reduce<Record<string, AttachmentFile[]>>((groups, file) => {
        const group = file.file_group || 'others';
        if (!groups[group]) {
            groups[group] = [];
        }
        groups[group].push(file);
        return groups;
    }, {});

    // State cho preview file
    const [previewFile, setPreviewFile] = useState<AttachmentFile | null>(null);

    if (!attachments || attachments.length === 0) {
        return (
            <div className="p-6 text-center">
                <p className="text-sm text-muted-foreground">Không có tệp đính kèm</p>
            </div>
        );
    }

    return (
        <Card className="mt-4 gap-4 py-4 shadow-none">
            <CardHeader className="px-4 pb-0">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                    <span>Tệp đính kèm</span>
                    <Badge variant="secondary">{attachments.length}</Badge>
                </CardTitle>
            </CardHeader>

            <CardContent className="space-y-5 px-4">
                {Object.entries(groupedAttachments).map(([groupName, files]) => (
                    <FileGroupSection
                        key={groupName}
                        groupName={groupName}
                        files={files}
                        onPreview={setPreviewFile}
                    />
                ))}
            </CardContent>

            {/* PreviewFile dialog */}
            <PreviewFile open={!!previewFile} file={previewFile} onClose={() => setPreviewFile(null)} />
        </Card>
    );
}
