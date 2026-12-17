import { useCallback, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { ToastContext } from './ToastContext'

const VARIANT_STYLES = {
  info: {
    icon: Info,
    border: 'border-[#38BDF8]/40',
    iconColor: 'text-[#38BDF8]',
  },
  success: {
    icon: CheckCircle2,
    border: 'border-[#22C55E]/40',
    iconColor: 'text-[#22C55E]',
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-[#F59E0B]/40',
    iconColor: 'text-[#F59E0B]',
  },
  error: {
    icon: XCircle,
    border: 'border-[#EF4444]/40',
    iconColor: 'text-[#EF4444]',
  },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const notify = useCallback(
    ({ title, description, variant = 'info', duration = 4200 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev.slice(-4), { id, title, description, variant }])
      if (duration > 0) {
        setTimeout(() => {
          dismiss(id)
        }, duration)
      }
      return id
    },
    [dismiss],
  )

  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5"
      >
        {toasts.map((toast) => {
          const style = VARIANT_STYLES[toast.variant] || VARIANT_STYLES.info
          const Icon = style.icon
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-lg border bg-[#151D2E] px-4 py-3 shadow-xl shadow-black/40 transition-all duration-200 ${style.border}`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
              <div className="min-w-0 flex-1">
                {toast.title && (
                  <p className="text-sm font-medium text-[#F8FAFC]">
                    {toast.title}
                  </p>
                )}
                {toast.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-1 text-[#94A3B8] transition-colors hover:bg-[#1B253A] hover:text-[#F8FAFC]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
