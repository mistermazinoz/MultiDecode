import { NavLink } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Lock, ShieldCheck, X } from 'lucide-react'
import { NAV_ITEMS } from '../../utils/navigation'
import { Tooltip } from '../ui/Tooltip'

const SECTIONS = ['พื้นที่ทำงาน', 'โมดูลนิติวิทยาศาสตร์', 'บันทึกข้อมูล', 'ระบบ']

function BrandLogo({ collapsed }) {
  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#263247] bg-[#0B0F19]">
        <svg
          width="18"
          height="18"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M6 23V9L16 17.5L26 9V23"
            stroke="#38BDF8"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="23.5" r="2.2" fill="#8B5CF6" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-bold tracking-tight text-[#F8FAFC]">
            Multi<span className="text-[#38BDF8]">Decode</span>
          </p>
          <p className="truncate text-[10px] tracking-wide text-[#64748B]">
            ชุดเครื่องมือนิติวิทยาศาสตร์
          </p>
        </div>
      )}
    </div>
  )
}

function ZeroAiModeBadge({ collapsed }) {
  if (collapsed) {
    return (
      <div className="shrink-0 border-t border-[#263247] bg-[#111827] p-3">
        <Tooltip
          content="โหมดไม่ใช้ AI API · ประมวลผลด้วย Open Source 100% และไม่รันไฟล์ผู้ใช้"
          position="right"
        >
          <div className="relative flex h-10 w-full select-none items-center justify-center rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 text-[#22C55E]">
            <ShieldCheck className="h-4 w-4" />
            <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
          </div>
        </Tooltip>
      </div>
    )
  }

  return (
    <div className="shrink-0 border-t border-[#263247] bg-[#111827] p-3">
      <div className="relative select-none overflow-hidden rounded-xl border border-[#22C55E]/30 bg-[#0B0F19] p-3 shadow-sm">
        {/* Subtle emerald accent top bar */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#22C55E]/80 via-[#38BDF8]/60 to-transparent"
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#22C55E]/35 bg-[#22C55E]/12 text-[#22C55E]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <p className="text-xs font-semibold text-[#F8FAFC]">
                โหมดไม่ใช้ AI API
              </p>
              <p className="mt-0.5 font-mono text-[9px] tracking-wider text-[#22C55E]">
                ZERO-AI · LOCAL ENGINE
              </p>
            </div>
          </div>
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22C55E]" />
          </span>
        </div>

        <p className="mt-2.5 text-[11px] leading-relaxed text-[#94A3B8]">
          ประมวลผลด้วยไลบรารี Open Source ล้วน ไม่มีค่า API และไม่รันไฟล์ผู้ใช้งาน
        </p>

        <div className="mt-2.5 flex items-center gap-1.5 border-t border-[#263247] pt-2 font-mono text-[10px]">
          <span className="inline-flex items-center gap-1 rounded-md border border-[#263247] bg-[#111827] px-2 py-0.5 text-[#38BDF8]">
            Open Source
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-[#263247] bg-[#111827] px-2 py-0.5 text-[#94A3B8]">
            <Lock className="h-2.5 w-2.5 text-[#22C55E]" />
            Read-Only
          </span>
        </div>
      </div>
    </div>
  )
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const renderNavLinks = (isCollapsed) => (
    <nav
      className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4"
      aria-label="เมนูนำทางหลัก"
    >
      {SECTIONS.map((section) => {
        const items = NAV_ITEMS.filter((item) => item.section === section)
        return (
          <div key={section}>
            {!isCollapsed && (
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wide text-[#64748B]">
                {section}
              </p>
            )}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon
                const link = (
                  <NavLink
                    to={item.path}
                    end={item.path === '/'}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
                        isCollapsed ? 'justify-center px-2' : ''
                      } ${
                        isActive
                          ? 'border border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#F8FAFC]'
                          : 'border border-transparent text-[#94A3B8] hover:bg-[#151D2E] hover:text-[#F8FAFC]'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-colors ${
                            isActive
                              ? 'text-[#38BDF8]'
                              : 'text-[#64748B] group-hover:text-[#94A3B8]'
                          }`}
                        />
                        {!isCollapsed && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </>
                    )}
                  </NavLink>
                )

                return (
                  <li key={item.id}>
                    {isCollapsed ? (
                      <Tooltip content={item.label} position="right">
                        {link}
                      </Tooltip>
                    ) : (
                      link
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )

  return (
    <>
      {/* Desktop Sidebar: sticky top-0 h-screen keeps header & Zero-AI badge permanently fixed */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#263247] bg-[#111827] transition-[width] duration-200 lg:flex ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#263247] px-4">
          <BrandLogo collapsed={collapsed} />
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'ขยายแถบเมนูด้านข้าง' : 'ย่อแถบเมนูด้านข้าง'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#263247] bg-[#151D2E] text-[#94A3B8] transition-colors hover:border-[#33435E] hover:text-[#F8FAFC]"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {renderNavLinks(collapsed)}

        <ZeroAiModeBadge collapsed={collapsed} />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="เมนูนำทางมือถือ"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#263247] bg-[#111827] shadow-2xl">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#263247] px-4">
              <BrandLogo collapsed={false} />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="ปิดเมนูนำทาง"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#263247] bg-[#151D2E] text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavLinks(false)}
            <ZeroAiModeBadge collapsed={false} />
          </aside>
        </div>
      )}
    </>
  )
}
