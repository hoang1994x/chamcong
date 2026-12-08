import { useQuery } from '@tanstack/react-query';
import { getAllDepartment, getAllDepartmentInclude } from '../../services/departmentService';
import { IDepartment } from '../../types';

export const DEPARTMENTS_QUERY_KEY = ['departments'] as const;

export function useDepartmentsQuery(includeRequestTypes: boolean = true) {
    return useQuery<IDepartment[]>({
        queryKey: [...DEPARTMENTS_QUERY_KEY, { include: includeRequestTypes }],
        queryFn: async () => {
            const res = includeRequestTypes
                ? await getAllDepartmentInclude()
                : await getAllDepartment();
            const data = (res as any)?.result || (res as any)?.data || (Array.isArray(res) ? res : []);
            return data;
        },
        staleTime: 5 * 60 * 1000,
    });
}
