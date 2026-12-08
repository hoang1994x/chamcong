import axios from './customize-axios';

export interface AuditLogItem {
    id: number;
    user_id: number | null;
    user_name: string | null;
    user_email: string | null;
    action: string;
    entity_type: string;
    entity_id: string | null;
    description: string | null;
    old_values: any;
    new_values: any;
    ip_address: string | null;
    user_agent: string | null;
    created_at: string;
}

export interface AuditLogsQuery {
    page?: number;
    limit?: number;
    entity_type?: string;
    entity_id?: string;
    user_id?: number | string;
    action?: string;
}

export const getAuditLogs = (params?: AuditLogsQuery) => {
    return axios.get('/audit-logs', { params });
};

export const getEntityAuditHistory = (entityType: string, entityId: string | number) => {
    return axios.get(`/audit-logs/entity/${entityType}/${entityId}`);
};
