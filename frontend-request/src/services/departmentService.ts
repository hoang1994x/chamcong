import axios from './customize-axios';
import { REQUEST_TYPE_METADATA } from '../constants/requestTypes.constants';

function extractDepartmentsWithRequestTypes(departments: any[]) {
    const departmentMap = new Map();

    departments
        .filter((dept) => dept && dept.name)
        .forEach((dept) => {
            const list = Array.isArray(dept.requestTypes) ? dept.requestTypes : [];
            departmentMap.set(dept.name, {
                departmentName: dept.name,
                description: dept.description || '',
                team_leader: dept.team_leader || null,
                teamLeader: dept.teamLeader || null,
                userCount: dept._count?.users ?? 0,
                requestTypes: list.map((rt: any) => ({
                    id: rt.id,
                    requestTypeId: rt.id,
                    name: rt.name,
                    requestTypeName: rt.name,
                    path: rt.path,
                    requestTypePath: rt.path,
                    description: rt.description,
                    form_schema: rt.form_schema,
                    approval_type: rt.approval_type,
                    approval_deadline_hours: rt.approval_deadline_hours,
                    despartmentName: dept.name,
                })),
            });
        });

    const existingIds = new Set();
    const existingPaths = new Set();
    departmentMap.forEach((dept) => {
        dept.requestTypes.forEach((rt: any) => {
            existingIds.add(rt.id);
            existingPaths.add(rt.requestTypePath);
        });
    });

    Object.values(REQUEST_TYPE_METADATA).forEach((meta: any) => {
        if (!existingIds.has(meta.id) && !existingPaths.has(meta.path)) {
            const targetDeptName = meta.departmentName || 'Khác';
            if (!departmentMap.has(targetDeptName)) {
                departmentMap.set(targetDeptName, {
                    departmentName: targetDeptName,
                    description: `Phòng ban ${targetDeptName}`,
                    team_leader: null,
                    teamLeader: null,
                    userCount: 0,
                    requestTypes: [],
                });
            }
            departmentMap.get(targetDeptName).requestTypes.push({
                id: meta.id,
                requestTypeId: meta.id,
                name: meta.name,
                requestTypeName: meta.name,
                path: meta.path,
                requestTypePath: meta.path,
                despartmentName: targetDeptName,
            });
        }
    });

    return Array.from(departmentMap.values()).filter((dept) => dept.requestTypes.length > 0);
}

export async function getDepartmentsServiceInclude(): Promise<any[]> {
    try {
        const response = await axios.get('/department/getallinclude');
        if (response.status === 200) {
            return extractDepartmentsWithRequestTypes(response.data.result || []);
        } else {
            throw new Error('Không thể lấy danh sách phòng ban');
        }
    } catch (error: any) {
        if (error.response) {
            throw new Error(error.response.data.message || 'Lỗi từ server');
        } else if (error.request) {
            throw new Error('Không thể kết nối đến server');
        } else {
            throw new Error(error.message || 'Đã xảy ra lỗi khi lấy danh sách phòng ban');
        }
    }
}

export const getAllDepartmentInclude = getDepartmentsServiceInclude;

export async function getAllDepartment(): Promise<any[]> {
    const response = await axios.get('/department/getall');
    const raw = response.data;
    return Array.isArray(raw) ? raw : Array.isArray(raw?.result) ? raw.result : Array.isArray(raw?.data) ? raw.data : [];
}

export async function createDepartmentService(data: {
    name: string;
    description?: string;
    team_leader?: number | null;
}): Promise<any> {
    const response = await axios.post('/department/create', data);
    return response.data;
}

export async function updateDepartmentService(
    name: string,
    data: {
        newName?: string;
        description?: string;
        team_leader?: number | null;
    },
): Promise<any> {
    const response = await axios.put(`/department/update/${encodeURIComponent(name)}`, data);
    return response.data;
}

export async function deleteDepartmentService(name: string, fallbackDepartment?: string): Promise<any> {
    const response = await axios.delete(`/department/delete/${encodeURIComponent(name)}`, {
        data: { name, fallbackDepartment },
    });
    return response.data;
}

export async function transferRequestTypesDepartmentService(data: {
    requestTypeIds: number[];
    targetDepartment: string;
    syncWorkflowDepartment?: boolean;
}): Promise<any> {
    const response = await axios.put('/department/transfer-request-types', data);
    return response.data;
}
