const VARIANTS = {
  primary:
    'border border-[#38BDF8]/40 bg-[#38BDF8] text-[#0B0F19] font-semibold hover:bg-[#7DD3FC] active:bg-[#0EA5E9]',
  secondary:
    'border border-[#263247] bg-[#151D2E] text-[#F8FAFC] hover:border-[#33435E] hover:bg-[#1B253A]',
  ghost:
    'border border-transparent bg-transparent text-[#94A3B8] hover:bg-[#151D2E] hover:text-[#F8FAFC]',
  danger:
    'border border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5] hover:bg-[#EF4444]/25 hover:text-[#F8FAFC]',
  accent:
    'border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#DDD6FE] hover:bg-[#8B5CF6]/25',
}

const SIZES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-10 px-5 text-sm gap-2',
  icon: 'h-9 w-9 p-0 justify-center',
}

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  type = 'button',
  disabled = false,
  className = '',
  ...props
}) {
  const variantClass = VARIANTS[variant] || VARIANTS.secondary
  const sizeClass = SIZES[size] || SIZES.md

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center rounded-lg font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 disabled:cursor-not-allowed disabled:opacity-50 ${variantClass} ${sizeClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
