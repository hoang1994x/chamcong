import { useCallback, useState } from 'react';

/** Hook toast đơn giản, dùng chung với component Toast có sẵn */
export default function useToast() {
  const [toasts, setToasts] = useState([]);
  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);
  return { toasts, showToast };
}

