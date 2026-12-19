import { Link } from 'react-router-dom'
import { useToastStore } from '@/store/toastStore'

export default function Toast() {
  const toast = useToastStore((state) => state.toast)
  const hideToast = useToastStore((state) => state.hideToast)

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {toast && (
        <div key={toast.id} className="toast">
          <span className="toast__check" aria-hidden="true">
            ✓
          </span>
          <span className="toast__message">{toast.message}</span>
          {toast.action && (
            <Link to={toast.action.to} onClick={hideToast} className="toast__action">
              {toast.action.label}
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
