import { useCallback, useMemo } from 'react';
import { toast } from 'sonner';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

/**
 * Hook toast dùng sonner. Giữ nguyên API cũ `{ toasts, showToast }`
 * để các trang không phải đổi logic. Component <Toast /> chỉ còn là no-op.
 */
export default function useToast() {
  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    if (type === 'success') toast.success(message);
    else if (type === 'error') toast.error(message);
    else if (type === 'warning') toast.warning(message);
    else toast.info(message);
  }, []);
  const toasts = useMemo(() => [] as unknown[], []);
  return { toasts, showToast };
}
