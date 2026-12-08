import { IUser } from './user.types';
import { IRequestType } from './request-type.types';

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'in_progress';

export interface IRequestApprover {
    id?: number;
    request_id?: number;
    user_id: number | string;
    step?: number;
    status: 'pending' | 'approved' | 'rejected';
    comment?: string;
    signed_at?: string;
    user?: IUser;
}

export interface IRequestFollower {
    id?: number;
    request_id?: number;
    user_id: number | string;
    user?: IUser;
}

export interface IRequest {
    id: number;
    requestName: string;
    requestType_id: number;
    requestor_id: number | string;
    status: RequestStatus;
    description?: string;
    form_data?: Record<string, any> | string;
    formData?: Record<string, any> | string;
    created_at?: string;
    updated_at?: string;
    requestor?: IUser;
    user?: IUser;
    requestType?: IRequestType;
    approvers?: IRequestApprover[];
    followers?: IRequestFollower[];
}
