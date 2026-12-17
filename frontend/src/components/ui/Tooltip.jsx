export function Tooltip({ content, position = 'top', children }) {
  if (!content) return children

  const posClass =
    position === 'bottom'
      ? 'top-full left-1/2 -translate-x-1/2 mt-2'
      : position === 'left'
        ? 'right-full top-1/2 -translate-y-1/2 mr-2'
        : position === 'right'
          ? 'left-full top-1/2 -translate-y-1/2 ml-2'
          : 'bottom-full left-1/2 -translate-x-1/2 mb-2'

  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none invisible absolute z-40 w-max max-w-xs rounded-md border border-[#33435E] bg-[#0B0F19] px-2.5 py-1.5 text-[11px] font-medium text-[#F8FAFC] opacity-0 shadow-lg transition-all duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 ${posClass}`}
      >
        {content}
      </span>
    </span>
  )
}
