import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    getAllRequestTypeService,
    createRequestTypeService,
    updateRequestTypeService,
    deleteRequestTypeService,
} from '../../services/requestTypeService';
import { IRequestType, IApiResponse } from '../../types';

export const REQUEST_TYPES_QUERY_KEY = ['requestTypes'] as const;

export function useRequestTypesQuery() {
    return useQuery<IRequestType[]>({
        queryKey: REQUEST_TYPES_QUERY_KEY,
        queryFn: async () => {
            const res = await getAllRequestTypeService();
            const data = (res as any)?.result || (res as any)?.data || (Array.isArray(res) ? res : []);
            return data;
        },
        staleTime: 5 * 60 * 1000,
    });
}

export function useCreateRequestTypeMutation() {
    const queryClient = useQueryClient();
    return useMutation<IApiResponse, Error, any>({
        mutationFn: async (payload: any) => {
            return await createRequestTypeService(payload);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: REQUEST_TYPES_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: ['departments'] });
        },
    });
}

export function useUpdateRequestTypeMutation() {
    const queryClient = useQueryClient();
    return useMutation<IApiResponse, Error, { id: number | string; data: any }>({
        mutationFn: async ({ id, data }) => {
            return await updateRequestTypeService(id, data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: REQUEST_TYPES_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: ['departments'] });
        },
    });
}

export function useDeleteRequestTypeMutation() {
    const queryClient = useQueryClient();
    return useMutation<IApiResponse, Error, number | string>({
        mutationFn: async (id: number | string) => {
            return await deleteRequestTypeService(id);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: REQUEST_TYPES_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: ['departments'] });
        },
    });
}
