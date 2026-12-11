import { useId, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import dayjs from 'dayjs';
import { Check, ChevronDown, ChevronsUpDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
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
    placeholder?: string;
}

function FreeSoloInput({
    id,
    name,
    options,
    value,
    onChange,
    error = false,
    placeholder,
}: FreeSoloInputProps) {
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
                        placeholder={placeholder}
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

function MeetingRoomRequestForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const errors = useSelector((state: any) => state.requestFormData.errors);
    const [equipmentOpen, setEquipmentOpen] = useState(false);
    const equipmentTriggerRef = useRef<HTMLButtonElement>(null);

    const updateField = (name: string, value: any) => {
        dispatch(clearErrors());
        dispatch(
            setRequestFormData({
                ...requestFormData,
                meeting_room_request: {
                    ...requestFormData.meeting_room_request,
                    [name]: value,
                },
            }),
        );
    };

    const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        updateField(event.target.name, event.target.value);
    };

    const toggleEquipment = (equipment: string) => {
        const current: string[] = requestFormData?.meeting_room_request?.equipment_requirements || [];
        const next = current.includes(equipment)
            ? current.filter((item) => item !== equipment)
            : [...current, equipment];
        updateField('equipment_requirements', next);
    };

    const locations: string[] = getFieldOptions('location', ['Văn Phòng Hà Nội', 'Nhà Máy Bắc Ninh']);

    const roomNames: string[] = getFieldOptions('room_name', [
        'Phòng khách VP',
        'Phòng họp VP',
        'Phòng họp tầng 1 BN',
        'Phòng họp tầng 2 BN',
        'Hội trường tầng 3 BN',
    ]);

    const purposeOptions: string[] = getFieldOptions('purpose', [
        'Họp nội bộ',
        'Họp đối tác',
        'Tiếp khách',
        'Phỏng vấn',
    ]);

    const equipmentOptions: string[] = getFieldOptions('equipment_requirements', [
        'Máy chiếu',
        'Micro',
        'Loa',
        'Bảng viết',
        'Laptop',
        'Máy in',
        'Điều hòa',
        'Không cần',
    ]);

    const meetingRoom = requestFormData?.meeting_room_request;
    const selectedEquipment: string[] = meetingRoom?.equipment_requirements || [];
    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[150px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-4">
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-usage_date'} className={labelClassName}>
                    Ngày sử dụng: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-usage_date'}
                        name="usage_date"
                        type="date"
                        value={meetingRoom?.usage_date || ''}
                        onChange={handleChange}
                        min={dayjs().format('YYYY-MM-DD')}
                        aria-invalid={!!errors?.usage_date}
                    />
                    {errors?.usage_date && (
                        <p className="text-xs text-destructive">{errors.usage_date}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-start_time'} className={labelClassName}>
                    Thời gian bắt đầu: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-start_time'}
                        name="start_time"
                        type="time"
                        value={meetingRoom?.start_time || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.start_time}
                    />
                    {errors?.start_time && (
                        <p className="text-xs text-destructive">{errors.start_time}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-end_time'} className={labelClassName}>
                    Thời gian kết thúc: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-end_time'}
                        name="end_time"
                        type="time"
                        value={meetingRoom?.end_time || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.end_time}
                    />
                    {errors?.end_time && (
                        <p className="text-xs text-destructive">{errors.end_time}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-location'} className={labelClassName}>
                    Vị trí: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <FreeSoloInput
                        id={fieldId + '-location'}
                        name="location"
                        options={locations}
                        value={meetingRoom?.location || ''}
                        onChange={(val) => updateField('location', val)}
                        error={!!errors?.location}
                    />
                    {errors?.location && (
                        <p className="text-xs text-destructive">{errors.location}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-room_name'} className={labelClassName}>
                    Tên phòng(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <FreeSoloInput
                        id={fieldId + '-room_name'}
                        name="room_name"
                        options={roomNames}
                        value={meetingRoom?.room_name || ''}
                        onChange={(val) => updateField('room_name', val)}
                        error={!!errors?.room_name}
                    />
                    {errors?.room_name && (
                        <p className="text-xs text-destructive">{errors.room_name}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-purpose'} className={labelClassName}>
                    Mục đích: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <FreeSoloInput
                        id={fieldId + '-purpose'}
                        name="purpose"
                        options={purposeOptions}
                        value={meetingRoom?.purpose || ''}
                        onChange={(val) => updateField('purpose', val)}
                        error={!!errors?.purpose}
                    />
                    {errors?.purpose && (
                        <p className="text-xs text-destructive">{errors.purpose}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-participant_count'} className={labelClassName}>
                    Số người tham gia: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-participant_count'}
                        name="participant_count"
                        type="number"
                        value={meetingRoom?.participant_count ?? ''}
                        onChange={handleChange}
                        min={1}
                        max={100}
                        aria-invalid={!!errors?.participant_count}
                    />
                    {errors?.participant_count && (
                        <p className="text-xs text-destructive">{errors.participant_count}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-equipment_requirements'} className={labelClassName}>
                    Yêu cầu thiết bị:
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Popover open={equipmentOpen} onOpenChange={setEquipmentOpen}>
                        <PopoverTrigger asChild>
                            <Button
                                ref={equipmentTriggerRef}
                                id={fieldId + '-equipment_requirements'}
                                type="button"
                                variant="outline"
                                role="combobox"
                                aria-expanded={equipmentOpen}
                                aria-invalid={!!errors?.equipment_requirements}
                                className={cn(
                                    'h-auto min-h-9 w-full justify-between bg-card px-3 py-1.5 font-normal',
                                    errors?.equipment_requirements && 'border-destructive',
                                )}
                            >
                                <div className="flex flex-wrap gap-1">
                                    {selectedEquipment.length > 0 ? (
                                        selectedEquipment.map((item) => (
                                            <Badge
                                                key={item}
                                                variant="secondary"
                                                className="bg-info-soft text-info"
                                            >
                                                {item}
                                            </Badge>
                                        ))
                                    ) : (
                                        <span className="text-muted-foreground">Chọn thiết bị...</span>
                                    )}
                                </div>
                                <ChevronsUpDown
                                    className="size-4 shrink-0 opacity-50"
                                    aria-hidden="true"
                                />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent
                            container={equipmentTriggerRef.current?.closest<HTMLElement>(
                                '[role="dialog"]',
                            )}
                            align="start"
                            className="max-h-56 w-[var(--radix-popover-trigger-width)] overflow-y-auto p-1"
                        >
                            {equipmentOptions.map((equipment) => {
                                const isSelected = selectedEquipment.includes(equipment);
                                return (
                                    <button
                                        key={equipment}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        onClick={() => toggleEquipment(equipment)}
                                        className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                                    >
                                        <Check
                                            className={cn(
                                                'size-4 shrink-0',
                                                isSelected ? 'opacity-100' : 'opacity-0',
                                            )}
                                            aria-hidden="true"
                                        />
                                        <span className="truncate">{equipment}</span>
                                    </button>
                                );
                            })}
                        </PopoverContent>
                    </Popover>
                    {errors?.equipment_requirements && (
                        <p className="text-xs text-destructive">
                            {errors.equipment_requirements}
                        </p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-additional_notes'} className={labelClassName}>
                    Ghi chú thêm:
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={fieldId + '-additional_notes'}
                        name="additional_notes"
                        rows={2}
                        value={meetingRoom?.additional_notes || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.additional_notes}
                    />
                    {errors?.additional_notes && (
                        <p className="text-xs text-destructive">{errors.additional_notes}</p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default MeetingRoomRequestForm;
