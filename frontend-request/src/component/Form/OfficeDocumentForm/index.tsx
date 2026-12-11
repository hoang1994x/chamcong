import { useId, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

interface FreeSoloInputProps {
    id: string;
    name: string;
    options: string[];
    value: string;
    onChange: (value: string) => void;
    error?: boolean;
}

function FreeSoloInput({ id, name, options, value, onChange, error = false }: FreeSoloInputProps) {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef<HTMLDivElement>(null);

    const isExactOption = options.includes(value);
    const filteredOptions =
        !value || isExactOption
            ? options
            : options.filter((opt) => opt.toLowerCase().includes(value.toLowerCase()));

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverAnchor asChild>
                <div ref={anchorRef} className="relative flex items-center">
                    <Input
                        id={id}
                        name={name}
                        value={value}
                        aria-invalid={error}
                        onFocus={() => setOpen(true)}
                        onChange={(e) => {
                            onChange(e.target.value);
                            setOpen(true);
                        }}
                        className="pr-8"
                    />
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        tabIndex={-1}
                        aria-label="Hiển thị gợi ý"
                        onClick={() => setOpen((prev) => !prev)}
                        className="absolute right-1.5 text-muted-foreground hover:text-foreground"
                    >
                        <ChevronDown className="size-4" aria-hidden="true" />
                    </Button>
                </div>
            </PopoverAnchor>
            <PopoverContent
                container={anchorRef.current?.closest<HTMLElement>('[role="dialog"]')}
                align="start"
                sideOffset={4}
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="max-h-56 w-[var(--radix-popover-anchor-width)] overflow-y-auto p-1"
            >
                {filteredOptions.length === 0 ? (
                    <p className="px-2 py-1.5 text-xs text-muted-foreground">
                        Không có gợi ý khớp — giữ nguyên nội dung tự nhập
                    </p>
                ) : (
                    filteredOptions.map((option) => (
                        <button
                            key={option}
                            type="button"
                            onClick={() => {
                                onChange(option);
                                setOpen(false);
                            }}
                            className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                        >
                            <Check
                                className={cn(
                                    'size-4 shrink-0',
                                    value === option ? 'opacity-100' : 'opacity-0',
                                )}
                                aria-hidden="true"
                            />
                            <span className="truncate">{option}</span>
                        </button>
                    ))
                )}
            </PopoverContent>
        </Popover>
    );
}

function OfficeDocumentForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const errors = useSelector((state: any) => state.requestFormData.errors);
    const [sealOpen, setSealOpen] = useState(false);
    const sealAnchorRef = useRef<HTMLDivElement>(null);

    const updateFields = (updates: Record<string, any>) => {
        dispatch(clearErrors());
        dispatch(
            setRequestFormData({
                ...requestFormData,
                office_document_request: {
                    ...requestFormData.office_document_request,
                    ...updates,
                },
            }),
        );
    };

    const updateField = (field: string, value: any) => {
        updateFields({ [field]: value });
    };

    // Options (đọc động từ Cài đặt form_schema)
    const documentTypes: string[] = getFieldOptions('document_type', [
        'Quyết định',
        'Công văn',
        'Thông báo',
        'Tờ trình',
        'Văn bản sao y',
        'Hợp đồng',
        'Báo cáo',
        'Hồ sơ',
        'Biên bản',
        'Ủy quyền',
        'Phiếu kiểm nghiệm',
        'Phiếu mua hàng',
    ]);
    const purposes: string[] = getFieldOptions('purpose', [
        'Ban hành nội bộ',
        'Đối tác yêu cầu',
        'Nộp cơ quan nhà nước',
    ]);
    const approvedByOptions: string[] = getFieldOptions('approved_by', [
        'Văn bản ngoài Công ty',
        'Tổng Giám đốc',
    ]);
    const sealTypes: string[] = getFieldOptions('seal_type', [
        'Dấu tròn Công ty',
        'Dấu chức danh',
        'Dấu chữ kí',
        'Dấu sao y',
    ]);

    const doc = requestFormData?.office_document_request;
    const selectedSeals: string[] = Array.isArray(doc?.seal_type) ? doc.seal_type : [];
    const sealInput: string = doc?.seal_typeInput || '';

    const toggleSealType = (option: string) => {
        const next = selectedSeals.includes(option)
            ? selectedSeals.filter((item) => item !== option)
            : [...selectedSeals, option];
        updateFields({ seal_type: next, seal_typeInput: '' });
    };

    const addCustomSealType = (rawValue: string) => {
        const trimmed = rawValue.trim();
        if (!trimmed) return;
        const next = selectedSeals.includes(trimmed) ? selectedSeals : [...selectedSeals, trimmed];
        updateFields({ seal_type: next, seal_typeInput: '' });
    };

    const removeSealType = (item: string) => {
        updateField(
            'seal_type',
            selectedSeals.filter((s) => s !== item),
        );
    };

    const filteredSealOptions = !sealInput.trim()
        ? sealTypes
        : sealTypes.filter((opt) => opt.toLowerCase().includes(sealInput.trim().toLowerCase()));
    const canAddCustomSeal =
        sealInput.trim().length > 0 &&
        !sealTypes.includes(sealInput.trim()) &&
        !selectedSeals.includes(sealInput.trim());

    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-4">
            {/* Loại văn bản */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-document_type'} className={labelClassName}>
                    Loại văn bản: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <FreeSoloInput
                        id={fieldId + '-document_type'}
                        name="document_type"
                        options={documentTypes}
                        value={doc?.document_type || ''}
                        onChange={(val) => updateField('document_type', val)}
                        error={!!errors?.document_type}
                    />
                    {errors?.document_type && (
                        <p className="text-xs text-destructive">{errors.document_type}</p>
                    )}
                </div>
            </div>

            {/* Số công văn */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-document_number'} className={labelClassName}>
                    Số công văn:
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-document_number'}
                        name="document_number"
                        value={doc?.document_number || ''}
                        onChange={(e) => updateField('document_number', e.target.value)}
                        aria-invalid={!!errors?.document_number}
                    />
                    {errors?.document_number && (
                        <p className="text-xs text-destructive">{errors.document_number}</p>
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
                        value={doc?.document_name || ''}
                        onChange={(e) => updateField('document_name', e.target.value)}
                        aria-invalid={!!errors?.document_name}
                    />
                    {errors?.document_name && (
                        <p className="text-xs text-destructive">{errors.document_name}</p>
                    )}
                </div>
            </div>

            {/* Ngày ban hành */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-issue_date'} className={labelClassName}>
                    Ngày ban hành: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-issue_date'}
                        name="issue_date"
                        type="date"
                        value={doc?.issue_date || ''}
                        onChange={(e) => updateField('issue_date', e.target.value)}
                        aria-invalid={!!errors?.issue_date}
                    />
                    {errors?.issue_date && (
                        <p className="text-xs text-destructive">{errors.issue_date}</p>
                    )}
                </div>
            </div>

            {/* Số bản sao */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-copy_count'} className={labelClassName}>
                    Số bản đóng dấu/bản sao(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-copy_count'}
                        name="copy_count"
                        type="number"
                        value={doc?.copy_count ?? ''}
                        onChange={(e) => updateField('copy_count', e.target.value)}
                        min={1}
                        aria-invalid={!!errors?.copy_count}
                    />
                    {errors?.copy_count && (
                        <p className="text-xs text-destructive">{errors.copy_count}</p>
                    )}
                </div>
            </div>

            {/* Mục đích sử dụng */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-purpose'} className={labelClassName}>
                    Mục đích sử dụng: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <FreeSoloInput
                        id={fieldId + '-purpose'}
                        name="purpose"
                        options={purposes}
                        value={doc?.purpose || ''}
                        onChange={(val) => updateField('purpose', val)}
                        error={!!errors?.purpose}
                    />
                    {errors?.purpose && (
                        <p className="text-xs text-destructive">{errors.purpose}</p>
                    )}
                </div>
            </div>

            {/* Người ký duyệt */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-approved_by'} className={labelClassName}>
                    Người ký duyệt: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <FreeSoloInput
                        id={fieldId + '-approved_by'}
                        name="approved_by"
                        options={approvedByOptions}
                        value={doc?.approved_by || ''}
                        onChange={(val) => updateField('approved_by', val)}
                        error={!!errors?.approved_by}
                    />
                    {errors?.approved_by && (
                        <p className="text-xs text-destructive">{errors.approved_by}</p>
                    )}
                </div>
            </div>

            {/* Loại con dấu sử dụng */}
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-seal_type'} className={labelClassName}>
                    Loại con dấu sử dụng: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Popover open={sealOpen} onOpenChange={setSealOpen}>
                        <PopoverAnchor asChild>
                            <div
                                ref={sealAnchorRef}
                                className={cn(
                                    'flex min-h-9 w-full flex-wrap items-center gap-1.5 rounded-md border border-input bg-card px-2.5 py-1.5 shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50',
                                    errors?.seal_type && 'border-destructive',
                                )}
                            >
                                {selectedSeals.map((seal) => (
                                    <Badge
                                        key={seal}
                                        variant="secondary"
                                        className="gap-1 bg-info-soft pr-1 text-info"
                                    >
                                        <span>{seal}</span>
                                        <button
                                            type="button"
                                            aria-label={`Xóa ${seal}`}
                                            onClick={() => removeSealType(seal)}
                                            className="rounded-full p-0.5 hover:bg-black/10"
                                        >
                                            <X className="size-3" aria-hidden="true" />
                                        </button>
                                    </Badge>
                                ))}
                                <input
                                    id={fieldId + '-seal_type'}
                                    value={sealInput}
                                    placeholder={
                                        selectedSeals.length === 0 ? 'Chọn hoặc nhập loại con dấu...' : ''
                                    }
                                    onFocus={() => setSealOpen(true)}
                                    onChange={(e) => {
                                        updateField('seal_typeInput', e.target.value);
                                        setSealOpen(true);
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && sealInput.trim()) {
                                            e.preventDefault();
                                            addCustomSealType(sealInput);
                                        }
                                    }}
                                    className="min-w-[120px] flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    tabIndex={-1}
                                    aria-label="Hiển thị gợi ý loại con dấu"
                                    onClick={() => setSealOpen((prev) => !prev)}
                                    className="ml-auto text-muted-foreground hover:text-foreground"
                                >
                                    <ChevronDown className="size-4" aria-hidden="true" />
                                </Button>
                            </div>
                        </PopoverAnchor>
                        <PopoverContent
                            container={sealAnchorRef.current?.closest<HTMLElement>(
                                '[role="dialog"]',
                            )}
                            align="start"
                            sideOffset={4}
                            onOpenAutoFocus={(e) => e.preventDefault()}
                            className="max-h-56 w-[var(--radix-popover-anchor-width)] overflow-y-auto p-1"
                        >
                            {filteredSealOptions.map((option) => {
                                const isSelected = selectedSeals.includes(option);
                                return (
                                    <button
                                        key={option}
                                        type="button"
                                        onClick={() => toggleSealType(option)}
                                        className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                                    >
                                        <Check
                                            className={cn(
                                                'size-4 shrink-0',
                                                isSelected ? 'opacity-100' : 'opacity-0',
                                            )}
                                            aria-hidden="true"
                                        />
                                        <span className="truncate">{option}</span>
                                    </button>
                                );
                            })}
                            {canAddCustomSeal && (
                                <button
                                    type="button"
                                    onClick={() => addCustomSealType(sealInput)}
                                    className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm text-primary hover:bg-accent"
                                >
                                    <Plus className="size-4 shrink-0" aria-hidden="true" />
                                    <span className="truncate">Thêm "{sealInput.trim()}"</span>
                                </button>
                            )}
                        </PopoverContent>
                    </Popover>
                    {errors?.seal_type && (
                        <p className="text-xs text-destructive">{errors.seal_type}</p>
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
                        value={doc?.other_requirements || ''}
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

export default OfficeDocumentForm;
