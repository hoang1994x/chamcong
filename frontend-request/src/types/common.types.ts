export interface IApiResponse<T = any> {
    success?: boolean;
    message?: string;
    result?: T;
    data?: T;
    statusCode?: number;
    error?: string;
    errors?: any;
    total?: number;
}

export interface IPaginationParams {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: 'ASC' | 'DESC';
}
