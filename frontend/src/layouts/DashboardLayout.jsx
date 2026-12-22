import { Suspense, useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from '../components/navigation/Sidebar'
import { Topbar } from '../components/navigation/Topbar'
import { Breadcrumb } from '../components/navigation/Breadcrumb'
import { LoadingState } from '../components/ui/LoadingState'
import { RenderWakeNotice } from '../components/ui/RenderWakeNotice'
import { useBackendHealth } from '../hooks/useBackendHealth'
import { useLocalSettings } from '../hooks/useLocalSettings'
import { useToast } from '../hooks/useToast'
import { getNavItemByPath } from '../utils/navigation'

const ROUTE_LOADER_META = {
  '/': { code: 'OVERVIEW :: ANALYTICS_CORE', variant: 'overview' },
  '/image-analysis': { code: 'IMAGE_FORENSICS :: PILLOW_LSB', variant: 'image' },
  '/audio-analysis': { code: 'AUDIO_DSP :: LIBROSA_STFT', variant: 'audio' },
  '/steganography': { code: 'STEGO_ENGINE :: BITPLANE_SCAN', variant: 'stego' },
  '/cipher-decoder': { code: 'CIPHER_SUITE :: 9_CODECS', variant: 'cipher' },
  '/file-forensics': { code: 'FILE_FORENSICS :: MAGIC_EOF', variant: 'forensics' },
  '/history': { code: 'HISTORY_VAULT :: SUPABASE_DB', variant: 'history' },
  '/settings': { code: 'SYSTEM_CONFIG :: PREFERENCES', variant: 'settings' },
}

const NOTICE_DISMISS_KEY = 'multidecode.renderNoticeDismissed.v1'

export function DashboardLayout() {
  const location = useLocation()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [noticeDismissed, setNoticeDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(NOTICE_DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })
  const { settings, updateSettings, resetSettings } = useLocalSettings()
  const { notify } = useToast()

  const loaderDelayMs = Math.max(0, Number(settings.loaderDelayMs ?? 900))
  // Start with current path ready so initial entry uses BootSplashScreen without double-loading
  const [readyPath, setReadyPath] = useState(location.pathname)

  useEffect(() => {
    if (loaderDelayMs <= 0) return undefined
    const timer = setTimeout(() => {
      setReadyPath(location.pathname)
    }, loaderDelayMs)
    return () => clearTimeout(timer)
  }, [location.pathname, loaderDelayMs])

  const isRouteLoading = loaderDelayMs > 0 && readyPath !== location.pathname
  const activeNav = getNavItemByPath(location.pathname)
  const routeLoader = ROUTE_LOADER_META[location.pathname] || {
    code: 'MULTIDECODE :: CORE_ENGINE',
    variant: 'forensics',
  }

  const [notifications, setNotifications] = useState(() => [
    {
      id: 'init-ready',
      title: 'ระบบ MultiDecode พร้อมใช้งาน',
      description:
        'โมดูลวิเคราะห์ภาพ เสียง Steganography ถอดรหัสข้อความ ตรวจสอบไฟล์เชิงลึก และประวัติพร้อมทำงานโดยไม่ใช้ AI API',
      timestamp: new Date().toISOString(),
      read: false,
    },
  ])

  const handleHealthStatusChange = useCallback(
    (next) => {
      if (next.status === 'online') {
        setNotifications((prev) => [
          {
            id: `health-online-${Date.now()}`,
            title: 'เชื่อมต่อ Backend API สำเร็จ',
            description: `FastAPI ตอบกลับปกติใน ${next.latencyMs ?? 0}ms ที่ ${settings.apiBaseUrl}`,
            timestamp: new Date().toISOString(),
            read: false,
          },
          ...prev.slice(0, 14),
        ])
      } else if (next.status === 'offline') {
        setNotifications((prev) => [
          {
            id: `health-offline-${Date.now()}`,
            title: 'ไม่สามารถเชื่อมต่อ Backend API',
            description: `ไม่สามารถเข้าถึง ${settings.apiBaseUrl}/api/health (${next.error || 'เครือข่ายขัดข้อง'})`,
            timestamp: new Date().toISOString(),
            read: false,
          },
          ...prev.slice(0, 14),
        ])
      }
    },
    [settings.apiBaseUrl],
  )

  const health = useBackendHealth({
    apiBaseUrl: settings.apiBaseUrl,
    pollIntervalSec: settings.healthPollIntervalSec,
    onStatusChange: handleHealthStatusChange,
  })

  const handleManualHealthCheck = useCallback(async () => {
    const result = await health.refresh()
    if (result?.status === 'online') {
      notify({
        title: 'Backend API ทำงานปกติ',
        description: `เชื่อมต่อ ${settings.apiBaseUrl} สำเร็จ (${result.latencyMs}ms)`,
        variant: 'success',
      })
    } else {
      notify({
        title: 'Backend API ออฟไลน์',
        description: result?.error || `กรุณารัน FastAPI ที่ ${settings.apiBaseUrl}`,
        variant: 'error',
      })
    }
  }, [health, notify, settings.apiBaseUrl])

  const handleDismissNotice = () => {
    setNoticeDismissed(true)
    try {
      sessionStorage.setItem(NOTICE_DISMISS_KEY, '1')
    } catch {
      // Ignore storage errors
    }
  }

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })))
  }

  const handleClearNotifications = () => {
    setNotifications([])
  }

  const handleToggleTheme = useCallback(() => {
    const nextTheme = settings.theme === 'light' ? 'dark' : 'light'
    updateSettings({ theme: nextTheme })
    notify({
      title: nextTheme === 'light' ? 'เปลี่ยนเป็นโหมดสว่างแล้ว' : 'เปลี่ยนเป็นโหมดมืดแล้ว',
      description:
        nextTheme === 'light'
          ? 'ใช้งานธีมสว่างสำหรับสภาพแวดล้อมที่มีแสงมาก'
          : 'ใช้งานธีมมืดมาตรฐานสำหรับงานนิติวิทยาศาสตร์ดิจิทัล',
      variant: 'info',
      duration: 2400,
    })
  }, [notify, settings.theme, updateSettings])

  return (
    <div className="flex min-h-screen bg-[#0B0F19] text-[#F8FAFC] transition-colors duration-200">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          health={health}
          onRefreshHealth={handleManualHealthCheck}
          theme={settings.theme}
          onToggleTheme={handleToggleTheme}
          notifications={notifications}
          onMarkAllRead={handleMarkAllRead}
          onClearNotifications={handleClearNotifications}
        />
        <Breadcrumb />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 lg:px-6">
          {!noticeDismissed && (
            <RenderWakeNotice onDismiss={handleDismissNotice} />
          )}
          {isRouteLoading ? (
            <div className="mx-auto max-w-2xl py-6">
              <LoadingState
                key={location.pathname}
                title={`กำลังโหลดโมดูล: ${activeNav.title}`}
                description={activeNav.description}
                moduleCode={routeLoader.code}
                variant={routeLoader.variant}
                durationMs={loaderDelayMs}
              />
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="mx-auto max-w-2xl py-6">
                  <LoadingState
                    title={`กำลังโหลดโมดูล: ${activeNav.title}`}
                    description={activeNav.description}
                    moduleCode={routeLoader.code}
                    variant={routeLoader.variant}
                  />
                </div>
              }
            >
              <div key={location.pathname} className="animate-md-fade-up">
                <Outlet
                  context={{
                    health,
                    onRefreshHealth: handleManualHealthCheck,
                    settings,
                    updateSettings,
                    resetSettings,
                    onToggleTheme: handleToggleTheme,
                  }}
                />
              </div>
            </Suspense>
          )}
        </main>
      </div>
    </div>
  )
}
