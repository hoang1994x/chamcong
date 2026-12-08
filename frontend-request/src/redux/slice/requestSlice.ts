import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getAllRequestService } from '../../services/requestService';

const fetchRequests = createAsyncThunk('request/fetchRequests', async ({ requestTypeId, user_id, page, pageSize }: any) => {
    const response = await getAllRequestService(requestTypeId, user_id, page, pageSize);
    if (response) {
        return response;
    } else {
        throw new Error('Không thể lấy danh sách yêu cầu');
    }
});

// Helper function to remove Vietnamese diacritics
const removeDiacritics = (str: string) => {
    return (str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
};

const buildSearchIndex = (req: any): string => {
    const parts = [
        req.requestName,
        req.requestor?.name,
        req.status,
        req.requestType?.name,
        req.requestStatus?.label,
    ].filter(Boolean);
    return removeDiacritics(parts.join(' '));
};

const requestSlice = createSlice({
    name: 'request',
    initialState: {
        requestData: [] as any[],
        originalData: [] as any[],
        page: 1,
        totalPages: 1,
        total: 0,
        pageSize: 100,
        loading: false,
        error: null as string | null,
    },
    reducers: {
        setRequestData: (state, action) => {
            state.requestData = action.payload;
        },
        setPage: (state, action) => {
            state.page = action.payload;
        },
        filterRequests: (state, action) => {
            const searchValue = removeDiacritics(action.payload || '').trim();
            if (!searchValue) {
                state.requestData = state.originalData;
            } else {
                state.requestData = state.originalData.filter((request) =>
                    request._searchIndex
                        ? request._searchIndex.includes(searchValue)
                        : buildSearchIndex(request).includes(searchValue),
                );
            }
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchRequests.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchRequests.fulfilled, (state, action) => {
                const rawList = Array.isArray(action.payload?.result) ? action.payload.result : [];
                // Pre-index search tokens for instant O(N) substring search
                const indexedList = rawList.map((item: any) => ({
                    ...item,
                    _searchIndex: buildSearchIndex(item),
                }));

                state.requestData = indexedList;
                state.originalData = indexedList;
                state.page = action.payload?.pagination?.page || 1;
                state.totalPages = action.payload?.pagination?.totalPages || 1;
                state.total = action.payload?.pagination?.total || indexedList.length;

                state.loading = false;
            })
            .addCase(fetchRequests.rejected, (state, action) => {
                state.loading = false;
                state.error = action.error.message || 'Lỗi khi tải danh sách yêu cầu';
            });
    },
});

export { fetchRequests };
export const { setRequestData, filterRequests, setPage } = requestSlice.actions;
export default requestSlice.reducer;
