import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  Check,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Server,
  Settings,
  Sun,
  Terminal,
  Trash2,
  User,
} from 'lucide-react'
import { NAV_ITEMS } from '../../utils/navigation'
import { formatRelativeTime } from '../../utils/formatters'
import { Tooltip } from '../ui/Tooltip'
import { Badge } from '../ui/Badge'

export function Topbar({
  onOpenMobileMenu,
  health,
  onRefreshHealth,
  theme = 'dark',
  onToggleTheme,
  notifications,
  onMarkAllRead,
  onClearNotifications,
}) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const searchInputRef = useRef(null)
  const searchBoxRef = useRef(null)
  const notifRef = useRef(null)
  const profileRef = useRef(null)

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  )

  const searchResults = useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) return NAV_ITEMS
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(trimmed) ||
        item.title.toLowerCase().includes(trimmed) ||
        item.description.toLowerCase().includes(trimmed) ||
        item.keywords.some((kw) => kw.includes(trimmed)),
    )
  }, [query])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
        setSearchFocused(true)
      } else if (event.key === 'Escape') {
        setSearchFocused(false)
        setNotifOpen(false)
        setProfileOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target)) {
        setSearchFocused(false)
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false)
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSelectNav = (path) => {
    navigate(path)
    setQuery('')
    setSearchFocused(false)
  }

  const statusMeta =
    health.status === 'online'
      ? {
          label: `API ออนไลน์${health.latencyMs !== null ? ` · ${health.latencyMs}ms` : ''}`,
          dot: 'bg-[#22C55E]',
          border: 'border-[#22C55E]/30 bg-[#22C55E]/10 text-[#22C55E]',
          tip: `เชื่อมต่อ FastAPI สำเร็จ (${health.data?.project || 'MultiDecode'}) คลิกเพื่อตรวจสอบอีกครั้ง`,
        }
      : health.status === 'checking'
        ? {
            label: 'กำลังตรวจ API...',
            dot: 'bg-[#38BDF8] animate-pulse',
            border: 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]',
            tip: 'กำลังเชื่อมต่อปลายทาง FastAPI /api/health...',
          }
        : {
            label: 'API ออฟไลน์',
            dot: 'bg-[#EF4444]',
            border: 'border-[#EF4444]/35 bg-[#EF4444]/10 text-[#FCA5A5]',
            tip: `${health.error || 'ไม่สามารถเชื่อมต่อ Backend ได้'} คลิกเพื่อลองใหม่`,
          }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#263247] bg-[#111827]/95 px-4 backdrop-blur-sm lg:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="เปิดเมนูนำทาง"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#263247] bg-[#151D2E] text-[#94A3B8] hover:text-[#F8FAFC] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div ref={searchBoxRef} className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchResults.length > 0) {
                e.preventDefault()
                handleSelectNav(searchResults[0].path)
              }
            }}
            placeholder="ค้นหาโมดูล, เครื่องมือ, LSB, EXIF, Hex, รหัสมอร์ส..."
            aria-label="ค้นหาโมดูลและเครื่องมือนิติวิทยาศาสตร์"
            className="h-9 w-full rounded-lg border border-[#263247] bg-[#0B0F19] pr-14 pl-9 text-sm text-[#F8FAFC] placeholder-[#64748B] transition-colors focus:border-[#38BDF8] focus:outline-none"
          />
          <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-[#263247] bg-[#151D2E] px-1.5 py-0.5 font-mono text-[10px] text-[#64748B] sm:inline-block">
            Ctrl K
          </kbd>

          {searchFocused && (
            <div className="absolute top-full left-0 z-40 mt-2 w-full overflow-hidden rounded-xl border border-[#263247] bg-[#151D2E] shadow-2xl shadow-black/50">
              <div className="border-b border-[#263247] px-3 py-2 text-[11px] font-medium text-[#64748B]">
                ทางลัดด่วน ({searchResults.length})
              </div>
              <ul className="max-h-72 overflow-y-auto py-1">
                {searchResults.length === 0 ? (
                  <li className="px-3.5 py-4 text-center text-xs text-[#94A3B8]">
                    ไม่พบโมดูลที่ตรงกับ &ldquo;{query}&rdquo;
                  </li>
                ) : (
                  searchResults.map((item) => {
                    const Icon = item.icon
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectNav(item.path)}
                          className="flex w-full items-start gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#1B253A]"
                        >
                          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F8FAFC]">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-[#94A3B8]">
                              {item.description}
                            </p>
                          </div>
                        </button>
                      </li>
                    )
                  })
                )}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5">
        <Tooltip
          content={theme === 'dark' ? 'สลับเป็นโหมดสว่าง (Light)' : 'สลับเป็นโหมดมืด (Dark)'}
          position="bottom"
        >
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#263247] bg-[#151D2E] text-[#94A3B8] transition-all duration-150 hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#F59E0B]" />
            ) : (
              <Moon className="h-4 w-4 text-[#6D28D9]" />
            )}
          </button>
        </Tooltip>

        <Tooltip content={statusMeta.tip} position="bottom">
          <button
            type="button"
            onClick={onRefreshHealth}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors hover:brightness-110 ${statusMeta.border}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusMeta.dot}`} />
            <span className="hidden sm:inline">{statusMeta.label}</span>
            <RefreshCw
              className={`h-3 w-3 opacity-75 ${health.status === 'checking' ? 'animate-spin' : ''}`}
            />
          </button>
        </Tooltip>

        {/* การแจ้งเตือน */}
        <div ref={notifRef} className="relative">
          <Tooltip content="การแจ้งเตือนระบบ" position="bottom">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev)
                setProfileOpen(false)
              }}
              aria-label="เปิดการแจ้งเตือน"
              className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#263247] bg-[#151D2E] text-[#94A3B8] transition-colors hover:border-[#33435E] hover:text-[#F8FAFC]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-2 w-2 rounded-full bg-[#38BDF8]" />
              )}
            </button>
          </Tooltip>

          {notifOpen && (
            <div className="absolute top-full right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-[#263247] bg-[#151D2E] shadow-2xl shadow-black/50">
              <div className="flex items-center justify-between border-b border-[#263247] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#F8FAFC]">
                    เหตุการณ์ระบบ
                  </span>
                  {unreadCount > 0 && (
                    <Badge variant="primary">{unreadCount} ใหม่</Badge>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      title="ทำเครื่องหมายว่าอ่านทั้งหมด"
                      className="rounded p-1 text-[#94A3B8] hover:bg-[#1B253A] hover:text-[#F8FAFC]"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearNotifications}
                      title="ล้างการแจ้งเตือน"
                      className="rounded p-1 text-[#94A3B8] hover:bg-[#1B253A] hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#263247]">
                {notifications.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-[#94A3B8]">
                    ไม่มีการแจ้งเตือนในเซสชันนี้
                  </p>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      className={`px-4 py-3 ${item.read ? 'opacity-75' : 'bg-[#1B253A]/35'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-[#F8FAFC]">
                          {item.title}
                        </p>
                        <span className="text-[10px] text-[#64748B]">
                          {formatRelativeTime(item.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
                        {item.description}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* พื้นที่โปรไฟล์ */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev)
              setNotifOpen(false)
            }}
            aria-label="เปิดเมนูผู้ใช้งาน"
            className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg border border-[#263247] bg-[#151D2E] px-2.5 transition-colors hover:border-[#33435E]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#38BDF8]/15 text-[#38BDF8]">
              <User className="h-3.5 w-3.5" />
            </span>
            <div className="hidden text-left md:block">
              <p className="text-xs font-semibold leading-none text-[#F8FAFC]">
                นักวิเคราะห์ระบบ
              </p>
              <p className="mt-0.5 text-[10px] leading-none text-[#94A3B8]">
                เซสชันภายในเครื่อง
              </p>
            </div>
          </button>

          {profileOpen && (
            <div className="absolute top-full right-0 z-40 mt-2 w-64 overflow-hidden rounded-xl border border-[#263247] bg-[#151D2E] shadow-2xl shadow-black/50">
              <div className="border-b border-[#263247] px-4 py-3">
                <p className="text-xs font-semibold text-[#F8FAFC]">
                  พื้นที่วิเคราะห์นิติวิทยาศาสตร์
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                  โหมด CTF &amp; Hackathon · v1.0.0
                </p>
              </div>
              <div className="p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false)
                    navigate('/settings')
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-[#F8FAFC] transition-colors hover:bg-[#1B253A]"
                >
                  <Settings className="h-3.5 w-3.5 text-[#94A3B8]" />
                  ตั้งค่าแพลตฟอร์ม
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false)
                    onRefreshHealth()
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-[#F8FAFC] transition-colors hover:bg-[#1B253A]"
                >
                  <Server className="h-3.5 w-3.5 text-[#38BDF8]" />
                  ทดสอบการเชื่อมต่อ FastAPI
                </button>
                <div className="mt-1 flex items-center gap-2 rounded-lg border border-[#263247] bg-[#0B0F19] px-3 py-2 text-[11px] text-[#64748B]">
                  <Terminal className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                  <span>ไม่เรียกใช้งาน AI API ภายนอก</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
