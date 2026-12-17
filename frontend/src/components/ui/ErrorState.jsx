import { AlertCircle, RefreshCw } from 'lucide-react'
import { Button } from './Button'

export function ErrorState({
  title = 'เกิดข้อผิดพลาด',
  description = 'เกิดข้อผิดพลาดระหว่างการประมวลผลคำขอ',
  onRetry,
  retryLabel = 'ลองใหม่',
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/8 px-5 py-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
        <div>
          <p className="text-sm font-semibold text-[#F8FAFC]">{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#FCA5A5]">
            {description}
          </p>
        </div>
      </div>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          className="shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {retryLabel}
        </Button>
      )}
    </div>
  )
}
