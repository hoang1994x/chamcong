import { ClipboardList, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useSelector, useDispatch } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { setRequestFormData } from '../../../redux/slice/requestFormDataSlice';
import RequestFollowers from '../RequestFollowers';
import { useEffect, useMemo, useId } from 'react';
import RequestApprovers from '../RequestApprovers';
import { setRequestData } from '../../../redux/slice/requestSlice';
import { setFieldError, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { flattenObject } from '../../../hooks/flattenObject';
import objectToFormData from '../../../utils/makeFromDataFromObject';
import { fetchCreateRequest } from '../../../redux/slice/requestFormDataSlice';
import OtherAttachFile from '../OtherAttachFile';
import DynamicFormRenderer from '../DynamicFormRenderer';
import { getRequestFormComponent, REQUEST_FORM_REGISTRY } from '../../../config/requestFormRegistry';
import { REQUEST_TYPE_CODES, getRequestTypeById } from '../../../constants/requestTypes.constants';
import { getCustomExtraFields } from '../../../constants/defaultFormSchemas.constants';


const getStartOfLocalDay = (value = new Date()) => {
    const date = value instanceof Date ? new Date(value) : new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    date.setHours(0, 0, 0, 0);
    return date;
};

const isPastLocalDate = (value) => {
    const date = getStartOfLocalDay(value);
    const today = getStartOfLocalDay();

    return !!date && !!today && date < today;
};

const DATE_LIMITED_REQUEST_TYPE_IDS = [REQUEST_TYPE_CODES.OVERTIME, REQUEST_TYPE_CODES.TASK_CONFIRM];

const getOrganizationRequestDefaults = (requestTypeId, requestFormData) => {
    if (requestTypeId === REQUEST_TYPE_CODES.PROMOTION) {
        return {
            transferRequest: undefined,
            resignationRequest: undefined,
            promotionRequest: {
                promoted_employee_name: '',
                current_position: '',
                current_position_months: '',
                current_position_years: '',
                current_position_from_date: '',
                current_position_to_date: '',
                promoted_position: '',
                promotion_reason: '',
                promotion_duration: '',
                ...requestFormData.promotionRequest,
            },
        };
    }

    if (requestTypeId === REQUEST_TYPE_CODES.TRANSFER) {
        return {
            promotionRequest: undefined,
            resignationRequest: undefined,
            transferRequest: {
                employee_name: '',
                joined_date: '',
                current_position: '',
                from_department: '',
                transfer_position: '',
                transfer_time: '',
                transfer_reason: '',
                ...requestFormData.transferRequest,
            },
        };
    }

    if (requestTypeId === REQUEST_TYPE_CODES.RESIGNATION) {
        return {
            promotionRequest: undefined,
            transferRequest: undefined,
            resignationRequest: {
                employee_name: '',
                employee_code: '',
                department: '',
                position: '',
                joined_date: '',
                resignation_date: '',
                resignation_reason: '',
                shares_count: '',
                shares_value: '',
                shares_return_method: '',
                other_request: '',
                ...requestFormData.resignationRequest,
            },
        };
    }

    if (requestTypeId === REQUEST_TYPE_CODES.INNOVATION) {
        return {
            promotionRequest: undefined,
            transferRequest: undefined,
            resignationRequest: undefined,
            innovation_name: requestFormData.innovation_name || '',
            description: requestFormData.description || '',
            implementer: requestFormData.implementer || '',
            expected_benefit: requestFormData.expected_benefit || '',
            expected_cost: requestFormData.expected_cost || '',
            implementation_time: requestFormData.implementation_time || '',
        };
    }

    return {
        promotionRequest: undefined,
        transferRequest: undefined,
        resignationRequest: undefined,
    };
};

function AddRequestForm({ onClose }: { onClose: () => void }) {
    const requestTypeId = useSelector((state: any) => state.requestId?.requestTypeId);
    const requestFormData = useSelector((state: any) => state.requestFormData?.value || {});
    const user = useSelector((state: any) => state.user?.userInfo || {});
    const departments = useSelector((state: any) => state.department?.departments || []);
    const requestData = useSelector((state: any) => state.request?.requestData || []);
    const loading = useSelector((state: any) => state.requestFormData?.loading);
    const error = useSelector((state: any) => state.requestFormData?.error);
    const errors = useSelector((state: any) => state.requestFormData?.errors || {});
    const dispatch = useDispatch();
    const queryClient = useQueryClient();
    const fieldId = useId();
    const isInnovationRequest = requestTypeId === REQUEST_TYPE_CODES.INNOVATION;

    // Tìm metadata & schema của loại đề nghị hiện tại
    const currentRequestTypeObj = useMemo(() => {
        for (const dept of departments || []) {
            const found = dept.requestTypes?.find(
                (rt: any) => Number(rt.requestTypeId || rt.id) === Number(requestTypeId),
            );
            if (found) return found;
        }
        return getRequestTypeById(requestTypeId);
    }, [departments, requestTypeId]);

    const customExtraFields = useMemo(() => {
        if (!REQUEST_FORM_REGISTRY[Number(requestTypeId)]) return [];
        return getCustomExtraFields(currentRequestTypeObj);
    }, [currentRequestTypeObj, requestTypeId]);

    // Handle change for input fields
    const handleChange = (e) => {
        // Lưu giá trị mới (kể cả khi rỗng)
        dispatch(
            setRequestFormData({
                ...requestFormData,
                requestor_id: user.id,
                requestType_id: requestTypeId,
                [e.target.name]: e.target.value, // Gán giá trị mới (có thể là chuỗi rỗng)
            }),
        );
        dispatch(clearErrors()); // Xóa lỗi trước khi kiểm tra mới
        // Kiểm tra validation sau khi đã cập nhật giá trị
        if (!e.target.value.trim() && e.target.required) {
            dispatch(setFieldError({ field: e.target.name, message: 'Trường này không được để trống' }));
        } else {
            dispatch(setFieldError({ field: e.target.name, message: '' }));
        }
    };

    // Reset form data when opened
    useEffect(() => {
        const requestName = () => {
            switch (requestTypeId) {
                case REQUEST_TYPE_CODES.PAYMENT:
                    return `${user.name}  ${user.department} đề nghị thanh toán tiền `;
                case REQUEST_TYPE_CODES.ADVANCE_MONEY:
                    return `${user.name}  ${user.department} đề nghị ứng tiền `;
                case REQUEST_TYPE_CODES.LEAVE:
                    return `${user.name}  ${user.department} đề nghị xin nghỉ`;
                case REQUEST_TYPE_CODES.STATIONERY: {
                    const now = new Date();
                    let month, year;
                    if (now.getDate() < 15) {
                        month = now.getMonth() + 1;
                        year = now.getFullYear();
                    } else {
                        month = now.getMonth() + 2;
                        if (month > 12) {
                            month = 1;
                            year = now.getFullYear() + 1;
                        } else {
                            year = now.getFullYear();
                        }
                    }
                    return `${user.department} đề nghị cung ứng văn phòng phẩm tháng ${month} năm ${year}`;
                }

                case REQUEST_TYPE_CODES.OVERTIME:
                    return `${user.name} ${user.department} đề nghị làm thêm giờ`;

                case REQUEST_TYPE_CODES.TASK_CONFIRM:
                    return `${user.name} ${user.department} xin xác nhận công việc`;
                case REQUEST_TYPE_CODES.RECRUITMENT:
                    return `${user.name} ${user.department} Đề nghị tuyển dụng nhân sự cho phòng ${user.department}`;
                case REQUEST_TYPE_CODES.MEETING_ROOM:
                    return `${user.name} ${user.department} Đề nghị chuẩn bị phòng họp`;
                case REQUEST_TYPE_CODES.EXPRESS_DELIVERY:
                    return `${user.name} ${user.department} Đề nghị giao hàng nhanh`;
                case REQUEST_TYPE_CODES.EQUIPMENT_REPAIR:
                    return `${user.name} ${user.department} Đề nghị sửa chữa thiết bị văn phòng`;
                case REQUEST_TYPE_CODES.OFFICE_DOCUMENT:
                    return `${user.name} ${user.department} Đề nghị hỗ trợ công tác văn thư`;
                case REQUEST_TYPE_CODES.ADVANCE_CLEARANCE:
                    return `${user.name} ${user.department} Đề nghị quyết toán tiền tạm ứng`;
                case REQUEST_TYPE_CODES.NOTARIZATION:
                    return `${user.name} ${user.department} Đề nghị công chứng, sao y`;
                case REQUEST_TYPE_CODES.TRAINING:
                    return `${user.name} ${user.department} Đề nghị đào tạo`;
                case REQUEST_TYPE_CODES.VEHICLE:
                    return `${user.name} ${user.department} Đề nghị đặt xe`;
                case REQUEST_TYPE_CODES.LUNCH_STOP:
                    return `${user.name} ${user.department} Đề nghị dừng ăn trưa`;
                case REQUEST_TYPE_CODES.BUSINESS_PAYMENT:
                    return `${user.name}  ${user.department} đề nghị thanh toán tiền`;
                case REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY:
                    return `${user.name}  ${user.department} đề nghị ứng tiền`;
                case REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE:
                    return `${user.name}  ${user.department} đề nghị quyết toán tạm ứng`;
                case REQUEST_TYPE_CODES.PROMOTION:
                    return `${user.name} ${user.department} Đề nghị bổ nhiệm`;
                case REQUEST_TYPE_CODES.TRANSFER:
                    return `${user.name} ${user.department} Đề nghị thuyên chuyển`;
                case REQUEST_TYPE_CODES.RESIGNATION:
                    return `${user.name} ${user.department} Đơn xin thôi việc`;
                case REQUEST_TYPE_CODES.INNOVATION:
                    return `${user.name} ${user.department} Đăng ký sáng kiến cải tiến`;
                default: {
                    const currentType = departments
                        ?.flatMap((dept) => dept.requestTypes || [])
                        ?.find((rt) => Number(rt.requestTypeId || rt.id) === Number(requestTypeId));
                    return currentType?.name
                        ? `${user.name} ${user.department} đề nghị ${currentType.name}`
                        : '';
                }
            }
        };

        dispatch(
            setRequestFormData({
                requestName: requestName(),
                requestType_id: requestTypeId,
                requestor_id: user.id,
                followers: [],
                approvers: [],
                ...getOrganizationRequestDefaults(requestTypeId, {}),
            }),
        );
    }, [requestTypeId, user.id, user.name, user.department, departments, dispatch]);

    const validateForm = () => {
        const requiredFields = ['requestName', 'requestor_id', 'requestType_id'];

        const typeFields = {
            [REQUEST_TYPE_CODES.PAYMENT]: ['payment_type', 'payment_content', 'pay_to', 'amount'],
            [REQUEST_TYPE_CODES.ADVANCE_MONEY]: ['reason', 'address', 'amount'],
            [REQUEST_TYPE_CODES.LEAVE]: ['reason', 'start_time', 'end_time', 'hoursText'],
            [REQUEST_TYPE_CODES.OVERTIME]: ['start_time', 'end_time', 'hours', 'reason', 'hoursText'],
            [REQUEST_TYPE_CODES.TASK_CONFIRM]: ['start_time', 'end_time', 'hours', 'reason', 'hoursText'],
            [REQUEST_TYPE_CODES.RECRUITMENT]: [
                'position',
                'quantity',
                'probation_start_date',
                'probation_salary_text',
                'official_salary_text',
                'recruitment_reason',
                'education_level',
                'major',
                'foreign_language',
                'computer_skill',
                'experience',
                'contract_type',
                'gender',
                'age_range',
                'work_location',
                'working_hours',
            ],
            [REQUEST_TYPE_CODES.MEETING_ROOM]: [
                'usage_date',
                'start_time',
                'end_time',
                'location',
                'room_name',
                'purpose',
                'participant_count',
            ],
            [REQUEST_TYPE_CODES.STATIONERY]: ['supply_stationery'],
            [REQUEST_TYPE_CODES.EXPRESS_DELIVERY]: [
                'item_type',
                'item_weight',
                'delivery_method',
                'receiving_unit',
                'receiving_address',
                'recipient_name',
                'recipient_phone',
            ],
            [REQUEST_TYPE_CODES.EQUIPMENT_REPAIR]: [
                'asset_name',
                'damage_description',
                'damage_location',
                'urgency_level',
                'detected_at',
                'requester_phone',
            ],
            [REQUEST_TYPE_CODES.OFFICE_DOCUMENT]: [
                'document_type',
                'document_name',
                'issue_date',
                'copy_count',
                'purpose',
                'approved_by',
                'seal_type',
            ],
            [REQUEST_TYPE_CODES.OFFICE_EQUIPMENT]: ['office_equipment_request'],
            [REQUEST_TYPE_CODES.DOCUMENT_EDIT]: ['type', 'document_name', 'reason'],
            [REQUEST_TYPE_CODES.INVOICE]: ['customer_name', 'customer_address', 'customer_tax_code'],
            [REQUEST_TYPE_CODES.UNION_PAYMENT]: ['payment_type', 'payment_content', 'pay_to', 'amount'],
            [REQUEST_TYPE_CODES.NOTARIZATION]: ['document_type', 'document_name', 'copies', 'required_time', 'purpose'],
            [REQUEST_TYPE_CODES.TRAINING]: [
                'course_name',
                'training_provider',
                'start_time',
                'end_time',
                'session_count',
                'budgetText',
                'training_mode',
                'trainer_type',
                'necessity',
                'training_goal',
            ],
            [REQUEST_TYPE_CODES.VEHICLE]: ['reason', 'route', 'pickup_location', 'dropoff_location', 'departure_time'],
            [REQUEST_TYPE_CODES.LUNCH_STOP]: ['from_date', 'to_date', 'reason'],
            [REQUEST_TYPE_CODES.BUSINESS_PAYMENT]: ['payment_type', 'payment_content', 'pay_to', 'amount'],
            [REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY]: ['reason', 'address', 'amount'],
            [REQUEST_TYPE_CODES.PROMOTION]: ['promoted_employee_name', 'current_position', 'promoted_position', 'promotion_reason'],
            [REQUEST_TYPE_CODES.TRANSFER]: [
                'employee_name',
                'current_position',
                'from_department',
                'transfer_position',
                'transfer_time',
                'transfer_reason',
            ],
            [REQUEST_TYPE_CODES.RESIGNATION]: ['employee_name', 'department', 'position', 'resignation_date', 'resignation_reason'],
            [REQUEST_TYPE_CODES.INNOVATION]: ['innovation_name', 'expected_benefit', 'expected_cost', 'implementation_time'],
        };

        if (typeFields[requestTypeId]) {
            requiredFields.push(...typeFields[requestTypeId]);
        }

        // Custom validation cho các form có logic phức tạp
        if (requestTypeId === REQUEST_TYPE_CODES.STATIONERY) {
            if (requestFormData.supply_stationery && requestFormData.supply_stationery.length > 0) {
                const hasEditingItems = requestFormData.supply_stationery.some((item) => item.isNew === true);
                if (hasEditingItems) {
                    dispatch(
                        setFieldError({
                            field: 'supply_stationery_editing',
                            message: 'Vui lòng lưu tất cả các mặt hàng đang chỉnh sửa trước khi gửi đề xuất!',
                        }),
                    );
                    return false;
                }
            }
        }

        if (requestTypeId === REQUEST_TYPE_CODES.EXPRESS_DELIVERY) {
            if (
                requestFormData?.express_delivery_request?.delivery_method === 'Gửi hỏa tốc' ||
                requestFormData?.express_delivery_request?.delivery_method === 'Gửi đảm bảo'
            ) {
                requiredFields.push('express_reason', 'expected_receive_date');
            }
        }

        if (requestTypeId === REQUEST_TYPE_CODES.OFFICE_EQUIPMENT) {
            if (requestFormData.office_equipment_request && requestFormData.office_equipment_request.length > 0) {
                const hasEditingItems = requestFormData.office_equipment_request.some((item) => item.isNew === true);
                if (hasEditingItems) {
                    dispatch(
                        setFieldError({
                            field: 'office_equipment_request_editing',
                            message: 'Vui lòng lưu tất cả các mặt hàng đang chỉnh sửa trước khi gửi đề xuất!',
                        }),
                    );
                    return false;
                }
            }
        }

        if (requestTypeId === REQUEST_TYPE_CODES.INVOICE) {
            if (requestFormData.invoice_request && requestFormData.invoice_request.items?.length > 0) {
                const hasEditingItems = requestFormData.invoice_request.items.some((item) => item.isNew === true);
                if (hasEditingItems) {
                    dispatch(
                        setFieldError({
                            field: 'invoice_request_editing',
                            message: 'Vui lòng lưu tất cả các dòng hóa đơn trước khi gửi đề xuất!',
                        }),
                    );
                    return false;
                }
            }
        }

        const flattenedData = flattenObject(requestFormData);
        let isValid = true;
        let errors: Record<string, string> = {};

        // Validate only basic required fields
        requiredFields.forEach((field) => {
            if (!flattenedData[field] || (typeof flattenedData[field] === 'string' && !flattenedData[field].trim())) {
                errors[field] = 'Trường này không được bỏ trống';
                isValid = false;
            }
        });

        if (DATE_LIMITED_REQUEST_TYPE_IDS.includes(requestTypeId)) {
            const startTime = (flattenedData as any).start_time;
            const endTime = (flattenedData as any).end_time;
            const startDateTime = startTime ? new Date(startTime) : null;
            const endDateTime = endTime ? new Date(endTime) : null;

            if (startTime && isPastLocalDate(startTime)) {
                errors.start_time = 'Không được đăng ký ngày trong quá khứ';
                isValid = false;
            }

            if (endTime && isPastLocalDate(endTime)) {
                errors.end_time = 'Không được đăng ký ngày trong quá khứ';
                isValid = false;
            }

            if (
                startDateTime &&
                endDateTime &&
                !Number.isNaN(startDateTime.getTime()) &&
                !Number.isNaN(endDateTime.getTime()) &&
                endDateTime <= startDateTime
            ) {
                errors.end_time = 'Thời gian kết thúc phải lớn hơn thời gian bắt đầu';
                isValid = false;
            }
        }

        // Dispatch all errors at once
        Object.keys(errors).forEach((field) => {
            dispatch(setFieldError({ field, message: errors[field] }));
        });

        console.error('Validation errors:', errors);
        return isValid;
    };

    // Update handleSubmit to use validateForm
    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!validateForm()) {
            return;
        }

        // Convert requestFormData to FormData
        const formData = objectToFormData(requestFormData);

        try {
            const response: any = await dispatch(fetchCreateRequest(formData as any) as any);

            // Kiểm tra nếu response có lỗi
            if (response.meta?.requestStatus === 'rejected') {
                // Lỗi sẽ được hiển thị ở phần render dưới
                return;
            }

            dispatch(setRequestData([response.payload, ...requestData])); // Update request data in the store
            queryClient.invalidateQueries({ queryKey: ['requests'] });
            dispatch(setRequestFormData({})); // Clear form data in the store
            onClose();
        } catch (error) {
            console.error('Error creating request:', error);
        }
    };

    useEffect(() => {
        if (error) {
            toast.error(`Lỗi: ${error}`, { duration: 3000, closeButton: true });
        }
    }, [error]);

    return (
        <form noValidate autoComplete="off" onSubmit={handleSubmit} className="flex max-h-[90dvh] min-h-0 w-full flex-1 flex-col bg-card">
            <header className="flex shrink-0 items-center justify-between gap-3 bg-primary px-4 py-3 text-primary-foreground sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-md bg-white/15">
                        <ClipboardList className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <h2 className="text-lg font-bold">
                            {currentRequestTypeObj?.requestTypeName ||
                                currentRequestTypeObj?.name ||
                                'Khởi Tạo Đề Xuất Mới'}
                        </h2>
                        <p className="text-xs text-primary-foreground/85">
                            Người đề nghị: {user?.name || '-'} • Bộ phận: {user?.department || '-'}
                        </p>
                    </div>
                </div>
                <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="Đóng biểu mẫu" className="hover:bg-white/15 hover:text-white">
                    <X aria-hidden="true" />
                </Button>
            </header>

            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden p-4 sm:p-6">
                <div className="grid items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]">
                    <Label htmlFor={fieldId + '-name'} className="text-sm sm:min-h-9">Tên đề xuất (*):</Label>
                    <div className="grid gap-1">
                        <Textarea
                            id={fieldId + '-name'}
                            name="requestName"
                            value={requestFormData.requestName || ''}
                            onChange={handleChange}
                            rows={1}
                            required
                            aria-invalid={!!errors.requestName}
                            aria-describedby={errors.requestName ? fieldId + '-name-error' : undefined}
                            className="min-h-9"
                        />
                        {errors.requestName && <p id={fieldId + '-name-error'} className="text-xs text-destructive">{errors.requestName}</p>}
                    </div>
                </div>

                {(() => {
                    const FormComponent = getRequestFormComponent(requestTypeId);
                    if (!FormComponent) return null;
                    const isDynamicOrInnovation =
                        requestTypeId === REQUEST_TYPE_CODES.INNOVATION ||
                        !REQUEST_FORM_REGISTRY[Number(requestTypeId)];
                    if (isDynamicOrInnovation) {
                        return <FormComponent formData={requestFormData} onChange={handleChange} errors={errors} />;
                    }
                    return (
                        <>
                            <FormComponent />
                            {customExtraFields.length > 0 && (
                                <div className="grid gap-2 border-t border-dashed border-border pt-2">
                                    <h3 className="text-xs font-bold tracking-wide text-primary uppercase">Thông tin bổ sung</h3>
                                    <DynamicFormRenderer schema={{ fields: customExtraFields }} />
                                </div>
                            )}
                        </>
                    );
                })()}
                {[
                    ['supply-stationery', errors?.supply_stationery_editing],
                    ['office-equipment', errors?.office_equipment_request_editing],
                    ['invoice', errors?.invoice_request_editing],
                ].map(([key, message]) => message && (
                    <Alert key={key} variant="destructive">
                        <AlertDescription>{message}</AlertDescription>
                    </Alert>
                ))}
                {!isInnovationRequest && (
                    <div className="grid items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]">
                        <Label htmlFor={fieldId + '-description'} className="text-sm sm:min-h-9">Mô tả (nếu có):</Label>
                        <div className="grid gap-1">
                            <Textarea
                                id={fieldId + '-description'}
                                name="description"
                                value={requestFormData.description || ''}
                                onChange={handleChange}
                                rows={2}
                                placeholder="Nhập ghi chú hoặc diễn giải thêm..."
                                aria-invalid={!!errors.description}
                                aria-describedby={errors.description ? fieldId + '-description-error' : undefined}
                            />
                            {errors.description && <p id={fieldId + '-description-error'} className="text-xs text-destructive">{errors.description}</p>}
                        </div>
                    </div>
                )}

                <RequestFollowers />
                <OtherAttachFile />
                <RequestApprovers />
            </div>

            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border bg-muted px-4 py-3 sm:px-6">
                <Button type="button" variant="outline" onClick={onClose}>Hủy bỏ</Button>
                <Button type="submit" disabled={loading}>
                    <Send aria-hidden="true" />
                    {loading ? 'Đang gửi...' : 'Gửi đề xuất'}
                </Button>
            </footer>
        </form>
    );
}

export default AddRequestForm;
