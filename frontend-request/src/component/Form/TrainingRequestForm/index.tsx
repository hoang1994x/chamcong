import { useEffect, useId, useMemo, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import SearchableSelect, { type SearchableSelectOption } from '@/component/SharedComponent/SearchableSelect';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import DateTimeInput from '../../SharedComponent/DateTimeInput';
import { formatNumberWithCommas, parseFormattedNumber } from '../../../utils/numberToWords';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

const createRandomId = () => Math.floor(Math.random() * 100000);

interface ParticipantRow {
    id: number;
    employee_code: string;
    employee_name: string;
    department: string;
    position: string;
    phone_number: string;
    email: string;
    isNew: boolean;
}

function TrainingRequestForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const errors = useSelector((state: any) => state.requestFormData.errors);
    const rawUsers = useSelector((state: any) => state.users.users);
    const users = useMemo(
        () => (Array.isArray(rawUsers) ? rawUsers : rawUsers?.result || rawUsers?.data || []),
        [rawUsers],
    );

    // State cho danh sách người tham gia
    const [participants, setParticipants] = useState<ParticipantRow[]>([]);

    // Cập nhật participants vào Redux
    useEffect(() => {
        dispatch(
            setRequestFormData({
                ...requestFormData,
                training_request: {
                    ...requestFormData.training_request,
                    participants: participants,
                },
            }),
        );
        dispatch(clearErrors());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [participants]);

    const updateTrainingField = (name: string, value: string) => {
        dispatch(clearErrors());

        const newTrainingRequest: any = {
            ...requestFormData.training_request,
            [name]: value,
        };

        // Xử lý format số tiền (luôn là VNĐ)
        if (name === 'budgetText') {
            const formattedValue = formatNumberWithCommas(value);
            const numericValue = parseFormattedNumber(formattedValue);
            newTrainingRequest.budgetText = formattedValue;
            newTrainingRequest.budget = numericValue;
            newTrainingRequest.currency = 'VND'; // Luôn là VNĐ
        }

        dispatch(
            setRequestFormData({
                ...requestFormData,
                training_request: newTrainingRequest,
            }),
        );
    };

    const handleChange = (event: { target: { name: string; value: string } }) => {
        const { name, value } = event.target;
        updateTrainingField(name, value);
    };

    const trainingModes = getFieldOptions('training_mode', [
        'Trực tiếp (Offline)',
        'Trực tuyến (Online)',
        'Kết hợp (Hybrid)',
    ]);

    const trainingLocationTypes = getFieldOptions('training_location_type', ['Bên trong', 'Bên ngoài', 'Tại bộ phận']);

    const trainerTypes = getFieldOptions('trainer_type', ['Giảng viên nội bộ', 'Giảng viên bên ngoài']);

    const baseUserOptions: SearchableSelectOption<any>[] = useMemo(() => {
        const seen = new Set<string>();
        const opts: SearchableSelectOption<any>[] = [];
        for (const u of users) {
            if (!u?.name) continue;
            const key = String(u.id ?? u.employee_code ?? u.name);
            if (seen.has(key)) continue;
            seen.add(key);
            opts.push({
                value: key,
                label: u.name,
                description: [u.employee_code, u.department, u.email].filter(Boolean).join(' • ') || undefined,
                raw: u,
            });
        }
        return opts;
    }, [users]);

    const handleAddParticipant = () => {
        setParticipants((oldRows) => [
            ...oldRows,
            {
                id: createRandomId(),
                employee_code: '',
                employee_name: '',
                department: '',
                position: '',
                phone_number: '',
                email: '',
                isNew: false,
            },
        ]);
    };

    const handleDeleteParticipant = (id: number) => {
        setParticipants((oldRows) => oldRows.filter((row) => row.id !== id));
    };

    const handleParticipantFieldChange = (id: number, field: keyof ParticipantRow, value: string) => {
        setParticipants((oldRows) =>
            oldRows.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
        );
    };

    const handleParticipantSelectUser = (
        id: number,
        selectedValue: string,
        option?: SearchableSelectOption<any>,
    ) => {
        setParticipants((oldRows) =>
            oldRows.map((row) => {
                if (row.id !== id) return row;
                if (!selectedValue) {
                    return {
                        ...row,
                        employee_code: '',
                        employee_name: '',
                        department: '',
                        position: '',
                        phone_number: '',
                        email: '',
                    };
                }
                const matchedUser =
                    option?.raw ||
                    users.find(
                        (u: any) =>
                            String(u.id ?? u.employee_code ?? u.name) === selectedValue ||
                            u.name === selectedValue,
                    );
                if (matchedUser) {
                    return {
                        ...row,
                        employee_code: matchedUser.employee_code || '',
                        employee_name: matchedUser.name || '',
                        department: matchedUser.department || '',
                        position: matchedUser.position || '',
                        phone_number: matchedUser.phoneNumber || '',
                        email: matchedUser.email || '',
                    };
                }
                return {
                    ...row,
                    employee_name: selectedValue,
                };
            }),
        );
    };

    const training = requestFormData?.training_request;
    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-3">
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-course_name'}>
                    Tên khóa đào tạo (*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-course_name'}
                        name="course_name"
                        value={training?.course_name || ''}
                        onChange={handleChange}
                        required
                        aria-invalid={!!errors?.course_name}
                    />
                    {errors?.course_name && <p className="text-xs text-destructive">{errors.course_name}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-training_provider'}>
                    Đơn vị đào tạo(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-training_provider'}
                        name="training_provider"
                        value={training?.training_provider || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.training_provider}
                    />
                    {errors?.training_provider && (
                        <p className="text-xs text-destructive">{errors.training_provider}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName}>Thời gian bắt đầu(*):</Label>
                <DateTimeInput
                    name="start_time"
                    value={training?.start_time || ''}
                    onChange={handleChange}
                    error={!!errors?.start_time}
                    helperText={errors?.start_time || ''}
                />
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName}>Thời gian kết thúc(*):</Label>
                <DateTimeInput
                    name="end_time"
                    value={training?.end_time || ''}
                    onChange={handleChange}
                    minDateTime={training?.start_time}
                    error={!!errors?.end_time}
                    helperText={errors?.end_time || ''}
                />
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-session_count'}>
                    Số buổi học(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-session_count'}
                        name="session_count"
                        type="number"
                        min={1}
                        value={training?.session_count || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.session_count}
                    />
                    {errors?.session_count && <p className="text-xs text-destructive">{errors.session_count}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-budgetText'}>
                    Ngân sách dự kiến(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-budgetText'}
                        name="budgetText"
                        value={training?.budgetText || ''}
                        onChange={handleChange}
                        placeholder="Nhập số tiền (VNĐ)"
                        aria-invalid={!!errors?.budgetText}
                    />
                    {errors?.budgetText && <p className="text-xs text-destructive">{errors.budgetText}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-training_mode'}>
                    Hình thức đào tạo(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Select
                        value={training?.training_mode || ''}
                        onValueChange={(value) => updateTrainingField('training_mode', value)}
                    >
                        <SelectTrigger
                            id={fieldId + '-training_mode'}
                            className="w-full bg-card"
                            aria-invalid={!!errors?.training_mode}
                        >
                            <SelectValue placeholder="Chọn hình thức đào tạo" />
                        </SelectTrigger>
                        <SelectContent>
                            {trainingModes.map((mode) => (
                                <SelectItem key={mode} value={mode}>
                                    {mode}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.training_mode && <p className="text-xs text-destructive">{errors.training_mode}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-training_location_type'}>
                    Hình thức đào tạo(**):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Select
                        value={training?.training_location_type || ''}
                        onValueChange={(value) => updateTrainingField('training_location_type', value)}
                    >
                        <SelectTrigger
                            id={fieldId + '-training_location_type'}
                            className="w-full bg-card"
                            aria-invalid={!!errors?.training_location_type}
                        >
                            <SelectValue placeholder="Chọn địa điểm đào tạo" />
                        </SelectTrigger>
                        <SelectContent>
                            {trainingLocationTypes.map((location) => (
                                <SelectItem key={location} value={location}>
                                    {location}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.training_location_type && (
                        <p className="text-xs text-destructive">{errors.training_location_type}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-trainer_type'}>
                    Loại giảng viên(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Select
                        value={training?.trainer_type || ''}
                        onValueChange={(value) => updateTrainingField('trainer_type', value)}
                    >
                        <SelectTrigger
                            id={fieldId + '-trainer_type'}
                            className="w-full bg-card"
                            aria-invalid={!!errors?.trainer_type}
                        >
                            <SelectValue placeholder="Chọn loại giảng viên" />
                        </SelectTrigger>
                        <SelectContent>
                            {trainerTypes.map((type) => (
                                <SelectItem key={type} value={type}>
                                    {type}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.trainer_type && <p className="text-xs text-destructive">{errors.trainer_type}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-necessity'}>
                    Tính cấp thiết(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={fieldId + '-necessity'}
                        name="necessity"
                        rows={3}
                        value={training?.necessity || ''}
                        onChange={handleChange}
                        placeholder="Viết ngắn gọn 3-5 dòng nêu rõ kiến thức/kỹ năng còn thiếu, ảnh hưởng đến công việc hiện tại và lý do tham gia đào tạo"
                        aria-invalid={!!errors?.necessity}
                    />
                    {errors?.necessity && <p className="text-xs text-destructive">{errors.necessity}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-training_goal'}>
                    Mục tiêu đào tạo(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={fieldId + '-training_goal'}
                        name="training_goal"
                        rows={3}
                        value={training?.training_goal || ''}
                        onChange={handleChange}
                        placeholder="Mô tả mục tiêu và kết quả mong đợi"
                        aria-invalid={!!errors?.training_goal}
                    />
                    {errors?.training_goal && <p className="text-xs text-destructive">{errors.training_goal}</p>}
                </div>
            </div>

            {/* Bảng danh sách người tham gia đào tạo */}
            <div className="grid min-w-0 gap-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                        Danh sách người tham gia đào tạo (bỏ qua và đính kèm file excel nếu nhiều người tham gia)
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddParticipant}
                        title="Thêm người tham gia"
                    >
                        <Plus className="size-4" aria-hidden="true" />
                        Thêm người tham gia
                    </Button>
                </div>

                <div className="max-h-[400px] overflow-y-auto rounded-lg border bg-card">
                    <Table className="border-collapse [&_td]:border [&_th]:border">
                        <TableHeader>
                            <TableRow className="bg-muted/50">
                                <TableHead className="w-[120px] font-semibold">Mã nhân viên</TableHead>
                                <TableHead className="min-w-[220px] font-semibold">Họ tên (*)</TableHead>
                                <TableHead className="min-w-[150px] font-semibold">Bộ phận</TableHead>
                                <TableHead className="min-w-[150px] font-semibold">Chức vụ</TableHead>
                                <TableHead className="min-w-[130px] font-semibold">Số điện thoại</TableHead>
                                <TableHead className="min-w-[210px] font-semibold">Email</TableHead>
                                <TableHead className="w-[80px] text-center font-semibold">Hành động</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {participants.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="py-6 text-center text-sm text-muted-foreground">
                                        Chưa có người tham gia. Nhấn &quot;Thêm người tham gia&quot; để thêm dòng mới.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                participants.map((row) => {
                                    const matchedOption = baseUserOptions.find(
                                        (opt) =>
                                            (row.employee_code && opt.raw?.employee_code === row.employee_code) ||
                                            (row.email && opt.raw?.email === row.email) ||
                                            (row.employee_name && opt.raw?.name === row.employee_name),
                                    );
                                    const selectValue = matchedOption ? matchedOption.value : row.employee_name || '';
                                    const rowOptions =
                                        row.employee_name && !matchedOption
                                            ? [{ value: row.employee_name, label: row.employee_name }, ...baseUserOptions]
                                            : baseUserOptions;

                                    return (
                                        <TableRow key={row.id}>
                                            <TableCell>
                                                <Input
                                                    value={row.employee_code}
                                                    onChange={(e) =>
                                                        handleParticipantFieldChange(
                                                            row.id,
                                                            'employee_code',
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="h-9 min-w-[100px]"
                                                    aria-label="Mã nhân viên"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <SearchableSelect
                                                    options={rowOptions}
                                                    value={selectValue}
                                                    onChange={(val, opt) =>
                                                        handleParticipantSelectUser(row.id, val, opt)
                                                    }
                                                    placeholder="Chọn nhân sự..."
                                                    searchPlaceholder="Tìm tên, mã NV, bộ phận..."
                                                    clearable
                                                    className="min-w-[200px]"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    value={row.department}
                                                    onChange={(e) =>
                                                        handleParticipantFieldChange(
                                                            row.id,
                                                            'department',
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="h-9 min-w-[130px]"
                                                    aria-label="Bộ phận"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    value={row.position}
                                                    onChange={(e) =>
                                                        handleParticipantFieldChange(row.id, 'position', e.target.value)
                                                    }
                                                    className="h-9 min-w-[130px]"
                                                    aria-label="Chức vụ"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    value={row.phone_number}
                                                    onChange={(e) =>
                                                        handleParticipantFieldChange(
                                                            row.id,
                                                            'phone_number',
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="h-9 min-w-[115px]"
                                                    aria-label="Số điện thoại"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    value={row.email}
                                                    onChange={(e) =>
                                                        handleParticipantFieldChange(row.id, 'email', e.target.value)
                                                    }
                                                    className="h-9 min-w-[190px]"
                                                    aria-label="Email"
                                                />
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    onClick={() => handleDeleteParticipant(row.id)}
                                                    aria-label="Xóa người tham gia"
                                                    className="text-destructive hover:text-destructive"
                                                >
                                                    <Trash2 className="size-4" aria-hidden="true" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border bg-muted/30 p-3">
                <Checkbox id={fieldId + '-agreement'} name="agreement" defaultChecked className="mt-0.5" />
                <label htmlFor={fieldId + '-agreement'} className="text-sm leading-relaxed text-foreground">
                    <strong>Tôi và nhân sự tham gia đồng ý với các cam kết sau:</strong>
                    <br />
                    1. <strong>Tài liệu đào tạo:</strong> Gửi tài liệu đào tạo (giáo trình, slide bài giảng, video bài
                    giảng, tài liệu tham khảo,…) cho Phòng ĐT&amp;NC sau khi hoàn thành khóa học, dưới dạng bản mềm (ưu
                    tiên) hoặc bản cứng để phục vụ lưu trữ và chia sẻ nội bộ.
                    <br />
                    2. <strong> Chứng chỉ/ Giấy chứng nhận hoàn thành khóa học: </strong> Gửi lại Phòng ĐT&amp;NC bản
                    sao/ bản scan (ưu tiên) sau khi hoàn thành khóa học để lưu trữ.
                    <br />
                    3. <strong>Báo cáo kết quả đào tạo: </strong> Học viên gửi báo cáo kết quả đào tạo sau khi hoàn
                    thành khóa học đến Quản lý bộ phận và Phòng ĐT&amp;NC để theo dõi, hỗ trợ triển khai áp dụng kiến
                    thức sau đào tạo. hỗ trợ triển khai.
                </label>
            </div>
        </div>
    );
}

export default TrainingRequestForm;
