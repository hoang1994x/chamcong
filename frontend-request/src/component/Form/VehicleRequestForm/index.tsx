import { useEffect, useId, useMemo, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import SearchableSelect, { type SearchableSelectOption } from '@/component/SharedComponent/SearchableSelect';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import DateTimeInput from '../../SharedComponent/DateTimeInput';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

const createRandomId = () => Math.floor(Math.random() * 100000);

interface PassengerRow {
    id: number;
    full_name: string;
    department: string;
    phone: string;
    notes: string;
    isNew: boolean;
}

function VehicleRequestForm() {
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
    const user = useSelector((state: any) => state.user.userInfo);

    // State cho danh sách người tham gia
    const [passengers, setPassengers] = useState<PassengerRow[]>([]);

    // Khởi tạo passengers từ Redux data (cho copy mode)
    useEffect(() => {
        if (requestFormData?.vehicle_request?.passengers && requestFormData.vehicle_request.passengers.length > 0) {
            const passengersWithIds: PassengerRow[] = requestFormData.vehicle_request.passengers.map(
                (passenger: any) => ({
                    ...passenger,
                    id: passenger.id || createRandomId(),
                    isNew: false,
                }),
            );
            setPassengers(passengersWithIds);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // CHỈ CHẠY 1 LẦN KHI MOUNT

    // Cập nhật passengers vào Redux - SỬA ĐỂ TRÁNH LOOP
    useEffect(() => {
        const currentPassengers = requestFormData?.vehicle_request?.passengers || [];

        // So sánh để tránh cập nhật không cần thiết
        if (JSON.stringify(passengers) !== JSON.stringify(currentPassengers)) {
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    vehicle_request: {
                        ...requestFormData.vehicle_request,
                        passengers: passengers,
                    },
                }),
            );
        }
        dispatch(clearErrors());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [passengers, dispatch]); // BỎ requestFormData khỏi dependencies

    // Handler cập nhật trường và requestName theo cấu trúc mới
    const handleFieldChange = (field: string, newValue: string) => {
        dispatch(clearErrors());
        const nextVehicleRequest = {
            ...requestFormData.vehicle_request,
            [field]: newValue || '',
        };
        const requestName = `${user?.name || ''} ( ${user?.department || ''} ) đề nghị đặt xe tuyến đường: ${
            nextVehicleRequest.route || ''
        } || ngày ${formatDateVN(nextVehicleRequest.departure_time) || ''}`;

        dispatch(
            setRequestFormData({
                ...requestFormData,
                vehicle_request: nextVehicleRequest,
                requestName,
            }),
        );
    };

    const driverOptions = getFieldOptions('driver_option', ['Tự lái', 'Thuê người lái', 'Thuê xe + Tài xế']);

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
                description: [u.department, u.phoneNumber].filter(Boolean).join(' • ') || undefined,
                raw: u,
            });
        }
        return opts;
    }, [users]);

    const handleAddPassenger = () => {
        setPassengers((oldRows) => [
            ...oldRows,
            {
                id: createRandomId(),
                full_name: '',
                department: '',
                phone: '',
                notes: '',
                isNew: false,
            },
        ]);
    };

    const handleDeletePassenger = (id: number) => {
        setPassengers((oldRows) => oldRows.filter((row) => row.id !== id));
    };

    const handlePassengerFieldChange = (id: number, field: keyof PassengerRow, value: string) => {
        setPassengers((oldRows) =>
            oldRows.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
        );
    };

    const handlePassengerSelectUser = (
        id: number,
        selectedValue: string,
        option?: SearchableSelectOption<any>,
    ) => {
        setPassengers((oldRows) =>
            oldRows.map((row) => {
                if (row.id !== id) return row;
                if (!selectedValue) {
                    return {
                        ...row,
                        full_name: '',
                        department: '',
                        phone: '',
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
                        full_name: matchedUser.name || '',
                        department: matchedUser.department || '',
                        phone: matchedUser.phoneNumber || '',
                    };
                }
                return {
                    ...row,
                    full_name: selectedValue,
                };
            }),
        );
    };

    const vehicle = requestFormData?.vehicle_request;
    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-4">
            {/* Lý do đặt xe */}
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-reason'}>
                    Lý do(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-reason'}
                        name="reason"
                        value={vehicle?.reason || ''}
                        onChange={(e) => handleFieldChange('reason', e.target.value)}
                        placeholder="VD: Làm việc tại Bắc Ninh"
                        aria-invalid={!!errors?.reason}
                    />
                    {errors?.reason && <p className="text-xs text-destructive">{errors.reason}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-route'}>
                    Tuyến đường(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-route'}
                        name="route"
                        value={vehicle?.route || ''}
                        onChange={(e) => handleFieldChange('route', e.target.value)}
                        placeholder="VD: HN - Bắc Ninh - HN"
                        aria-invalid={!!errors?.route}
                    />
                    {errors?.route && <p className="text-xs text-destructive">{errors.route}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-estimated_km'}>
                    Số km(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-estimated_km'}
                        type="number"
                        name="estimated_km"
                        value={vehicle?.estimated_km || ''}
                        onChange={(e) => handleFieldChange('estimated_km', e.target.value)}
                        aria-invalid={!!errors?.estimated_km}
                    />
                    {errors?.estimated_km && <p className="text-xs text-destructive">{errors.estimated_km}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-pickup_location'}>
                    Điểm đón(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-pickup_location'}
                        name="pickup_location"
                        value={vehicle?.pickup_location || ''}
                        onChange={(e) => handleFieldChange('pickup_location', e.target.value)}
                        placeholder="VD: ĐH Dược , AEON, Cầu Lim , ..."
                        aria-invalid={!!errors?.pickup_location}
                    />
                    {errors?.pickup_location && <p className="text-xs text-destructive">{errors.pickup_location}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-dropoff_location'}>
                    Điểm trả(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-dropoff_location'}
                        name="dropoff_location"
                        value={vehicle?.dropoff_location || ''}
                        onChange={(e) => handleFieldChange('dropoff_location', e.target.value)}
                        placeholder="VD: Cầu Lim, AEON, ĐH Dược , ..."
                        aria-invalid={!!errors?.dropoff_location}
                    />
                    {errors?.dropoff_location && <p className="text-xs text-destructive">{errors.dropoff_location}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName}>Thời điểm đi(*):</Label>
                <DateTimeInput
                    name="departure_time"
                    value={vehicle?.departure_time || ''}
                    onChange={(e) => handleFieldChange('departure_time', e.target.value)}
                    error={!!errors?.departure_time}
                    helperText={errors?.departure_time || ''}
                />
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName}>Dự kiến về(*):</Label>
                <DateTimeInput
                    name="return_time"
                    value={vehicle?.return_time || ''}
                    onChange={(e) => handleFieldChange('return_time', e.target.value)}
                    minDateTime={vehicle?.departure_time}
                    error={!!errors?.return_time}
                    helperText={errors?.return_time || ''}
                />
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-driver_option'}>
                    Lái xe (*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Select
                        value={vehicle?.driver_option || ''}
                        onValueChange={(value) => handleFieldChange('driver_option', value)}
                    >
                        <SelectTrigger
                            id={fieldId + '-driver_option'}
                            className="w-full bg-card"
                            aria-invalid={!!errors?.driver_option}
                        >
                            <SelectValue placeholder="Chọn hình thức lái xe" />
                        </SelectTrigger>
                        <SelectContent>
                            {driverOptions.map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                    {opt}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.driver_option && <p className="text-xs text-destructive">{errors.driver_option}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-participant_count'}>
                    Số người đi xe:
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-participant_count'}
                        type="number"
                        name="participant_count"
                        value={vehicle?.participant_count || ''}
                        onChange={(e) => handleFieldChange('participant_count', e.target.value)}
                        aria-invalid={!!errors?.participant_count}
                    />
                    {errors?.participant_count && (
                        <p className="text-xs text-destructive">{errors.participant_count}</p>
                    )}
                </div>
            </div>

            {/* Danh sách người tham gia */}
            <div className="grid min-w-0 gap-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">Danh sách người tham gia đi xe</p>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddPassenger}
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
                                <TableHead className="min-w-[220px] font-semibold">Họ tên (*)</TableHead>
                                <TableHead className="min-w-[160px] font-semibold">Bộ phận</TableHead>
                                <TableHead className="min-w-[140px] font-semibold">Số điện thoại</TableHead>
                                <TableHead className="min-w-[200px] font-semibold">Ghi chú</TableHead>
                                <TableHead className="w-[80px] text-center font-semibold">Hành động</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {passengers.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="py-6 text-center text-sm text-muted-foreground">
                                        Chưa có người tham gia. Nhấn &quot;Thêm người tham gia&quot; để thêm dòng mới.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                passengers.map((row) => {
                                    const matchedOption = baseUserOptions.find(
                                        (opt) =>
                                            (row.full_name &&
                                                opt.raw?.name === row.full_name &&
                                                (!row.phone || opt.raw?.phoneNumber === row.phone)) ||
                                            (row.full_name && opt.raw?.name === row.full_name),
                                    );
                                    const selectValue = matchedOption ? matchedOption.value : row.full_name || '';
                                    const rowOptions =
                                        row.full_name && !matchedOption
                                            ? [{ value: row.full_name, label: row.full_name }, ...baseUserOptions]
                                            : baseUserOptions;

                                    return (
                                        <TableRow key={row.id}>
                                            <TableCell>
                                                <SearchableSelect
                                                    options={rowOptions}
                                                    value={selectValue}
                                                    onChange={(val, opt) =>
                                                        handlePassengerSelectUser(row.id, val, opt)
                                                    }
                                                    placeholder="Chọn nhân sự..."
                                                    searchPlaceholder="Tìm họ tên, bộ phận, SĐT..."
                                                    clearable
                                                    className="min-w-[200px]"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    value={row.department}
                                                    onChange={(e) =>
                                                        handlePassengerFieldChange(
                                                            row.id,
                                                            'department',
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="h-9 min-w-[140px]"
                                                    aria-label="Bộ phận"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    value={row.phone}
                                                    onChange={(e) =>
                                                        handlePassengerFieldChange(row.id, 'phone', e.target.value)
                                                    }
                                                    className="h-9 min-w-[120px]"
                                                    aria-label="Số điện thoại"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    value={row.notes}
                                                    onChange={(e) =>
                                                        handlePassengerFieldChange(row.id, 'notes', e.target.value)
                                                    }
                                                    className="h-9 min-w-[170px]"
                                                    aria-label="Ghi chú"
                                                />
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    onClick={() => handleDeletePassenger(row.id)}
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
        </div>
    );
}

export default VehicleRequestForm;

function formatDateVN(dateStr: string) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '';
    return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1)
        .toString()
        .padStart(2, '0')}/${date.getFullYear()}`;
}
