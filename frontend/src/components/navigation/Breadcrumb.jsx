import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, Home } from 'lucide-react'
import { getNavItemByPath } from '../../utils/navigation'

export function Breadcrumb() {
  const { pathname } = useLocation()
  const activeItem = getNavItemByPath(pathname)

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-[#263247] bg-[#0B0F19] px-4 py-2.5 lg:px-6"
    >
      <ol className="flex items-center gap-1.5 text-xs">
        <li>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[#94A3B8] transition-colors hover:text-[#F8FAFC]"
          >
            <Home className="h-3.5 w-3.5" />
            <span>MultiDecode</span>
          </Link>
        </li>
        <li aria-hidden="true" className="text-[#475569]">
          <ChevronRight className="h-3.5 w-3.5" />
        </li>
        <li className="text-[#94A3B8]">{activeItem.section}</li>
        <li aria-hidden="true" className="text-[#475569]">
          <ChevronRight className="h-3.5 w-3.5" />
        </li>
        <li
          aria-current="page"
          className="font-medium text-[#F8FAFC]"
        >
          {activeItem.title}
        </li>
      </ol>
      <span className="hidden font-mono text-[11px] text-[#64748B] sm:inline">
        {activeItem.path}
      </span>
    </nav>
  )
}
