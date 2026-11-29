import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const TOAST_ICONS = {
  success: { Icon: CheckCircle2, color: 'var(--success-dark)' },
  error: { Icon: AlertCircle, color: 'var(--danger)' },
  info: { Icon: Info, color: 'var(--primary)' },
};

export default function Toast({ toasts }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((toast) => {
        const { Icon, color } = TOAST_ICONS[toast.type] || TOAST_ICONS.info;
        return (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            <Icon size={18} style={{ color, flexShrink: 0 }} aria-hidden="true" />
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}
