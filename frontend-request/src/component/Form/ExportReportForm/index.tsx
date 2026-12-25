import { useState, useId } from 'react';
import { useSelector } from 'react-redux';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { exportsReportService } from '../../../services/exportsFileService';

const statusOptions = ['Tất cả', 'Đang chờ duyệt', 'Đã chấp nhận', 'Đã từ chối'];

const statusMap: Record<string, string> = {
    'Tất cả': 'all',
    'Đang chờ duyệt': 'pending',
    'Đã chấp nhận': 'approved',
    'Đã từ chối': 'rejected',
};

function ExportReportForm({ onClose }: { onClose: () => void }) {
    const baseId = useId();
    const userInfo = useSelector((state: any) => state.user.userInfo);
    const requestTypeId = useSelector((state: any) => state.requestId.requestTypeId);

    const [formData, setFormData] = useState({
        startDate: '',
        endDate: '',
        status: 'all', // Thêm trường trạng thái mặc định
    });

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        await exportsReportService({
            ...formData,
            userId: userInfo.id,
            requestTypeId: requestTypeId,
        });
        onClose(); // Close the form after submission
    };

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFormData((prevData) => ({
            ...prevData,
            [name]: value,
        }));
    };

    const startDateError = !formData.startDate ? 'Ngày bắt đầu không được để trống' : '';
    const endDateError =
        !formData.endDate || formData.endDate < formData.startDate
            ? 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu'
            : '';

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            autoComplete="off"
            className="flex w-full flex-col gap-4 rounded-lg bg-card p-6"
        >
            <h2 className="text-center text-xl font-bold text-primary">XUẤT BÁO CÁO</h2>

            <div className="grid items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]">
                <Label htmlFor={`${baseId}-startDate`} className="text-sm sm:min-h-9">
                    Từ ngày: (*)
                </Label>
                <div className="grid gap-1">
                    <Input
                        id={`${baseId}-startDate`}
                        name="startDate"
                        required
                        type="date"
                        value={formData.startDate || ''}
                        onChange={handleChange}
                        aria-invalid={!!startDateError}
                        aria-describedby={startDateError ? `${baseId}-startDate-error` : undefined}
                    />
                    {startDateError && (
                        <p id={`${baseId}-startDate-error`} className="text-xs text-destructive">
                            {startDateError}
                        </p>
                    )}
                </div>
            </div>

            <div className="grid items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]">
                <Label htmlFor={`${baseId}-endDate`} className="text-sm sm:min-h-9">
                    Đến ngày: (*)
                </Label>
                <div className="grid gap-1">
                    <Input
                        id={`${baseId}-endDate`}
                        name="endDate"
                        type="date"
                        required
                        value={formData.endDate || ''}
                        onChange={handleChange}
                        aria-invalid={!!endDateError}
                        aria-describedby={endDateError ? `${baseId}-endDate-error` : undefined}
                    />
                    {endDateError && (
                        <p id={`${baseId}-endDate-error`} className="text-xs text-destructive">
                            {endDateError}
                        </p>
                    )}
                </div>
            </div>

            <div className="grid items-center gap-2 sm:grid-cols-[160px_minmax(0,1fr)]">
                <Label htmlFor={`${baseId}-status`} className="text-sm">
                    Trạng thái:
                </Label>
                <Select
                    value={formData.status}
                    onValueChange={(value) =>
                        setFormData((prevData) => ({
                            ...prevData,
                            status: value,
                        }))
                    }
                >
                    <SelectTrigger id={`${baseId}-status`} className="w-full bg-card">
                        <SelectValue placeholder="Trạng thái" />
                    </SelectTrigger>
                    <SelectContent>
                        {statusOptions.map((option) => (
                            <SelectItem key={option} value={statusMap[option]}>
                                {option}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <div className="mt-2 flex justify-center gap-3">
                <Button
                    type="button"
                    variant="outline"
                    onClick={onClose}
                    className="min-w-[140px] border-destructive text-destructive hover:bg-danger-soft hover:text-destructive"
                >
                    Hủy
                </Button>
                <Button type="submit" className="min-w-[140px]">
                    Xuất Báo Cáo
                </Button>
            </div>
        </form>
    );
}

export default ExportReportForm;
