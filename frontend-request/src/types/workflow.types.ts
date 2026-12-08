export type ApproverType =
    | 'DIRECT_MANAGER'
    | 'DEPARTMENT_LEADER'
    | 'SPECIFIC_DEPARTMENT_LEADER'
    | 'SPECIFIC_USER'
    | 'ROLE';

export interface IWorkflowStep {
    step: number;
    title: string;
    approver_type: ApproverType;
    department?: string;
    user_id?: number | string | null;
    role_code?: string;
    is_required?: boolean;
    deadline_hours?: number;
}

export interface IApprovalWorkflow {
    id?: number;
    request_type_id: number;
    request_type_code?: string;
    request_type_name: string;
    department_name?: string;
    approval_type: 'sequential' | 'parallel';
    deadline_hours: number;
    steps: IWorkflowStep[];
    is_active?: boolean;
    description?: string;
}
