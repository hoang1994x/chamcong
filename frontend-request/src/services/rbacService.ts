import axios from './customize-axios';

/**
 * Service API quản trị Phân quyền RBAC (Roles & Permissions)
 */

export const getMyPermissions = () => {
    return axios.get('/rbac/my-permissions');
};

export const getAllPermissions = () => {
    return axios.get('/rbac/permissions');
};

export const getAllRoles = () => {
    return axios.get('/rbac/roles');
};

export const getRoleById = (id) => {
    return axios.get(`/rbac/roles/${id}`);
};

export const createRole = (data) => {
    return axios.post('/rbac/roles', data);
};

export const updateRole = (id, data) => {
    return axios.put(`/rbac/roles/${id}`, data);
};

export const deleteRole = (id) => {
    return axios.delete(`/rbac/roles/${id}`);
};

export const getUserPermissions = (userId) => {
    return axios.get(`/rbac/users/${userId}/permissions`);
};

export const assignRolesToUser = (userId, roleIds) => {
    return axios.post(`/rbac/users/${userId}/roles`, { roleIds });
};

export const assignPermissionsToUser = (userId, permissions) => {
    return axios.post(`/rbac/users/${userId}/permissions`, { permissions });
};
