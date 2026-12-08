import axios from './customize-axios';
import { REQUEST_TYPE_METADATA } from '../constants/requestTypes.constants';
import { IRequestType } from '../types';

function mergeStandardRequestTypes(requestTypes: IRequestType[]): IRequestType[] {
    const existingIds = new Set(requestTypes.map((type) => type.id));
    const existingPaths = new Set(requestTypes.map((type) => type.path));
    const missingTypes: IRequestType[] = Object.values(REQUEST_TYPE_METADATA)
        .filter((type: any) => !existingIds.has(type.id) && !existingPaths.has(type.path))
        .map((type: any) => ({
            id: type.id,
            name: type.name,
            path: type.path,
            departmentName: type.departmentName,
            despartmentName: type.departmentName,
        }));

    return [...requestTypes, ...missingTypes];
}

export async function getAllRequestTypeService(): Promise<IRequestType[]> {
    try {
        const response = await axios.get('/requesttype/getall');
        if (response.status === 200) {
            return mergeStandardRequestTypes(response.data.result || []);
        } else {
            throw new Error('Không thể lấy danh sách yêu cầu');
        }
    } catch (error: any) {
        if (error.response) {
            throw new Error(error.response.data.message || 'Lỗi từ server');
        } else if (error.request) {
            throw new Error('Không thể kết nối đến server');
        } else {
            throw new Error(error.message || 'Đã xảy ra lỗi khi lấy danh sách yêu cầu');
        }
    }
}

export async function createRequestTypeService(data: any): Promise<any> {
    const response = await axios.post('/requesttype/create', data);
    return response.data;
}

export async function updateRequestTypeSchemaService(id: number | string, data: any): Promise<any> {
    const response = await axios.put(`/requesttype/updateschema/${id}`, data);
    return response.data;
}

export async function updateRequestTypeService(id: number | string, data: any): Promise<any> {
    const response = await axios.put(`/requesttype/${id}`, data);
    return response.data;
}

export async function deleteRequestTypeService(id: number | string): Promise<any> {
    const response = await axios.delete(`/requesttype/${id}`);
    return response.data;
}

export async function getRequestTypeByIdService(id: number | string): Promise<any> {
    const response = await axios.get(`/requesttype/getbyid/${id}`);
    return response.data;
}
