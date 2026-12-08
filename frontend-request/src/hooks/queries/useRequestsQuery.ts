import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAllRequestService, getRequestByIdService } from '../../services/requestService';
import { approverUpdateStatus, approverForward } from '../../services/approverService';
import { removeDiacritics } from '../useFilteredRequests';

export const REQUESTS_QUERY_KEY = 'requests';
export const REQUEST_DETAIL_QUERY_KEY = 'requestDetail';

export interface UseRequestsQueryParams {
    requestTypeId: number | string | null;
    userId: number | string | null;
    page?: number;
    pageSize?: number;
}

export function useRequestsQuery({
    requestTypeId,
    userId,
    page = 1,
    pageSize = 100,
}: UseRequestsQueryParams) {
    return useQuery({
        queryKey: [REQUESTS_QUERY_KEY, { requestTypeId, userId, page, pageSize }],
        queryFn: async () => {
            if (!requestTypeId || !userId) {
                return { result: [], pagination: { page: 1, totalPages: 1, total: 0 } };
            }
            const res = await getAllRequestService(requestTypeId, userId, page, pageSize);
            const rawList = Array.isArray(res?.result) ? res.result : [];
            const indexedList = rawList.map((item: any) => ({
                ...item,
                _searchIndex: removeDiacritics(
                    `${item.requestName || ''} ${item.requestor?.name || ''} ${item.status || ''} ${item.requestType?.name || ''}`,
                ),
            }));

            return {
                result: indexedList,
                pagination: res?.pagination || { page: 1, totalPages: 1, total: indexedList.length },
            };
        },
        enabled: !!requestTypeId && !!userId,
        staleTime: 60 * 1000, // 1 phút cache trước khi background refetch
    });
}

export function useRequestDetailQuery(requestId: number | string | null) {
    return useQuery({
        queryKey: [REQUEST_DETAIL_QUERY_KEY, requestId],
        queryFn: async () => {
            if (!requestId) return null;
            return await getRequestByIdService(requestId);
        },
        enabled: !!requestId,
        staleTime: 30 * 1000,
    });
}

export function useApproveRequestMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: { request_id: any; user_id: any; status: string; note?: string }) => {
            return await approverUpdateStatus(payload);
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: [REQUESTS_QUERY_KEY] });
            queryClient.invalidateQueries({ queryKey: [REQUEST_DETAIL_QUERY_KEY, variables.request_id] });
        },
    });
}

export function useForwardRequestMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload: { request_id: any; user_id: any; new_user_id: any; note?: string }) => {
            return await approverForward(payload);
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: [REQUESTS_QUERY_KEY] });
            queryClient.invalidateQueries({ queryKey: [REQUEST_DETAIL_QUERY_KEY, variables.request_id] });
        },
    });
}
