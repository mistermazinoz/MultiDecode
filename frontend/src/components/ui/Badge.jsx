const VARIANTS = {
  neutral: 'border-[#263247] bg-[#111827] text-[#94A3B8]',
  primary: 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]',
  secondary: 'border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#A78BFA]',
  success: 'border-[#22C55E]/30 bg-[#22C55E]/10 text-[#22C55E]',
  warning: 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]',
  error: 'border-[#EF4444]/30 bg-[#EF4444]/10 text-[#EF4444]',
  demo: 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FBBF24]',
}

export function Badge({
  children,
  variant = 'neutral',
  dot = false,
  className = '',
}) {
  const styles = VARIANTS[variant] || VARIANTS.neutral
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tracking-tight ${styles} ${className}`}
    >
      {dot && (
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      )}
      {children}
    </span>
  )
}
