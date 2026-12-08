import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useRequestTypesQuery } from './queries';
import { getEffectiveFormFields, FormFieldSchema } from '../constants/defaultFormSchemas.constants';

export function parseOptionsArray(options?: string[] | string): string[] {
    if (!options) return [];
    if (Array.isArray(options)) {
        return options.map((o) => String(o || '').trim()).filter(Boolean);
    }
    if (typeof options === 'string') {
        return options
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean);
    }
    return [];
}

/**
 * Hook đọc cấu hình trường nhập liệu và danh sách tùy chọn (dropdown options) động từ Database
 * cho bất kỳ loại đề nghị nào (cả 28 biểu mẫu chuẩn lẫn biểu mẫu mới).
 */
export function useFormFieldConfig(explicitRequestTypeId?: number | string) {
    const activeRequestTypeId = useSelector((state: any) => state.requestId?.requestTypeId);
    const departments = useSelector((state: any) => state.department?.departments || []);
    const { data: queriedRequestTypes = [] } = useRequestTypesQuery();

    const targetId = Number(explicitRequestTypeId ?? activeRequestTypeId);

    const requestTypeObj = useMemo(() => {
        if (!targetId) return null;
        if (Array.isArray(queriedRequestTypes)) {
            const fromQuery = queriedRequestTypes.find(
                (rt: any) => Number(rt.id || rt.requestTypeId) === targetId,
            );
            if (fromQuery && fromQuery.form_schema) return fromQuery;
        }
        if (Array.isArray(departments)) {
            for (const dept of departments) {
                const found = dept.requestTypes?.find(
                    (rt: any) => Number(rt.id || rt.requestTypeId) === targetId,
                );
                if (found) return found;
            }
        }
        if (Array.isArray(queriedRequestTypes)) {
            return queriedRequestTypes.find((rt: any) => Number(rt.id || rt.requestTypeId) === targetId) || { id: targetId };
        }
        return { id: targetId };
    }, [targetId, queriedRequestTypes, departments]);

    const effectiveFields = useMemo<FormFieldSchema[]>(() => {
        return getEffectiveFormFields(requestTypeObj);
    }, [requestTypeObj]);

    const getFieldOptions = (fieldName: string, fallbackOptions: string[] = []): string[] => {
        const field = effectiveFields.find((f) => f.name === fieldName);
        if (!field) return fallbackOptions;
        const parsed = parseOptionsArray(field.options);
        return parsed.length > 0 ? parsed : fallbackOptions;
    };

    const getFieldLabel = (fieldName: string, fallbackLabel: string): string => {
        const field = effectiveFields.find((f) => f.name === fieldName);
        return field?.label?.trim() || fallbackLabel;
    };

    return {
        effectiveFields,
        getFieldOptions,
        getFieldLabel,
    };
}
