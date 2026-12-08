export type FormFieldType =
    | 'text'
    | 'textarea'
    | 'number'
    | 'select'
    | 'date'
    | 'datetime'
    | 'checkbox';

export interface IFormFieldOption {
    label: string;
    value: string | number;
}

export interface IFormField {
    name: string;
    label: string;
    type: FormFieldType;
    required?: boolean;
    placeholder?: string;
    defaultValue?: any;
    options?: string[] | IFormFieldOption[];
    description?: string;
}

export interface IFormSchema {
    fields: IFormField[];
}

export interface IRequestType {
    id: number;
    requestTypeId?: number;
    name: string;
    despartmentName?: string;
    departmentName?: string;
    path: string;
    description?: string | null;
    sort?: number;
    approval_type?: 'sequential' | 'parallel';
    approval_deadline_hours?: number;
    form_schema?: IFormSchema | string | null;
    created_at?: string;
    updated_at?: string;
    workflow?: any;
}
