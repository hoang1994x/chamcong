import axios from './customize-axios';
import { IApprovalWorkflow } from '../types';

/**
 * Lấy toàn bộ danh sách các luồng phê duyệt
 */
export async function getAllWorkflowsService(): Promise<IApprovalWorkflow[]> {
    const response = await axios.get('/workflows');
    return response.data?.result || response.data || [];
}

/**
 * Lấy chi tiết luồng phê duyệt theo mã loại đề nghị
 */
export async function getWorkflowByRequestTypeService(requestTypeId: number | string): Promise<IApprovalWorkflow> {
    const response = await axios.get(`/workflows/${requestTypeId}`);
    return response.data?.result || response.data;
}

export const getWorkflowDetailService = getWorkflowByRequestTypeService;

/**
 * Cập nhật cấu hình các bước duyệt của một loại đề nghị
 */
export async function updateWorkflowService(requestTypeId: number | string, data: any): Promise<any> {
    const response = await axios.put(`/workflows/${requestTypeId}`, data);
    return response.data;
}

/**
 * Khôi phục luồng duyệt về cấu hình mặc định chuẩn
 */
export async function resetWorkflowService(requestTypeId: number | string): Promise<any> {
    const response = await axios.post(`/workflows/${requestTypeId}/reset`);
    return response.data;
}

export const resetWorkflowToDefaultService = resetWorkflowService;

/**
 * Lấy danh mục Cấp bậc & Vị trí định biên từ sơ đồ tổ chức HRMS VIP
 */
export async function getWorkflowOrgMetadataService(): Promise<{
    jobLevels: Array<{ id: number; code: string; name: string; rankOrder: number }>;
    positions: Array<{ id: number; code: string; title: string; orgUnitName: string; rankOrder: number }>;
}> {
    const response = await axios.get('/workflows/org-metadata');
    return response.data?.result || response.data || { jobLevels: [], positions: [] };
}

/**
 * Chạy thử luồng phê duyệt động trực tiếp từ Sơ đồ tổ chức & Kiêm nhiệm
 */
export async function simulateWorkflowService(payload: {
    userIdOrCode: number | string;
    steps: any[];
    amount?: number;
    leaveDays?: number;
    requestTypeId?: number;
}): Promise<any> {
    const response = await axios.post('/workflows/simulate', payload);
    return response.data?.result || response.data;
}
