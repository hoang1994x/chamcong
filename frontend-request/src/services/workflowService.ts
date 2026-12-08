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
