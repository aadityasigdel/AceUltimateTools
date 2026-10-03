import { X } from 'lucide-react';
import type { Toast } from '../hooks/useToast';

interface ToastRegionProps {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}

export default function ToastRegion({ toasts, onDismiss }: ToastRegionProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="region" aria-label="Notifications">
      {toasts.map((toast) => (
        <div
          className={`toast toast-${toast.tone}`}
          key={toast.id}
          role="group"
          aria-label={`${toast.tone} notification`}
        >
          <span role={toast.tone === 'error' ? 'alert' : 'status'} aria-atomic="true">
            {toast.message}
          </span>
          <button
            className="toast-dismiss"
            type="button"
            aria-label="Dismiss notification"
            onClick={() => onDismiss(toast.id)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
