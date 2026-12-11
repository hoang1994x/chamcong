import ExportFile from '../../Button/ExportFile';
import MarkCompleted from '../../Button/MarkCompleted';
import MarkReceived from '../../Button/MarkReceived';
import MarkCancel from '../../Button/MarkCancel';

function OtherAction({ onClose }: { onClose?: () => void }) {
    return (
        <div className="min-w-[200px]">
            <div className="flex flex-col">
                {/* Mark Received Component */}
                <MarkReceived onClose={onClose} />
                {/* Mark Completed Component */}
                <MarkCompleted onClose={onClose} />
                <MarkCancel onClose={onClose} />

                {/* Export File Component */}
                <ExportFile onClose={onClose} />
                {/* Make A Copy Component */}
            </div>
        </div>
    );
}

export default OtherAction;
