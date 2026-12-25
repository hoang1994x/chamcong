import { ChangeEvent, useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { numberToVietnameseWords, formatNumberWithCommas, parseFormattedNumber } from '../../../utils/numberToWords';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

function RecruitmentForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const errors = useSelector((state: any) => state.requestFormData.errors);

    const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        dispatch(clearErrors());
        const { name, value } = event.target;

        // Special handling for salary fields
        if (name === 'probation_salary_text' || name === 'official_salary_text') {
            // Format the input value with commas
            const formattedValue = formatNumberWithCommas(value);
            // Convert to number for storage
            const numericValue = parseFormattedNumber(formattedValue);

            const salaryField = name === 'probation_salary_text' ? 'probation_salary' : 'official_salary';

            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    recruitment_request: {
                        ...requestFormData.recruitment_request,
                        [name]: formattedValue,
                        [salaryField]: numericValue,
                    },
                }),
            );
            return;
        }

        dispatch(
            setRequestFormData({
                ...requestFormData,
                recruitment_request: {
                    ...requestFormData.recruitment_request,
                    [name]: value,
                },
            }),
        );
    };

    const handleSelectChange = (name: string, value: string) => {
        dispatch(clearErrors());
        dispatch(
            setRequestFormData({
                ...requestFormData,
                recruitment_request: {
                    ...requestFormData.recruitment_request,
                    [name]: value,
                },
            }),
        );
    };

    // Get amount in words for helper text
    const probationSalaryInWords = () => {
        const amount = requestFormData?.recruitment_request?.probation_salary;
        if (!amount || amount === 0) return '';
        return numberToVietnameseWords(amount);
    };

    const officialSalaryInWords = () => {
        const amount = requestFormData?.recruitment_request?.official_salary;
        if (!amount || amount === 0) return '';
        return numberToVietnameseWords(amount);
    };

    // Options cho các dropdown (đọc động từ Cài đặt form_schema)
    const educationLevels = getFieldOptions('education_level', [
        'Tốt nghiệp THCS',
        'Tốt nghiệp THPT',
        'Trung cấp',
        'Cao đẳng',
        'Đại học',
        'Thạc sĩ',
        'Tiến sĩ',
    ]);

    const contractTypes = getFieldOptions('contract_type', ['HĐ Lao động', 'HĐ thuê khoán', 'HĐ thời vụ']);

    const genderOptions = getFieldOptions('gender', ['Nam', 'Nữ', 'Không yêu cầu']);

    const recruitmentReasons = getFieldOptions('recruitment_reason', ['Thay thế', 'Bổ sung', 'Thêm mới']);

    const workingHoursOptions = getFieldOptions('working_hours', ['Hành chính', 'Theo Ca', 'Thoả thuận']);

    const foreignLanguages = getFieldOptions('foreign_language', [
        'Không yêu cầu',
        'Tiếng Anh cơ bản',
        'Tiếng Anh giao tiếp',
        'Tiếng Anh thành thạo',
        'Tiếng Trung',
        'Tiếng Nhật',
        'Tiếng Hàn',
    ]);

    const computerSkills = getFieldOptions('computer_skill', ['Không yêu cầu', 'Tin học cơ bản', 'Lập trình']);

    const recruitment = requestFormData?.recruitment_request || {};
    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm leading-snug sm:min-h-9';

    const renderSelectRow = (name: string, label: string, options: string[]) => {
        const inputId = `${fieldId}-${name}`;
        const errorMessage = errors?.[name] || '';
        const errorId = errorMessage ? `${inputId}-error` : undefined;
        const safeOptions = options.filter((opt) => opt !== '');

        return (
            <div className={rowClassName}>
                <Label htmlFor={inputId} className={labelClassName}>
                    {label}
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Select
                        value={recruitment[name] || ''}
                        onValueChange={(value) => handleSelectChange(name, value)}
                    >
                        <SelectTrigger
                            id={inputId}
                            className="w-full"
                            aria-invalid={!!errorMessage}
                            aria-describedby={errorId}
                        >
                            <SelectValue placeholder="Chọn..." />
                        </SelectTrigger>
                        <SelectContent>
                            {safeOptions.map((option) => (
                                <SelectItem key={option} value={option}>
                                    {option}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errorMessage && (
                        <p id={errorId} className="text-xs text-destructive">
                            {errorMessage}
                        </p>
                    )}
                </div>
            </div>
        );
    };

    const renderInputRow = (
        name: string,
        label: string,
        options?: { type?: string; min?: number; max?: number; placeholder?: string },
    ) => {
        const inputId = `${fieldId}-${name}`;
        const errorMessage = errors?.[name] || '';
        const errorId = errorMessage ? `${inputId}-error` : undefined;

        return (
            <div className={rowClassName}>
                <Label htmlFor={inputId} className={labelClassName}>
                    {label}
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={inputId}
                        name={name}
                        type={options?.type || 'text'}
                        min={options?.min}
                        max={options?.max}
                        placeholder={options?.placeholder}
                        value={recruitment[name] || ''}
                        onChange={handleChange}
                        aria-invalid={!!errorMessage}
                        aria-describedby={errorId}
                    />
                    {errorMessage && (
                        <p id={errorId} className="text-xs text-destructive">
                            {errorMessage}
                        </p>
                    )}
                </div>
            </div>
        );
    };

    const renderSalaryRow = (name: string, label: string, wordsHelperText: string) => {
        const inputId = `${fieldId}-${name}`;
        const errorMessage = errors?.[name] || '';
        const errorId = errorMessage ? `${inputId}-error` : undefined;

        return (
            <div className={rowClassName}>
                <Label htmlFor={inputId} className={labelClassName}>
                    {label}
                </Label>
                <div className="grid min-w-0 gap-1">
                    <div className="relative">
                        <Input
                            id={inputId}
                            name={name}
                            value={recruitment[name] || ''}
                            onChange={handleChange}
                            className="pr-12"
                            aria-invalid={!!errorMessage}
                            aria-describedby={errorId}
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
                            vnđ
                        </span>
                    </div>
                    {errorMessage ? (
                        <p id={errorId} className="text-xs text-destructive">
                            {errorMessage}
                        </p>
                    ) : wordsHelperText ? (
                        <p className="text-xs text-muted-foreground">{wordsHelperText}</p>
                    ) : null}
                </div>
            </div>
        );
    };

    const renderTextareaRow = (name: string, label: string, rows: number, className?: string) => {
        const inputId = `${fieldId}-${name}`;
        const errorMessage = errors?.[name] || '';
        const errorId = errorMessage ? `${inputId}-error` : undefined;

        return (
            <div className={rowClassName}>
                <Label htmlFor={inputId} className={labelClassName}>
                    {label}
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={inputId}
                        name={name}
                        rows={rows}
                        className={className}
                        value={recruitment[name] || ''}
                        onChange={handleChange}
                        aria-invalid={!!errorMessage}
                        aria-describedby={errorId}
                    />
                    {errorMessage && (
                        <p id={errorId} className="text-xs text-destructive">
                            {errorMessage}
                        </p>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="grid min-w-0 gap-4">
            {renderInputRow('position', 'Vị trí tuyển dụng: (*)')}
            {renderInputRow('quantity', 'Số lượng: (*)', { type: 'number', min: 1, max: 100 })}
            {renderInputRow('probation_start_date', 'Ngày dự kiến thử việc: (*)', { type: 'date' })}
            {renderSalaryRow('probation_salary_text', 'Lương thử việc: (*)', probationSalaryInWords())}
            {renderSalaryRow('official_salary_text', 'Lương chính thức: (*)', officialSalaryInWords())}
            {renderSelectRow('recruitment_reason', 'Lý do tuyển dụng: (*)', recruitmentReasons)}
            {renderSelectRow('education_level', 'Trình độ học vấn: (*)', educationLevels)}
            {renderInputRow('major', 'Chuyên ngành(*):')}
            {renderSelectRow('foreign_language', 'Ngoại ngữ(*):', foreignLanguages)}
            {renderSelectRow('computer_skill', 'Tin học(*):', computerSkills)}
            {renderInputRow('experience', 'Kinh nghiệm(*):', { placeholder: 'Ví dụ: 2-3 năm vị trí tương đương' })}
            {renderSelectRow('contract_type', 'Loại hợp đồng: (*)', contractTypes)}
            {renderSelectRow('gender', 'Giới tính(*):', genderOptions)}
            {renderInputRow('age_range', 'Độ tuổi(*):', { placeholder: 'Ví dụ: 22-35 tuổi' })}
            {renderInputRow('work_location', 'Địa điểm làm việc: (*)')}
            {renderSelectRow('working_hours', 'Thời gian làm việc: (*)', workingHoursOptions)}
            {renderTextareaRow('job_description', 'Mô tả công việc:', 3, 'max-h-40')}
            {renderTextareaRow('other_requirements', 'Yêu cầu khác:', 2, 'max-h-28')}
        </div>
    );
}

export default RecruitmentForm;
