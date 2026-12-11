import { useId, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Check, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import DateTimeInput from '../../SharedComponent/DateTimeInput';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

function NotarizationRequetsForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const errors = useSelector((state: any) => state.requestFormData.errors);
    const [docTypeOpen, setDocTypeOpen] = useState(false);
    const docTypeAnchorRef = useRef<HTMLDivElement>(null);

    const updateField = (field: string, value: string) => {
        dispatch(clearErrors());
        dispatch(
            setRequestFormData({
                ...requestFormData,
                notarization_request: {
                    ...requestFormData.notarization_request,
                    [field]: value,
                },
            }),
        );
    };

    // Options (đọc động từ Cài đặt form_schema)
    const documentTypes: string[] = getFieldOptions('document_type', [
        'Sao y nội bộ',
        'Công chứng cơ quan có thẩm quyền',
    ]);

    const notarization = requestFormData?.notarization_request;
    const currentDocType = notarization?.document_type || '';
    const isExactDocType = documentTypes.includes(currentDocType);
    const filteredDocTypes =
        !currentDocType || isExactDocType
            ? documentTypes
            : documentTypes.filter((opt) =>
                  opt.toLowerCase().includes(currentDocType.toLowerCase()),
              );

    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-4">
            {/* Loại văn bản */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-document_type'} className={labelClassName}>
                    Loại đề nghị: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Popover open={docTypeOpen} onOpenChange={setDocTypeOpen}>
                        <PopoverAnchor asChild>
                            <div ref={docTypeAnchorRef} className="relative flex items-center">
                                <Input
                                    id={fieldId + '-document_type'}
                                    name="document_type"
                                    value={currentDocType}
                                    aria-invalid={!!errors?.document_type}
                                    onFocus={() => setDocTypeOpen(true)}
                                    onChange={(e) => {
                                        updateField('document_type', e.target.value);
                                        setDocTypeOpen(true);
                                    }}
                                    className="pr-8"
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    tabIndex={-1}
                                    aria-label="Hiển thị gợi ý loại đề nghị"
                                    onClick={() => setDocTypeOpen((prev) => !prev)}
                                    className="absolute right-1.5 text-muted-foreground hover:text-foreground"
                                >
                                    <ChevronDown className="size-4" aria-hidden="true" />
                                </Button>
                            </div>
                        </PopoverAnchor>
                        <PopoverContent
                            container={docTypeAnchorRef.current?.closest<HTMLElement>(
                                '[role="dialog"]',
                            )}
                            align="start"
                            sideOffset={4}
                            onOpenAutoFocus={(e) => e.preventDefault()}
                            className="max-h-56 w-[var(--radix-popover-anchor-width)] overflow-y-auto p-1"
                        >
                            {filteredDocTypes.length === 0 ? (
                                <p className="px-2 py-1.5 text-xs text-muted-foreground">
                                    Không có gợi ý khớp — giữ nguyên nội dung tự nhập
                                </p>
                            ) : (
                                filteredDocTypes.map((option) => (
                                    <button
                                        key={option}
                                        type="button"
                                        onClick={() => {
                                            updateField('document_type', option);
                                            setDocTypeOpen(false);
                                        }}
                                        className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                                    >
                                        <Check
                                            className={cn(
                                                'size-4 shrink-0',
                                                currentDocType === option ? 'opacity-100' : 'opacity-0',
                                            )}
                                            aria-hidden="true"
                                        />
                                        <span className="truncate">{option}</span>
                                    </button>
                                ))
                            )}
                        </PopoverContent>
                    </Popover>
                    {errors?.document_type && (
                        <p className="text-xs text-destructive">{errors.document_type}</p>
                    )}
                </div>
            </div>

            {/* Số công văn */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-official_number'} className={labelClassName}>
                    Số công văn:
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-official_number'}
                        name="official_number"
                        value={notarization?.official_number || ''}
                        onChange={(e) => updateField('official_number', e.target.value)}
                        aria-invalid={!!errors?.official_number}
                    />
                    {errors?.official_number && (
                        <p className="text-xs text-destructive">{errors.official_number}</p>
                    )}
                </div>
            </div>

            {/* Tên văn bản */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-document_name'} className={labelClassName}>
                    Tên văn bản/Tóm tắt nội dung(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-document_name'}
                        name="document_name"
                        value={notarization?.document_name || ''}
                        onChange={(e) => updateField('document_name', e.target.value)}
                        aria-invalid={!!errors?.document_name}
                    />
                    {errors?.document_name && (
                        <p className="text-xs text-destructive">{errors.document_name}</p>
                    )}
                </div>
            </div>

            {/* Số bản sao */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-copies'} className={labelClassName}>
                    Số bản sao(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-copies'}
                        name="copies"
                        type="number"
                        value={notarization?.copies ?? ''}
                        onChange={(e) => updateField('copies', e.target.value)}
                        min={1}
                        aria-invalid={!!errors?.copies}
                    />
                    {errors?.copies && (
                        <p className="text-xs text-destructive">{errors.copies}</p>
                    )}
                </div>
            </div>

            {/* Thời gian cần */}
            <div className={rowClassName}>
                <Label className={labelClassName}>Thời gian cần: (*)</Label>
                <DateTimeInput
                    name="required_time"
                    value={notarization?.required_time || ''}
                    onChange={(e) => updateField('required_time', e.target.value)}
                    error={!!errors?.required_time}
                    helperText={errors?.required_time || ''}
                />
            </div>

            {/* Mục đích sử dụng */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-purpose'} className={labelClassName}>
                    Mục đích sử dụng(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-purpose'}
                        name="purpose"
                        value={notarization?.purpose || ''}
                        onChange={(e) => updateField('purpose', e.target.value)}
                        aria-invalid={!!errors?.purpose}
                    />
                    {errors?.purpose && (
                        <p className="text-xs text-destructive">{errors.purpose}</p>
                    )}
                </div>
            </div>

            {/* Yêu cầu khác */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-other_requirements'} className={labelClassName}>
                    Yêu cầu khác:
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={fieldId + '-other_requirements'}
                        name="other_requirements"
                        rows={2}
                        value={notarization?.other_requirements || ''}
                        onChange={(e) => updateField('other_requirements', e.target.value)}
                        aria-invalid={!!errors?.other_requirements}
                    />
                    {errors?.other_requirements && (
                        <p className="text-xs text-destructive">{errors.other_requirements}</p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default NotarizationRequetsForm;
