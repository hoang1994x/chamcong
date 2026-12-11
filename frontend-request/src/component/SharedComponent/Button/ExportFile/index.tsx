import { Download } from 'lucide-react';
import { useSelector } from 'react-redux';
import { exportsFileDocService } from '../../../../services/exportsFileService';

interface ExportFileProps {
    onClose?: () => void;
}

function ExportFile({ onClose }: ExportFileProps) {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    const handleExportFile = async () => {
        try {
            await exportsFileDocService(requestDetail.id);
            if (onClose) onClose();
        } catch (error) {
            console.error('Error exporting file:', error);
        }
    };

    return (
        <button
            type="button"
            onClick={handleExportFile}
            className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
        >
            <Download className="size-4 shrink-0" aria-hidden="true" />
            <span>Xuất File</span>
        </button>
    );
}

export default ExportFile;
