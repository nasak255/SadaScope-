import { CircleCheck, CircleX, Info, X } from 'lucide-react';
import { useApp } from '../state/context';

export function ToastStack() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;
  return (
    <div className="toast-stack no-print" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          {t.type === 'success' ? <CircleCheck size={17} /> : t.type === 'error' ? <CircleX size={17} /> : <Info size={17} />}
          <span>{t.message}</span>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => dismissToast(t.id)} aria-label="إغلاق التنبيه" type="button">
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
