import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface InnovationProposalFormProps {
    formData: Record<string, any>;
    onChange: React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
    errors: Record<string, any>;
}

function InnovationProposalForm({
    formData = {},
    onChange,
    errors = {},
}: InnovationProposalFormProps) {
    const fieldId = useId();
    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="mt-2 border-t border-border pt-4">
            <h3 className="mb-4 text-base font-semibold text-foreground">
                Thông tin Sáng kiến Cải tiến
            </h3>
            <div className="grid min-w-0 gap-4">
                <div className={rowClassName}>
                    <Label htmlFor={fieldId + '-innovation_name'} className={labelClassName}>
                        Tên sáng kiến (*)
                    </Label>
                    <div className="grid min-w-0 gap-1">
                        <Input
                            id={fieldId + '-innovation_name'}
                            name="innovation_name"
                            value={formData.innovation_name || ''}
                            onChange={onChange}
                            required
                            aria-invalid={!!errors.innovation_name}
                        />
                        {errors.innovation_name && (
                            <p className="text-xs text-destructive">{errors.innovation_name}</p>
                        )}
                    </div>
                </div>

                <div className={rowClassName}>
                    <Label htmlFor={fieldId + '-description'} className={labelClassName}>
                        Mô tả chi tiết
                    </Label>
                    <div className="grid min-w-0 gap-1">
                        <Textarea
                            id={fieldId + '-description'}
                            name="description"
                            value={formData.description || ''}
                            onChange={onChange}
                            rows={3}
                            aria-invalid={!!errors.description}
                        />
                        {errors.description && (
                            <p className="text-xs text-destructive">{errors.description}</p>
                        )}
                    </div>
                </div>

                <div className={rowClassName}>
                    <Label htmlFor={fieldId + '-implementer'} className={labelClassName}>
                        Người thực hiện
                    </Label>
                    <div className="grid min-w-0 gap-1">
                        <Input
                            id={fieldId + '-implementer'}
                            name="implementer"
                            value={formData.implementer || ''}
                            onChange={onChange}
                            aria-invalid={!!errors.implementer}
                        />
                        {errors.implementer && (
                            <p className="text-xs text-destructive">{errors.implementer}</p>
                        )}
                    </div>
                </div>

                <div className={rowClassName}>
                    <Label htmlFor={fieldId + '-expected_benefit'} className={labelClassName}>
                        Lợi ích dự kiến (*)
                    </Label>
                    <div className="grid min-w-0 gap-1">
                        <Textarea
                            id={fieldId + '-expected_benefit'}
                            name="expected_benefit"
                            value={formData.expected_benefit || ''}
                            onChange={onChange}
                            rows={2}
                            required
                            aria-invalid={!!errors.expected_benefit}
                        />
                        {errors.expected_benefit && (
                            <p className="text-xs text-destructive">{errors.expected_benefit}</p>
                        )}
                    </div>
                </div>

                <div className={rowClassName}>
                    <Label htmlFor={fieldId + '-expected_cost'} className={labelClassName}>
                        Chi phí dự kiến (*)
                    </Label>
                    <div className="grid min-w-0 gap-1">
                        <Input
                            id={fieldId + '-expected_cost'}
                            name="expected_cost"
                            value={formData.expected_cost || ''}
                            onChange={onChange}
                            required
                            aria-invalid={!!errors.expected_cost}
                        />
                        {errors.expected_cost && (
                            <p className="text-xs text-destructive">{errors.expected_cost}</p>
                        )}
                    </div>
                </div>

                <div className={rowClassName}>
                    <Label htmlFor={fieldId + '-implementation_time'} className={labelClassName}>
                        Thời gian thực hiện (*)
                    </Label>
                    <div className="grid min-w-0 gap-1">
                        <Input
                            id={fieldId + '-implementation_time'}
                            name="implementation_time"
                            value={formData.implementation_time || ''}
                            onChange={onChange}
                            required
                            placeholder="VD: 3 tháng, 6 tháng, 1 năm"
                            aria-invalid={!!errors.implementation_time}
                        />
                        {errors.implementation_time && (
                            <p className="text-xs text-destructive">{errors.implementation_time}</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default InnovationProposalForm;
