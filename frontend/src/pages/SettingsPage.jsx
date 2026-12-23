import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  CheckCircle2,
  Eye,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Timer,
} from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader } from '../components/ui/Card'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { LOADER_VARIANTS } from '../components/ui/loaderVariants'
import { LoadingState } from '../components/ui/LoadingState'
import { useToast } from '../hooks/useToast'
import { apiRequest } from '../services/apiClient'
import { formatTimestamp } from '../utils/formatters'

export function SettingsPage() {
  const { health, onRefreshHealth, settings, updateSettings, resetSettings } =
    useOutletContext()
  const { notify } = useToast()

  const [apiUrlInput, setApiUrlInput] = useState(settings.apiBaseUrl)
  const [pollInterval, setPollInterval] = useState(settings.healthPollIntervalSec)
  const [maxUploadMb, setMaxUploadMb] = useState(settings.maxUploadSizeMb)
  const [urlError, setUrlError] = useState('')
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [previewLoader, setPreviewLoader] = useState(false)
  const [previewReplayKey, setPreviewReplayKey] = useState(0)
  const [previewVariant, setPreviewVariant] = useState('image')

  // Admin Session & Security Events state (verified strictly by Backend)
  const [authState, setAuthState] = useState({
    authenticated: false,
    role: 'guest',
    admin_auth_configured: false,
  })
  const [accessKeyInput, setAccessKeyInput] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [securityEvents, setSecurityEvents] = useState([])

  const fetchSecurityEvents = useCallback(async () => {
    try {
      const { data } = await apiRequest('/api/security/events?limit=15')
      setSecurityEvents(data.events || [])
    } catch {
      setSecurityEvents([])
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/auth/me')
      .then(({ data }) => {
        if (cancelled) return
        setAuthState(data)
        if (data?.authenticated) {
          apiRequest('/api/security/events?limit=15')
            .then((res) => {
              if (!cancelled) setSecurityEvents(res.data?.events || [])
            })
            .catch(() => {})
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [settings.apiBaseUrl])

  const handleAdminLogin = async (event) => {
    event.preventDefault()
    if (!accessKeyInput.trim()) return
    setAuthLoading(true)
    try {
      const { data } = await apiRequest('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ access_key: accessKeyInput }),
      })
      setAccessKeyInput('')
      setAuthState({
        authenticated: Boolean(data.authenticated),
        role: data.role || 'admin',
        admin_auth_configured: true,
      })
      await fetchSecurityEvents()
      notify({
        title: 'เข้าสู่ระบบผู้ดูแลสำเร็จ',
        description: 'สร้าง HttpOnly Session Cookie แล้ว สามารถลบประวัติและดู Security Log ได้',
        variant: 'success',
      })
    } catch (err) {
      notify({
        title: 'เข้าสู่ระบบไม่สำเร็จ',
        description: err.message || 'รหัสผู้ดูแลไม่ถูกต้อง',
        variant: 'error',
      })
    } finally {
      setAuthLoading(false)
    }
  }

  const handleAdminLogout = async () => {
    setAuthLoading(true)
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' })
      setAuthState((prev) => ({
        ...prev,
        authenticated: false,
        role: 'guest',
      }))
      setSecurityEvents([])
      notify({
        title: 'ออกจากระบบผู้ดูแลแล้ว',
        description: 'เพิกถอน Session และลบ Cookie เรียบร้อย',
        variant: 'info',
      })
    } catch (err) {
      notify({
        title: 'ออกจากระบบไม่สำเร็จ',
        description: err.message,
        variant: 'error',
      })
    } finally {
      setAuthLoading(false)
    }
  }

  const currentDelayMs = Number(settings.loaderDelayMs ?? 900)
  const currentSplashMs = Number(settings.bootSplashMs ?? 2200)

  const DELAY_PRESETS = [
    { label: 'ปิด', ms: 0 },
    { label: 'เร็ว', ms: 600 },
    { label: 'พอดี', ms: 900 },
    { label: 'โชว์ลูกเล่น', ms: 1500 },
    { label: 'ช้า', ms: 2500 },
  ]

  const handleReplayPreview = () => {
    setPreviewLoader(true)
    setPreviewReplayKey((prev) => prev + 1)
  }

  const handleReplaySplash = () => {
    window.dispatchEvent(new Event('multidecode:replay-splash'))
  }

  const handleSaveConnection = (event) => {
    event.preventDefault()
    setUrlError('')

    const trimmed = apiUrlInput.trim().replace(/\/+$/, '')
    try {
      const parsed = new URL(trimmed)
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        setUrlError('URL ต้องขึ้นต้นด้วย http:// หรือ https://')
        return
      }
    } catch {
      setUrlError('กรุณากรอก URL ให้ถูกต้อง (เช่น http://127.0.0.1:8000)')
      return
    }

    const numericLimit = Number(maxUploadMb)
    if (Number.isNaN(numericLimit) || numericLimit < 1 || numericLimit > 100) {
      setUrlError('ขีดจำกัดขนาดอัปโหลดต้องอยู่ระหว่าง 1 MB ถึง 100 MB')
      return
    }

    updateSettings({
      apiBaseUrl: trimmed,
      healthPollIntervalSec: Number(pollInterval),
      maxUploadSizeMb: numericLimit,
    })

    notify({
      title: 'บันทึกการตั้งค่าแล้ว',
      description: 'อัปเดตที่อยู่ Backend และขีดจำกัดความปลอดภัยเรียบร้อย',
      variant: 'success',
    })
  }

  const handleConfirmReset = () => {
    resetSettings()
    setApiUrlInput('http://127.0.0.1:8000')
    setPollInterval(30)
    setMaxUploadMb(25)
    setUrlError('')
    setConfirmResetOpen(false)
    notify({
      title: 'คืนค่าเริ่มต้นแล้ว',
      description: 'รีเซ็ตการตั้งค่าทั้งหมดกลับเป็นค่าเริ่มต้นเรียบร้อย',
      variant: 'info',
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
            ตั้งค่าแพลตฟอร์ม
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            กำหนดค่าการเชื่อมต่อ FastAPI Backend, ขีดจำกัดความปลอดภัยในการอัปโหลด และรูปแบบการแสดงผล
          </p>
        </div>
        <Button
          variant="danger"
          size="sm"
          onClick={() => setConfirmResetOpen(true)}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          คืนค่าเริ่มต้น
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="การเชื่อมต่อ Backend และความปลอดภัยในการอัปโหลด"
            description="Frontend สื่อสารผ่าน FastAPI Backend เท่านั้น ไม่เชื่อมต่อฐานข้อมูล Supabase โดยตรง"
          />
          <CardContent>
            <form onSubmit={handleSaveConnection} className="space-y-4">
              <div>
                <label
                  htmlFor="api-base-url"
                  className="block text-xs font-semibold text-[#F8FAFC]"
                >
                  URL ของ FastAPI Backend
                </label>
                <input
                  id="api-base-url"
                  type="text"
                  value={apiUrlInput}
                  onChange={(e) => setApiUrlInput(e.target.value)}
                  placeholder="http://127.0.0.1:8000"
                  className="mt-1.5 h-9 w-full rounded-lg border border-[#263247] bg-[#0B0F19] px-3 font-mono text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  ค่าเริ่มต้นสำหรับการพัฒนาในเครื่อง: http://127.0.0.1:8000
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="poll-interval"
                    className="block text-xs font-semibold text-[#F8FAFC]"
                  >
                    รอบเวลาตรวจสอบสถานะ Backend
                  </label>
                  <select
                    id="poll-interval"
                    value={pollInterval}
                    onChange={(e) => setPollInterval(Number(e.target.value))}
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#263247] bg-[#0B0F19] px-3 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  >
                    <option value={10}>ทุก 10 วินาที</option>
                    <option value={30}>ทุก 30 วินาที</option>
                    <option value={60}>ทุก 60 วินาที</option>
                    <option value={0}>ตรวจสอบด้วยตนเองเท่านั้น</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="max-upload-mb"
                    className="block text-xs font-semibold text-[#F8FAFC]"
                  >
                    ขนาดไฟล์อัปโหลดสูงสุดฝั่งเบราว์เซอร์ (MB)
                  </label>
                  <input
                    id="max-upload-mb"
                    type="number"
                    min={1}
                    max={100}
                    value={maxUploadMb}
                    onChange={(e) => setMaxUploadMb(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#263247] bg-[#0B0F19] px-3 font-mono text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>

              {urlError && (
                <p className="text-xs font-medium text-[#FCA5A5]">{urlError}</p>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <Button type="submit" variant="primary" size="sm">
                  <Save className="h-3.5 w-3.5" />
                  บันทึกการตั้งค่า
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onRefreshHealth}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  ทดสอบ /api/health
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="การแสดงผลพื้นที่ทำงาน"
            description="บันทึกเฉพาะในเบราว์เซอร์ของคุณ"
            badge={<SlidersHorizontal className="h-3.5 w-3.5 text-[#38BDF8]" />}
          />
          <CardContent className="space-y-4">
            {/* สลับโหมดมืด / สว่าง */}
            <div>
              <p className="text-xs font-semibold text-[#F8FAFC]">
                ธีมการแสดงผล (โหมดมืด / สว่าง)
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'dark' })}
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    settings.theme !== 'light'
                      ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                      : 'border-[#263247] bg-[#0B0F19] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  โหมดมืด
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'light' })}
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    settings.theme === 'light'
                      ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                      : 'border-[#263247] bg-[#0B0F19] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  โหมดสว่าง
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-start justify-between gap-3 border-t border-[#263247] pt-4">
              <div>
                <p className="text-xs font-semibold text-[#F8FAFC]">
                  คำนวณ SHA-256 อัตโนมัติฝั่งเบราว์เซอร์
                </p>
                <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                  คำนวณค่าแฮชเบื้องต้นทันทีที่เลือกไฟล์
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoComputeClientHash}
                onChange={(e) =>
                  updateSettings({ autoComputeClientHash: e.target.checked })
                }
                className="mt-1 h-4 w-4 accent-[#38BDF8]"
              />
            </label>

            <label className="flex cursor-pointer items-start justify-between gap-3 border-t border-[#263247] pt-4">
              <div>
                <p className="text-xs font-semibold text-[#F8FAFC]">
                  ตารางแบบกระชับ (Compact Tables)
                </p>
                <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                  ลดระยะห่างแถวในตารางประวัติเพื่อดูข้อมูลได้มากขึ้น
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.compactTables}
                onChange={(e) =>
                  updateSettings({ compactTables: e.target.checked })
                }
                className="mt-1 h-4 w-4 accent-[#38BDF8]"
              />
            </label>

            <label className="flex cursor-pointer items-start justify-between gap-3 border-t border-[#263247] pt-4">
              <div>
                <p className="text-xs font-semibold text-[#F8FAFC]">
                  แสดงแถบแจ้งเตือนแหล่งที่มาข้อมูล
                </p>
                <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                  แสดงข้อความระบุชัดเจนเมื่อดูโหมดข้อมูลตัวอย่างหรือเซสชัน
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.showDemoDataNotices}
                onChange={(e) =>
                  updateSettings({ showDemoDataNotices: e.target.checked })
                }
                className="mt-1 h-4 w-4 accent-[#38BDF8]"
              />
            </label>

            {/* ตั้งเวลาหน่วงหน้าโหลดโมดูล */}
            <div className="border-t border-[#263247] pt-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="loader-delay-range"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]"
                >
                  <Timer className="h-3.5 w-3.5 text-[#38BDF8]" />
                  เวลาหน่วงหน้าโหลดโมดูล
                </label>
                <span className="rounded border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#38BDF8]">
                  {currentDelayMs === 0
                    ? 'ปิด (0 ms)'
                    : `${(currentDelayMs / 1000).toFixed(1)} วินาที`}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#94A3B8]">
                กำหนดเวลาแสดงหน้าโหลดรอเมื่อสลับโมดูลหรือเปิดหน้าเว็บ (0 – 3,000 ms)
              </p>

              <input
                id="loader-delay-range"
                type="range"
                min={0}
                max={3000}
                step={100}
                value={currentDelayMs}
                onChange={(e) =>
                  updateSettings({ loaderDelayMs: Number(e.target.value) })
                }
                className="mt-2.5 w-full cursor-pointer accent-[#38BDF8]"
              />

              <div className="mt-2 flex flex-wrap gap-1.5">
                {DELAY_PRESETS.map((preset) => (
                  <button
                    key={preset.ms}
                    type="button"
                    onClick={() => updateSettings({ loaderDelayMs: preset.ms })}
                    className={`cursor-pointer rounded-md border px-2 py-1 font-mono text-[10px] font-medium transition-colors ${
                      currentDelayMs === preset.ms
                        ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                        : 'border-[#263247] bg-[#0B0F19] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {preset.label} ({preset.ms}ms)
                  </button>
                ))}
              </div>

              <div className="mt-3">
                <p className="mb-1.5 text-[11px] text-[#94A3B8]">
                  เลือกสไตล์โมดูลที่ต้องการดูตัวอย่าง (8 สไตล์ไม่ซ้ำกัน):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(LOADER_VARIANTS).map(([key, item]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setPreviewVariant(key)
                        setPreviewLoader(true)
                        setPreviewReplayKey((prev) => prev + 1)
                      }}
                      className={`cursor-pointer rounded-md border px-2 py-1 text-[10px] font-medium transition-colors ${
                        previewVariant === key && previewLoader
                          ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                          : 'border-[#263247] bg-[#0B0F19] text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleReplayPreview}
                >
                  <Play className="h-3.5 w-3.5" />
                  เล่นตัวอย่างโมดูล
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPreviewLoader((prev) => !prev)}
                >
                  <Eye className="h-3.5 w-3.5 text-[#38BDF8]" />
                  {previewLoader ? 'ซ่อนตัวอย่าง' : 'เปิด/ปิดตัวอย่าง'}
                </Button>
              </div>
            </div>

            {/* ตั้งเวลาหน้าโหลดเข้าเว็บเต็มจอ (Intro Splash) */}
            <div className="border-t border-[#263247] pt-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="boot-splash-range"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]"
                >
                  <Timer className="h-3.5 w-3.5 text-[#8B5CF6]" />
                  หน้าโหลดเข้าเว็บ (Intro Splash)
                </label>
                <span className="rounded border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#A78BFA]">
                  {currentSplashMs === 0
                    ? 'ปิด (0 ms)'
                    : `${(currentSplashMs / 1000).toFixed(1)} วินาที`}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#94A3B8]">
                หน้าจอโหลดเต็มจอก่อนเข้าสู่ MultiDecode (กดข้ามได้ตลอดด้วยปุ่ม Skip หรือ Esc)
              </p>
              <input
                id="boot-splash-range"
                type="range"
                min={0}
                max={4000}
                step={200}
                value={currentSplashMs}
                onChange={(e) =>
                  updateSettings({ bootSplashMs: Number(e.target.value) })
                }
                className="mt-2.5 w-full cursor-pointer accent-[#8B5CF6]"
              />
              <div className="mt-2.5">
                <Button
                  variant="accent"
                  size="sm"
                  className="w-full"
                  onClick={handleReplaySplash}
                >
                  <Play className="h-3.5 w-3.5" />
                  เล่นหน้าโหลดเข้าเว็บ (Intro Splash)
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {previewLoader && (
        <div className="mx-auto max-w-2xl">
          <LoadingState
            key={`${previewVariant}-${previewReplayKey}`}
            variant={previewVariant}
            title={`กำลังโหลดโมดูล: ${LOADER_VARIANTS[previewVariant]?.name || ''}`}
            description="หน้าโหลดย่อยแบบเฉพาะทาง แตกต่างกันในแต่ละโมดูลและแตกต่างจากหน้าโหลดหลัก"
            moduleCode={LOADER_VARIANTS[previewVariant]?.badge}
            durationMs={currentDelayMs > 0 ? currentDelayMs : 1500}
          />
        </div>
      )}

      {/* การควบคุมสิทธิ์ผู้ดูแลระบบและบันทึกความปลอดภัย */}
      <Card>
        <CardHeader
          title="สิทธิ์ผู้ดูแลระบบและความปลอดภัย (Admin Access Control)"
          description="ปกป้องคำสั่งลบประวัติ (DELETE /api/history/{id}) และบันทึกความปลอดภัย (Security Events) ด้วย HttpOnly Cookie + ป้องกัน Brute Force"
          badge={
            <Badge
              variant={authState.authenticated ? 'success' : 'neutral'}
              dot
            >
              {authState.authenticated ? 'ผู้ดูแลระบบ (Admin)' : 'โหมดผู้เยี่ยมชม (Read/Analyze)'}
            </Badge>
          }
        />
        <CardContent className="space-y-4">
          {authState.authenticated ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-3">
                <div className="flex items-center gap-2.5 text-xs text-[#BBF7D0]">
                  <Lock className="h-4 w-4 shrink-0 text-[#22C55E]" />
                  <span>
                    ยืนยันตัวตนผู้ดูแลแล้วผ่าน <strong className="text-[#F8FAFC]">HttpOnly Session Cookie</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={fetchSecurityEvents}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    รีเฟรช Security Log
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={handleAdminLogout}
                    disabled={authLoading}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    ออกจากระบบ
                  </Button>
                </div>
              </div>

              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#38BDF8]" />
                  บันทึกเหตุการณ์ความปลอดภัยล่าสุด ({securityEvents.length})
                </p>
                {securityEvents.length === 0 ? (
                  <p className="rounded-lg border border-[#263247] bg-[#0B0F19] px-4 py-3 text-xs text-[#94A3B8]">
                    ยังไม่พบเหตุการณ์ผิดปกติในเซสชันนี้
                  </p>
                ) : (
                  <div className="max-h-56 divide-y divide-[#263247] overflow-y-auto rounded-lg border border-[#263247] bg-[#0B0F19]">
                    {securityEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-[11px]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Badge
                            variant={
                              ev.severity === 'high' || ev.severity === 'critical'
                                ? 'error'
                                : ev.severity === 'medium'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {ev.event_type}
                          </Badge>
                          <span className="truncate text-[#F8FAFC]">
                            {ev.message}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-[#64748B]">
                          {ev.client_ip} · {formatTimestamp(ev.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleAdminLogin}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <label
                  htmlFor="admin-access-key"
                  className="block text-xs font-semibold text-[#F8FAFC]"
                >
                  รหัสผู้ดูแลระบบ (ADMIN_ACCESS_KEY)
                </label>
                <input
                  id="admin-access-key"
                  type="password"
                  autoComplete="current-password"
                  value={accessKeyInput}
                  onChange={(e) => setAccessKeyInput(e.target.value)}
                  placeholder="กรอกรหัสผู้ดูแลเพื่อปลดล็อกการลบประวัติและดู Security Log"
                  className="mt-1.5 h-9 w-full rounded-lg border border-[#263247] bg-[#0B0F19] px-3 font-mono text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
                {!authState.admin_auth_configured && (
                  <p className="mt-1 text-[11px] text-[#F59E0B]">
                    หมายเหตุ: ยังไม่ได้กำหนด ADMIN_ACCESS_KEY บนเซิร์ฟเวอร์ ระบบจึงล็อกสิทธิ์ลบประวัติไว้โดยอัตโนมัติ (Fail-Closed)
                  </p>
                )}
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={authLoading || !accessKeyInput.trim()}
              >
                <KeyRound className="h-4 w-4" />
                {authLoading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบผู้ดูแล'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          title="ข้อมูลสถานะ Backend แบบสด (GET /api/health)"
          description="ผลลัพธ์ JSON ดิบจากเซิร์ฟเวอร์ FastAPI"
          badge={
            <Badge
              variant={
                health.status === 'online'
                  ? 'success'
                  : health.status === 'checking'
                    ? 'primary'
                    : 'error'
              }
              dot
            >
              {health.status === 'online'
                ? 'ออนไลน์'
                : health.status === 'checking'
                  ? 'กำลังตรวจ'
                  : 'ออฟไลน์'}
            </Badge>
          }
          action={
            <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
              <Server className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>ตรวจสอบเมื่อ: {formatTimestamp(health.lastChecked)}</span>
            </div>
          }
        />
        <CardContent className="space-y-3">
          <pre className="overflow-x-auto rounded-lg border border-[#263247] bg-[#0B0F19] p-4 font-mono text-xs leading-relaxed text-[#38BDF8]">
            {health.data
              ? JSON.stringify(health.data, null, 2)
              : JSON.stringify(
                  {
                    status: health.status,
                    error: health.error || 'ยังไม่ได้รับการตอบกลับ',
                    endpoint: `${settings.apiBaseUrl}/api/health`,
                  },
                  null,
                  2,
                )}
          </pre>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-[#22C55E]" />
              ไม่ใช้ AI API ภายนอกและไม่เสียค่า API
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#38BDF8]" />
              เก็บความลับฐานข้อมูลเฉพาะใน backend/.env เท่านั้น
            </span>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmResetOpen}
        title="ยืนยันการคืนค่าเริ่มต้น?"
        description="ระบบจะรีเซ็ต URL ของ FastAPI กลับเป็น http://127.0.0.1:8000, รอบตรวจสอบทุก 30 วินาที, ขีดจำกัดไฟล์ 25 MB และการตั้งค่าหน้าจอทั้งหมด"
        confirmLabel="คืนค่าเริ่มต้น"
        variant="warning"
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  )
}
