import { useMemo } from 'react';
import { isApprovalExpiredForApprover, isApprovalLimitedRequestType } from '../utils/approvalDeadline';

// Helper to remove Vietnamese diacritics
export const removeDiacritics = (str: string) => {
    return (str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
};

export const getPendingApprovers = (request: any) => {
    if (!Array.isArray(request?.approvers)) return [];
    return request.approvers.filter((approver: any) => approver.status === 'pending');
};

// O(N) single-pass scan without intermediate array allocation
export const getNextPendingApprover = (pendingApprovers: any[]) => {
    if (!Array.isArray(pendingApprovers) || pendingApprovers.length === 0) return null;

    let next = null;
    let minStep = Infinity;
    for (let i = 0; i < pendingApprovers.length; i++) {
        const step = Number(pendingApprovers[i].step);
        if (step < minStep) {
            minStep = step;
            next = pendingApprovers[i];
        }
    }
    return next;
};

// O(N) single-pass scan without intermediate array allocation
export const getLastPendingApprover = (pendingApprovers: any[]) => {
    if (!Array.isArray(pendingApprovers) || pendingApprovers.length === 0) return null;

    let last = null;
    let maxStep = -Infinity;
    for (let i = 0; i < pendingApprovers.length; i++) {
        const step = Number(pendingApprovers[i].step);
        if (step > maxStep) {
            maxStep = step;
            last = pendingApprovers[i];
        }
    }
    return last;
};

export const isApproverDeadlineExpired = (approver: any) => {
    if (!approver?.deadline) return false;
    return new Date(approver.deadline) < new Date();
};

export const isRequestOverdue = (request: any, userId: number | string, activeRequestTypeId: any) => {
    if (request.status !== 'pending') return false;

    const pendingApprovers = getPendingApprovers(request);
    const nextApprover = getNextPendingApprover(pendingApprovers);
    const approverToCheck =
        nextApprover && String(nextApprover.user_id) === String(userId)
            ? nextApprover
            : getLastPendingApprover(pendingApprovers);

    if (!approverToCheck) return false;

    if (isApprovalLimitedRequestType(request?.requestType_id || activeRequestTypeId)) {
        return isApprovalExpiredForApprover(request, approverToCheck);
    }

    return isApproverDeadlineExpired(approverToCheck);
};

export interface UseFilteredRequestsOptions {
    requests: any[];
    activeTab: string;
    searchTerm?: string;
    userId: number | string;
    requestTypeId?: number | string;
}

export function useFilteredRequests({
    requests,
    activeTab,
    searchTerm = '',
    userId,
    requestTypeId,
}: UseFilteredRequestsOptions): any[] {
    return useMemo(() => {
        if (!Array.isArray(requests) || requests.length === 0) return [];

        // 1. Tab filtering
        let list: any[] = requests;
        switch (activeTab) {
            case 'Đang chờ duyệt':
                list = requests.filter((r) => r.status === 'pending');
                break;
            case 'Đã chấp nhận':
                list = requests.filter(
                    (r) => r.status === 'approved' && r.isReceived && !r.isCompleted,
                );
                break;
            case 'Đã hoàn thành':
                list = requests.filter((r) => r.status === 'approved' && r.isCompleted);
                break;
            case 'Đã từ chối':
                list = requests.filter((r) => r.status === 'rejected');
                break;
            case 'Đến lượt duyệt':
                list = requests.filter((r) => {
                    if (r.status !== 'pending') return false;
                    const nextApprover = getNextPendingApprover(getPendingApprovers(r));
                    return nextApprover && String(nextApprover.user_id) === String(userId);
                });
                break;
            case 'Quá hạn':
                list = requests.filter((r) => isRequestOverdue(r, userId, requestTypeId));
                break;
            case 'Đến lượt tiếp nhận':
                list = requests.filter((r) => r.status === 'approved' && !r.isReceived);
                break;
            case 'Tất cả':
            default:
                list = requests;
                break;
        }

        // 2. Search filtering using pre-indexed tokens
        const normalizedKeyword = removeDiacritics(searchTerm).trim();
        if (!normalizedKeyword) {
            return list;
        }

        return list.filter((r) => {
            if (r._searchIndex) {
                return r._searchIndex.includes(normalizedKeyword);
            }
            const fallbackIndex = removeDiacritics(
                `${r.requestName || ''} ${r.requestor?.name || ''} ${r.status || ''}`,
            );
            return fallbackIndex.includes(normalizedKeyword);
        });
    }, [requests, activeTab, searchTerm, userId, requestTypeId]);
}
