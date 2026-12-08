import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    getAllWorkflowsService,
    getWorkflowByRequestTypeService,
    updateWorkflowService,
    resetWorkflowService,
} from '../../services/workflowService';
import { IApprovalWorkflow, IApiResponse } from '../../types';

export const WORKFLOWS_QUERY_KEY = ['workflows'] as const;

export function useWorkflowsQuery() {
    return useQuery<IApprovalWorkflow[]>({
        queryKey: WORKFLOWS_QUERY_KEY,
        queryFn: async () => {
            const res = await getAllWorkflowsService();
            const data = (res as any)?.result || (res as any)?.data || (Array.isArray(res) ? res : []);
            return data;
        },
        staleTime: 5 * 60 * 1000,
    });
}

export function useWorkflowDetailQuery(requestTypeId: number | string | undefined) {
    return useQuery<IApprovalWorkflow | null>({
        queryKey: ['workflow', requestTypeId],
        queryFn: async () => {
            if (!requestTypeId) return null;
            const res = await getWorkflowByRequestTypeService(requestTypeId);
            return (res as any)?.result || res || null;
        },
        enabled: !!requestTypeId,
    });
}

export function useUpdateWorkflowMutation() {
    const queryClient = useQueryClient();
    return useMutation<IApiResponse, Error, { requestTypeId: number | string; data: any }>({
        mutationFn: async ({ requestTypeId, data }) => {
            return await updateWorkflowService(requestTypeId, data);
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: WORKFLOWS_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: ['workflow', variables.requestTypeId] });
        },
    });
}

export function useResetWorkflowMutation() {
    const queryClient = useQueryClient();
    return useMutation<IApiResponse, Error, number | string>({
        mutationFn: async (requestTypeId: number | string) => {
            return await resetWorkflowService(requestTypeId);
        },
        onSuccess: (_, requestTypeId) => {
            queryClient.invalidateQueries({ queryKey: WORKFLOWS_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: ['workflow', requestTypeId] });
        },
    });
}
