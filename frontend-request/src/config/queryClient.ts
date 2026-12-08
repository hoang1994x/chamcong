import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 5 * 60 * 1000, // 5 phút cache không cần fetch lại
            gcTime: 10 * 60 * 1000, // 10 phút giữ trong garbage collection (trước đây là cacheTime)
            refetchOnWindowFocus: false, // Tránh fetch liên tục khi chuyển qua lại tab
            retry: 1, // Thử lại tối đa 1 lần khi lỗi mạng
        },
    },
});
