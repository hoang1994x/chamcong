import { useEffect, useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

function ExpressDeliveryForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const errors = useSelector((state: any) => state.requestFormData.errors);

    // useEffect để init default values
    useEffect(() => {
        if (!requestFormData?.express_delivery_request) {
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    express_delivery_request: {
                        item_type: 'Giấy tờ',
                        item_weight: '',
                        delivery_method: '',
                        express_reason: '',
                        expected_receive_date: '',
                        receiving_unit: '',
                        receiving_address: '',
                        recipient_name: '',
                        recipient_phone: '',
                    },
                }),
            );
        }
    }, [dispatch, requestFormData]);

    const updateField = (name: string, value: string) => {
        dispatch(clearErrors());
        dispatch(
            setRequestFormData({
                ...requestFormData,
                express_delivery_request: {
                    ...requestFormData.express_delivery_request,
                    [name]: value,
                },
            }),
        );
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        updateField(e.target.name, e.target.value);
    };

    // Options cho các dropdown (đọc động từ Cài đặt form_schema)
    const itemTypes: string[] = getFieldOptions('item_type', [
        'Giấy tờ',
        'Hàng hoá không phải chất lỏng',
        'Hàng Hoá là chất lỏng',
    ]);

    const deliveryMethods: string[] = getFieldOptions('delivery_method', [
        'Gửi thông thường',
        'Gửi hỏa tốc',
        'Gửi đảm bảo',
        'Gửi đi nước ngoài',
    ]);

    const weightRanges: string[] = getFieldOptions('item_weight', [
        'Dưới 1kg',
        'Từ 1kg - dưới 3kg',
        'Từ 3kg - dưới 5kg',
        'Trên 5kg',
    ]);

    const delivery = requestFormData?.express_delivery_request;
    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-4">
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-item_type'} className={labelClassName}>
                    Loại hàng hóa: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Select
                        value={delivery?.item_type || ''}
                        onValueChange={(value) => updateField('item_type', value)}
                    >
                        <SelectTrigger
                            id={fieldId + '-item_type'}
                            className="w-full bg-card"
                            aria-invalid={!!errors?.item_type}
                        >
                            <SelectValue placeholder="Chọn loại hàng hóa" />
                        </SelectTrigger>
                        <SelectContent>
                            {itemTypes.filter(Boolean).map((type) => (
                                <SelectItem key={type} value={type}>
                                    {type}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.item_type && (
                        <p className="text-xs text-destructive">{errors.item_type}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-item_weight'} className={labelClassName}>
                    Trọng lượng: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Select
                        value={delivery?.item_weight || ''}
                        onValueChange={(value) => updateField('item_weight', value)}
                    >
                        <SelectTrigger
                            id={fieldId + '-item_weight'}
                            className="w-full bg-card"
                            aria-invalid={!!errors?.item_weight}
                        >
                            <SelectValue placeholder="Chọn trọng lượng" />
                        </SelectTrigger>
                        <SelectContent>
                            {weightRanges.filter(Boolean).map((weight) => (
                                <SelectItem key={weight} value={weight}>
                                    {weight}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.item_weight && (
                        <p className="text-xs text-destructive">{errors.item_weight}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-delivery_method'} className={labelClassName}>
                    Hình thức vận chuyển: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Select
                        value={delivery?.delivery_method || ''}
                        onValueChange={(value) => updateField('delivery_method', value)}
                    >
                        <SelectTrigger
                            id={fieldId + '-delivery_method'}
                            className="w-full bg-card"
                            aria-invalid={!!errors?.delivery_method}
                        >
                            <SelectValue placeholder="Chọn hình thức vận chuyển" />
                        </SelectTrigger>
                        <SelectContent>
                            {deliveryMethods.filter(Boolean).map((method) => (
                                <SelectItem key={method} value={method}>
                                    {method}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.delivery_method && (
                        <p className="text-xs text-destructive">{errors.delivery_method}</p>
                    )}
                </div>
            </div>

            {/* Chỉ hiển thị khi phương thức là "Gửi hỏa tốc" hoặc "Gửi đảm bảo" */}
            {['Gửi hỏa tốc', 'Gửi đảm bảo'].includes(delivery?.delivery_method) && (
                <>
                    <div className={rowClassName}>
                        <Label htmlFor={fieldId + '-express_reason'} className={labelClassName}>
                            Lý do gửi {delivery?.delivery_method.toLowerCase()}: (*)
                        </Label>
                        <div className="grid min-w-0 gap-1">
                            <Textarea
                                id={fieldId + '-express_reason'}
                                name="express_reason"
                                rows={2}
                                value={delivery?.express_reason || ''}
                                onChange={handleChange}
                                aria-invalid={!!errors?.express_reason}
                            />
                            {errors?.express_reason && (
                                <p className="text-xs text-destructive">{errors.express_reason}</p>
                            )}
                        </div>
                    </div>

                    <div className={rowClassName}>
                        <Label htmlFor={fieldId + '-expected_receive_date'} className={labelClassName}>
                            Ngày mong muốn nhận: (*)
                        </Label>
                        <div className="grid min-w-0 gap-1">
                            <Input
                                id={fieldId + '-expected_receive_date'}
                                name="expected_receive_date"
                                type="date"
                                value={delivery?.expected_receive_date || ''}
                                onChange={handleChange}
                                min={new Date().toISOString().split('T')[0]}
                                aria-invalid={!!errors?.expected_receive_date}
                            />
                            {errors?.expected_receive_date && (
                                <p className="text-xs text-destructive">
                                    {errors.expected_receive_date}
                                </p>
                            )}
                        </div>
                    </div>
                </>
            )}

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-receiving_unit'} className={labelClassName}>
                    Đơn vị nhận: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-receiving_unit'}
                        name="receiving_unit"
                        value={delivery?.receiving_unit || ''}
                        onChange={handleChange}
                        placeholder="Tên công ty/đơn vị nhận"
                        aria-invalid={!!errors?.receiving_unit}
                    />
                    {errors?.receiving_unit && (
                        <p className="text-xs text-destructive">{errors.receiving_unit}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-receiving_address'} className={labelClassName}>
                    Địa chỉ nhận: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={fieldId + '-receiving_address'}
                        name="receiving_address"
                        rows={2}
                        value={delivery?.receiving_address || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.receiving_address}
                    />
                    {errors?.receiving_address && (
                        <p className="text-xs text-destructive">{errors.receiving_address}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-recipient_name'} className={labelClassName}>
                    Tên người nhận: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-recipient_name'}
                        name="recipient_name"
                        value={delivery?.recipient_name || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.recipient_name}
                    />
                    {errors?.recipient_name && (
                        <p className="text-xs text-destructive">{errors.recipient_name}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-recipient_phone'} className={labelClassName}>
                    SĐT người nhận: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-recipient_phone'}
                        name="recipient_phone"
                        value={delivery?.recipient_phone || ''}
                        onChange={handleChange}
                        pattern="[0-9]*"
                        maxLength={11}
                        aria-invalid={!!errors?.recipient_phone}
                    />
                    {errors?.recipient_phone && (
                        <p className="text-xs text-destructive">{errors.recipient_phone}</p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default ExpressDeliveryForm;
