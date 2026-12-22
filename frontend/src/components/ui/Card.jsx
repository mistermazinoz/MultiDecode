export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-xl border border-[#263247] bg-[#151D2E] transition-colors duration-150 ${className}`}
    >
      {children}
    </div>
  )
}

export function CardHeader({
  title,
  description,
  badge,
  action,
  className = '',
}) {
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-3 border-b border-[#263247] px-5 py-4 ${className}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
            {title}
          </h3>
          {badge}
        </div>
        {description && (
          <p className="mt-1 break-words text-xs text-[#94A3B8] [overflow-wrap:anywhere]">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export function CardContent({ children, className = '' }) {
  return <div className={`p-5 ${className}`}>{children}</div>
}
