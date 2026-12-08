export interface IUser {
    id: number | string;
    name: string;
    email: string;
    department?: string;
    position?: string;
    avatar?: string | null;
    phoneNumber?: string;
    employee_code?: string;
    sex?: string;
    roles?: string[];
    permissions?: string[];
    createdAt?: string;
    updatedAt?: string;
}

export interface IRole {
    id: number;
    name: string;
    description?: string;
    permissions?: IPermission[];
    created_at?: string;
    updated_at?: string;
}

export interface IPermission {
    id: number;
    code: string;
    name: string;
    module: string;
    description?: string;
}

export interface IDepartment {
    id?: number;
    name: string;
    description?: string;
    leader_id?: number | string | null;
    requestTypes?: any[];
}
