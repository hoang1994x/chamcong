import { useState, useEffect, useId } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createNewItem, updateItem } from '../../../services/itemsService';
import { setItems } from '../../../redux/slice/itemsSlice';

function ItemsForm({ initialValues, onClose, type }: any) {
    const baseId = useId();
    const dispatch = useDispatch();
    const [formData, setFormData] = useState({
        product_code: initialValues?.product_code || '',
        product_name: initialValues?.product_name || '',
        unit: initialValues?.unit || '',
        user_id: initialValues?.user_id || '',
    });
    const items = useSelector((state: any) => state.items.items);

    // Cập nhật lại formData khi initialValues thay đổi (khi edit)
    useEffect(() => {
        if (initialValues) {
            setFormData({
                product_code: initialValues.product_code || '',
                product_name: initialValues.product_name || '',
                unit: initialValues.unit || '',
                user_id: initialValues.user_id || '',
            });
        } else {
            setFormData({
                product_code: '',
                product_name: '',
                unit: '',
                user_id: '',
            });
        }
    }, [initialValues]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prevData) => ({
            ...prevData,
            [name]: value,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        let response: any;
        if (type === 'edit') {
            response = await updateItem(formData); // Đảm bảo updateItem nhận đủ thông tin
        } else {
            response = await createNewItem(formData);
        }
        if (response) {
            if (type === 'edit') {
                // Cập nhật lại danh sách items sau khi thêm/sửa thành công
                const updatedItems = items.map((item: any) => {
                    if (item.product_code === response.product_code) {
                        return { ...item, ...response };
                    }
                    return item;
                });
                dispatch(setItems(updatedItems));
            } else {
                dispatch(setItems([...items, response])); // Lấy lại danh sách items sau khi thêm mới
            }

            onClose();
        } else {
            console.error('Failed to save item');
        }
    };

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            autoComplete="off"
            className="flex w-full flex-col gap-4 rounded-lg bg-card p-2"
        >
            <h2 className="text-center text-xl font-bold text-primary">
                {type === 'edit' ? 'CHỈNH SỬA' : 'THÊM'} HÀNG HÓA
            </h2>

            <div className="grid items-center gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label htmlFor={`${baseId}-product_code`} className="text-sm">
                    Mã Hàng
                </Label>
                <Input
                    id={`${baseId}-product_code`}
                    name="product_code"
                    value={formData.product_code}
                    onChange={handleChange}
                    disabled
                    readOnly={type === 'edit'}
                    type="text"
                />
            </div>

            <div className="grid items-center gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label htmlFor={`${baseId}-product_name`} className="text-sm">
                    Tên hàng
                </Label>
                <Input
                    id={`${baseId}-product_name`}
                    name="product_name"
                    required
                    value={formData.product_name}
                    onChange={handleChange}
                    type="text"
                />
            </div>

            <div className="grid items-center gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label htmlFor={`${baseId}-unit`} className="text-sm">
                    Đơn vị tính
                </Label>
                <Input
                    id={`${baseId}-unit`}
                    name="unit"
                    required
                    value={formData.unit}
                    onChange={handleChange}
                    type="text"
                />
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
                    {type === 'edit' ? 'Cập nhật' : 'Thêm mới'}
                </Button>
            </div>
        </form>
    );
}

export default ItemsForm;
