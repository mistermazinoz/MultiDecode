import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  AudioWaveform,
  Binary,
  CheckCircle2,
  Copy,
  FileSearch,
  Image as ImageIcon,
  Info,
  RefreshCw,
  Server,
  ShieldAlert,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { useToast } from '../hooks/useToast'
import { apiRequest } from '../services/apiClient'
import {
  DEMO_ANALYSIS_SERIES_7D,
  DEMO_DASHBOARD_STATS,
  DEMO_FILE_TYPE_DISTRIBUTION,
  DEMO_RECENT_ACTIVITIES,
  DEMO_RECENT_HISTORY,
} from '../utils/demoData'
import { formatBytes, formatRelativeTime } from '../utils/formatters'
import { TOOL_DIRECTORY } from '../utils/navigation'

const STAT_ICONS = {
  'total-files': FileSearch,
  'images-analyzed': ImageIcon,
  'audio-analyzed': AudioWaveform,
  'hidden-detected': ShieldAlert,
}

const STATUS_BADGE = {
  signal_flagged: { label: 'พบสัญญาณต้องสงสัย', variant: 'warning' },
  completed: { label: 'เสร็จสมบูรณ์', variant: 'success' },
  clean_no_match: { label: 'ไม่พบสัญญาณชัดเจน', variant: 'neutral' },
}

const DAY_TH = {
  Mon: 'จ.',
  Tue: 'อ.',
  Wed: 'พ.',
  Thu: 'พฤ.',
  Fri: 'ศ.',
  Sat: 'ส.',
  Sun: 'อา.',
}

const DB_STATUS_TH = {
  connected: 'เชื่อมต่อแล้ว',
  migration_required: 'เชื่อมต่อแล้ว (รอสร้างตาราง SQL)',
  auth_error: 'คีย์ไม่ถูกต้อง',
  not_configured: 'ยังไม่ได้ตั้งค่า',
  connection_error: 'เชื่อมต่อไม่สำเร็จ',
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-[#33435E] bg-[#0B0F19] px-3 py-2 shadow-xl">
      {label && (
        <p className="mb-1.5 text-[11px] font-semibold text-[#F8FAFC]">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={entry.name}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-1.5 text-[#94A3B8]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-[#F8FAFC]">
              {entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { health, onRefreshHealth, settings } = useOutletContext()
  const { notify } = useToast()

  const [liveData, setLiveData] = useState(null)
  const [loadingStats, setLoadingStats] = useState(false)
  const [useDemoView, setUseDemoView] = useState(false)
  const [historyFilter, setHistoryFilter] = useState('')

  const fetchDashboardStats = useCallback(async () => {
    setLoadingStats(true)
    try {
      const { data } = await apiRequest('/api/dashboard/stats')
      setLiveData(data)
    } catch {
      setLiveData(null)
    } finally {
      setLoadingStats(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/dashboard/stats')
      .then(({ data }) => {
        if (!cancelled) setLiveData(data)
      })
      .catch(() => {
        if (!cancelled) setLiveData(null)
      })
    return () => {
      cancelled = true
    }
  }, [settings.apiBaseUrl, health.status])

  const isLight = settings.theme === 'light'
  const gridStroke = isLight ? '#E2E8F0' : '#263247'
  const axisTickColor = isLight ? '#475569' : '#94A3B8'
  const pieStrokeColor = isLight ? '#FFFFFF' : '#151D2E'

  const isDemo = useDemoView || !liveData
  const sourceLabel = isDemo
    ? 'ข้อมูลตัวอย่าง (DEMO)'
    : liveData.source === 'supabase_postgresql'
      ? 'ข้อมูลจริง · Supabase'
      : 'ข้อมูลจริง · เซสชันปัจจุบัน'

  const statCards = useMemo(() => {
    if (isDemo) return DEMO_DASHBOARD_STATS
    const s = liveData.stats
    return [
      {
        id: 'total-files',
        label: 'ไฟล์ที่วิเคราะห์ทั้งหมด',
        value: s.total_files,
        delta: liveData.database_configured
          ? 'บันทึกใน Supabase'
          : 'เซสชันปัจจุบัน',
        tone: 'primary',
      },
      {
        id: 'images-analyzed',
        label: 'ไฟล์ภาพที่วิเคราะห์',
        value: s.images_analyzed,
        delta: 'โมดูลภาพและ Stego',
        tone: 'primary',
      },
      {
        id: 'audio-analyzed',
        label: 'ไฟล์เสียงที่วิเคราะห์',
        value: s.audio_analyzed,
        delta: 'Waveform, มอร์ส และ LSB',
        tone: 'secondary',
      },
      {
        id: 'hidden-detected',
        label: 'สัญญาณต้องสงสัยที่ตรวจพบ',
        value: s.hidden_signals_flagged,
        delta: 'LSB / มอร์ส / ข้อมูลต่อท้าย',
        tone: 'warning',
      },
    ]
  }, [isDemo, liveData])

  const chartData = useMemo(() => {
    if (isDemo) return DEMO_ANALYSIS_SERIES_7D
    return (liveData?.timeline_7d || []).map((pt) => ({
      ...pt,
      day: DAY_TH[pt.day] || pt.day,
    }))
  }, [isDemo, liveData])

  const distData = isDemo
    ? DEMO_FILE_TYPE_DISTRIBUTION
    : liveData?.file_distribution || []
  const recentActivities = isDemo
    ? DEMO_RECENT_ACTIVITIES
    : liveData?.recent_activities || []
  const rawHistory = useMemo(
    () => (isDemo ? DEMO_RECENT_HISTORY : liveData?.recent_history || []),
    [isDemo, liveData],
  )

  const filteredHistory = useMemo(() => {
    const q = historyFilter.trim().toLowerCase()
    if (!q) return rawHistory
    return rawHistory.filter(
      (row) =>
        row.filename.toLowerCase().includes(q) ||
        row.analysis_type.toLowerCase().includes(q) ||
        row.sha256.toLowerCase().includes(q),
    )
  }, [historyFilter, rawHistory])

  const handleCopyHash = async (sha256) => {
    try {
      await navigator.clipboard.writeText(sha256)
      notify({
        title: 'คัดลอก SHA-256 แล้ว',
        description: `คัดลอก ${sha256.slice(0, 16)}... ลงคลิปบอร์ดแล้ว`,
        variant: 'success',
      })
    } catch {
      notify({ title: 'ไม่สามารถคัดลอกได้', variant: 'error' })
    }
  }

  return (
    <div className="space-y-6">
      {/* ส่วนหัวและทางลัดด่วน */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
              แดชบอร์ดภาพรวม
            </h1>
            <Badge variant={isDemo ? 'demo' : 'success'} dot>
              {sourceLabel}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            แพลตฟอร์มวิเคราะห์นิติวิทยาศาสตร์ดิจิทัลและถอดรหัสมัลติมีเดีย — ทำงานด้วยไลบรารี Open Source โดยไม่พึ่ง AI API
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setUseDemoView((prev) => !prev)}
          >
            {useDemoView ? 'สลับกลับเป็นข้อมูลจริง' : 'ดูตัวอย่างข้อมูล (Demo)'}
          </Button>
          <Link to="/image-analysis">
            <Button variant="primary" size="sm">
              <ImageIcon className="h-3.5 w-3.5" />
              วิเคราะห์ภาพ
            </Button>
          </Link>
          <Link to="/audio-analysis">
            <Button variant="secondary" size="sm">
              <AudioWaveform className="h-3.5 w-3.5 text-[#8B5CF6]" />
              วิเคราะห์เสียง
            </Button>
          </Link>
          <Link to="/cipher-decoder">
            <Button variant="secondary" size="sm">
              <Binary className="h-3.5 w-3.5 text-[#38BDF8]" />
              ถอดรหัสข้อความ
            </Button>
          </Link>
        </div>
      </div>

      {/* แจ้งเตือนแหล่งที่มาของข้อมูลอย่างชัดเจน */}
      {isDemo && settings.showDemoDataNotices && (
        <div className="flex items-start gap-3 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/8 px-4 py-3 text-xs leading-relaxed text-[#FDE68A]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
          <div>
            <span className="font-semibold text-[#F8FAFC]">
              กำลังแสดงโหมดข้อมูลตัวอย่าง (Demo Data):
            </span>{' '}
            การ์ด กราฟ และตารางที่ติดป้าย{' '}
            <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[10px]">
              ข้อมูลตัวอย่าง
            </span>{' '}
            เป็นข้อมูลจำลองเพื่อแสดงรูปแบบการใช้งานเท่านั้น ไม่ใช่ผลการวิเคราะห์จริง กด{' '}
            <button
              type="button"
              onClick={() => setUseDemoView(false)}
              className="cursor-pointer font-semibold text-[#38BDF8] underline"
            >
              สลับกลับเป็นข้อมูลจริง
            </button>{' '}
            เพื่อดูสถิติจริงจากระบบ
          </div>
        </div>
      )}

      {!isDemo && !liveData?.database_configured && settings.showDemoDataNotices && (
        <div className="flex items-start gap-3 rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/8 px-4 py-3 text-xs leading-relaxed text-[#BAE6FD]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
          <div>
            <span className="font-semibold text-[#F8FAFC]">
              โหมดสถิติจริงประจำเซสชัน:
            </span>{' '}
            แสดงผลการวิเคราะห์จริงที่เกิดขึ้นในเซสชัน FastAPI ปัจจุบัน หากต้องการบันทึกถาวรลง Supabase PostgreSQL ให้กำหนดค่า{' '}
            <code className="rounded bg-[#0B0F19] px-1.5 py-0.5 font-mono text-[11px] text-[#38BDF8]">
              DATABASE_URL
            </code>{' '}
            ในไฟล์ <code className="font-mono text-[#F8FAFC]">backend/.env</code>
          </div>
        </div>
      )}

      {health.status === 'offline' && (
        <ErrorState
          title="ไม่สามารถเชื่อมต่อ FastAPI Backend ได้"
          description={`ไม่สามารถเข้าถึง ${settings.apiBaseUrl}/api/health (${health.error || 'การเชื่อมต่อถูกปฏิเสธ'}) หากใช้งานผ่าน Render Free เซิร์ฟเวอร์อาจหลับอยู่ กรุณารอสักครู่แล้วกดเชื่อมต่อใหม่`}
          onRetry={() => {
            onRefreshHealth()
            fetchDashboardStats()
          }}
          retryLabel="เชื่อมต่อใหม่"
        />
      )}

      {/* การ์ดสถิติหลัก */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = STAT_ICONS[stat.id] || Activity
          const iconTone =
            stat.tone === 'secondary'
              ? 'border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#A78BFA]'
              : stat.tone === 'warning'
                ? 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]'
                : 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]'

          return (
            <Card key={stat.id} className="hover:border-[#33435E]">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border ${iconTone}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <Badge variant={isDemo ? 'demo' : 'success'}>
                    {isDemo ? 'ข้อมูลตัวอย่าง' : 'ข้อมูลจริง'}
                  </Badge>
                </div>
                <p className="mt-4 text-xs font-medium text-[#94A3B8]">
                  {stat.label}
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#F8FAFC]">
                    {stat.value}
                  </span>
                  <span className="text-[11px] text-[#64748B]">{stat.delta}</span>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </section>

      {/* กราฟภาพรวมและสัดส่วนไฟล์ */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="ภาพรวมการวิเคราะห์ (7 วันล่าสุด)"
            description="จำนวนการวิเคราะห์แยกตามประเภทสื่อในแต่ละวัน"
            badge={
              <Badge variant={isDemo ? 'demo' : 'success'}>
                {sourceLabel}
              </Badge>
            }
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={fetchDashboardStats}
                disabled={loadingStats}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingStats ? 'animate-spin' : ''}`}
                />
                รีเฟรช
              </Button>
            }
          />
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke={gridStroke}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <RechartsTooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="images"
                    name="ไฟล์ภาพ"
                    stroke="#38BDF8"
                    strokeWidth={2}
                    fill="#38BDF8"
                    fillOpacity={0.12}
                  />
                  <Area
                    type="monotone"
                    dataKey="audio"
                    name="ไฟล์เสียง"
                    stroke="#8B5CF6"
                    strokeWidth={2}
                    fill="#8B5CF6"
                    fillOpacity={0.12}
                  />
                  <Area
                    type="monotone"
                    dataKey="forensics"
                    name="ตรวจสอบไฟล์"
                    stroke="#22C55E"
                    strokeWidth={2}
                    fill="#22C55E"
                    fillOpacity={0.08}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#263247] pt-3 text-xs text-[#94A3B8]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
                ไฟล์ภาพ
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" />
                ไฟล์เสียง
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                ตรวจสอบไฟล์เชิงลึก
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="สัดส่วนประเภทไฟล์"
            description="จำแนกตามหมวดหมู่สื่อที่นำเข้าวิเคราะห์"
            badge={
              <Badge variant={isDemo ? 'demo' : 'success'}>
                {sourceLabel}
              </Badge>
            }
          />
          <CardContent>
            {distData.length === 0 ? (
              <EmptyState
                compact
                icon={FileSearch}
                title="ยังไม่มีรายการวิเคราะห์"
                description="ลองอัปโหลดภาพ เสียง หรือไฟล์ไบนารีเพื่อดูสัดส่วนข้อมูลจริง"
              />
            ) : (
              <>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={distData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={74}
                        paddingAngle={3}
                        stroke={pieStrokeColor}
                        strokeWidth={2}
                      >
                        {distData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="mt-2 space-y-2 border-t border-[#263247] pt-3">
                  {distData.map((item) => (
                    <li
                      key={item.name}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="flex items-center gap-2 text-[#94A3B8]">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#F8FAFC]">
                        {item.value}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* สถานะ Backend และกิจกรรมล่าสุด */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="flex flex-col xl:col-span-5">
          <CardHeader
            title="สถานะการเชื่อมต่อ Backend"
            description="ตรวจสอบเซิร์ฟเวอร์ FastAPI และโมดูลแบบสด"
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
              <Button variant="secondary" size="sm" onClick={onRefreshHealth}>
                <RefreshCw
                  className={`h-3.5 w-3.5 ${health.status === 'checking' ? 'animate-spin' : ''}`}
                />
                ทดสอบ
              </Button>
            }
          />
          <CardContent className="flex flex-1 flex-col justify-between gap-3.5">
            <div className="space-y-3">
              {/* แถวบนเต็มความกว้าง: ที่อยู่ API */}
              <div className="rounded-lg border border-[#263247] bg-[#0B0F19] px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-[#64748B]">ที่อยู่ API ปลายทาง</p>
                  <span className="font-mono text-[10px] text-[#64748B]">
                    GET /api/health
                  </span>
                </div>
                <p
                  title={settings.apiBaseUrl}
                  className="mt-1 truncate font-mono text-xs font-medium text-[#F8FAFC]"
                >
                  {settings.apiBaseUrl}
                </p>
              </div>

              {/* แถวกลาง 2 ช่องสมส่วน: ความหน่วง + Supabase */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-[#263247] bg-[#0B0F19] px-3.5 py-3">
                  <p className="text-[11px] text-[#64748B]">ความหน่วง (Latency)</p>
                  <p className="mt-1 font-mono text-base font-bold tabular-nums text-[#38BDF8]">
                    {health.latencyMs !== null ? `${health.latencyMs} ms` : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-[#263247] bg-[#0B0F19] px-3.5 py-3">
                  <p className="text-[11px] text-[#64748B]">ฐานข้อมูล Supabase</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        health.data?.database_status === 'connected'
                          ? 'bg-[#22C55E]'
                          : health.data?.database_status === 'migration_required'
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#64748B]'
                      }`}
                    />
                    <span className="truncate text-xs font-semibold text-[#F8FAFC]">
                      {DB_STATUS_TH[health.data?.database_status] || 'ยังไม่ได้ตั้งค่า'}
                    </span>
                  </div>
                </div>
              </div>

              {/* แถวล่าง: สถานะเอนจินย่อย 6 โมดูล */}
              <div className="rounded-lg border border-[#263247] bg-[#0B0F19] px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-[#64748B]">ความพร้อมของโมดูลฝั่ง Server</p>
                  <span className="text-[11px] font-medium text-[#22C55E]">
                    {health.data ? 'พร้อมใช้งานครบ' : 'รอการเชื่อมต่อ'}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  {[
                    { key: 'image_analysis', label: 'วิเคราะห์ภาพ' },
                    { key: 'audio_analysis', label: 'วิเคราะห์เสียง' },
                    { key: 'steganography', label: 'Stego LSB' },
                    { key: 'cipher_decoder', label: 'ถอดรหัส' },
                    { key: 'file_forensics', label: 'ตรวจไฟล์' },
                    { key: 'database', label: 'ฐานข้อมูล' },
                  ].map((mod) => {
                    const st = health.data?.modules?.[mod.key]
                    const ok = st === 'ready' || st === 'connected'
                    return (
                      <div
                        key={mod.key}
                        className="flex items-center gap-1.5 rounded-md border border-[#263247] bg-[#111827] px-2 py-1.5 text-[11px]"
                      >
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            ok ? 'bg-[#22C55E]' : 'bg-[#64748B]'
                          }`}
                        />
                        <span className="truncate text-[#94A3B8]">{mod.label}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* แถบสรุปด้านล่างยึดติดขอบล่างให้สมส่วนกับการ์ดข้างๆ */}
            <div className="flex items-center justify-between rounded-lg border border-[#263247] bg-[#111827] px-3.5 py-2 text-[11px] text-[#94A3B8]">
              <span className="flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5 text-[#38BDF8]" />
                ตรวจสอบล่าสุด:{' '}
                <strong className="font-medium text-[#F8FAFC]">
                  {formatRelativeTime(health.lastChecked)}
                </strong>
              </span>
              <Link
                to="/settings"
                className="font-medium text-[#38BDF8] hover:underline"
              >
                ตั้งค่า API
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="flex flex-col xl:col-span-7">
          <CardHeader
            title="กิจกรรมล่าสุด"
            description="บันทึกการประมวลผลในระบบนิติวิทยาศาสตร์"
            badge={
              <Badge variant={isDemo ? 'demo' : 'success'}>
                {sourceLabel}
              </Badge>
            }
            action={
              <Link
                to="/history"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:underline"
              >
                ดูประวัติทั้งหมด
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {recentActivities.length === 0 ? (
            <CardContent className="flex flex-1 items-center justify-center">
              <EmptyState
                compact
                icon={Activity}
                title="ยังไม่มีกิจกรรมการวิเคราะห์"
                description="เมื่อเริ่มวิเคราะห์ภาพ เสียง Stego หรือตรวจสอบไฟล์ รายการกิจกรรมจะแสดงที่นี่ทันที"
              />
            </CardContent>
          ) : (
            <CardContent className="max-h-[340px] flex-1 divide-y divide-[#263247] overflow-y-auto p-0">
              {recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#1B253A]/35"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                        act.severity === 'warning'
                          ? 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]'
                          : 'border-[#22C55E]/30 bg-[#22C55E]/10 text-[#22C55E]'
                      }`}
                    >
                      {act.severity === 'warning' ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#F8FAFC]">
                        {act.activity_type || act.type}
                      </p>
                      <p
                        title={act.description}
                        className="mt-0.5 break-words text-xs text-[#94A3B8] [overflow-wrap:anywhere]"
                      >
                        {act.description}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#64748B]">
                    {formatRelativeTime(act.created_at || act.timestamp)}
                  </span>
                </div>
              ))}
            </CardContent>
          )}
        </Card>
      </section>

      {/* เครื่องมือที่พร้อมใช้งาน */}
      <section>
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            โมดูลวิเคราะห์ที่พร้อมใช้งาน
          </h2>
          <p className="text-xs text-[#94A3B8]">
            เลือกเครื่องมือสำหรับตรวจสอบไฟล์ภาพ ไฟล์เสียง ข้อมูลที่ซ่อนอยู่ ถอดรหัสข้อความ หรือวิเคราะห์โครงสร้างไฟล์
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {TOOL_DIRECTORY.map((tool) => {
            const Icon = tool.icon
            return (
              <Link
                key={tool.id}
                to={tool.path}
                className="group flex flex-col justify-between rounded-xl border border-[#263247] bg-[#151D2E] p-5 transition-colors hover:border-[#38BDF8]/50 hover:bg-[#182236]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#263247] bg-[#0B0F19] text-[#38BDF8] group-hover:border-[#38BDF8]/40">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="neutral">{tool.phase}</Badge>
                      <Badge variant="success" dot>
                        {tool.status}
                      </Badge>
                    </div>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-[#F8FAFC] group-hover:text-[#38BDF8]">
                    {tool.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                    {tool.summary}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#263247] pt-3">
                  <span className="font-mono text-[11px] text-[#64748B]">
                    {tool.formats}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#64748B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#38BDF8]" />
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* ประวัติการวิเคราะห์ล่าสุด */}
      <Card>
        <CardHeader
          title="ประวัติการวิเคราะห์ล่าสุด"
          description="รายการไฟล์ที่ผ่านการตรวจสอบล่าสุด"
          badge={
            <Badge variant={isDemo ? 'demo' : 'success'}>
              {sourceLabel}
            </Badge>
          }
          action={
            <input
              type="text"
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              placeholder="กรองชื่อไฟล์หรือ SHA-256..."
              aria-label="กรองประวัติการวิเคราะห์ล่าสุด"
              className="h-8 w-52 rounded-lg border border-[#263247] bg-[#0B0F19] px-3 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#38BDF8] focus:outline-none"
            />
          }
        />
        {filteredHistory.length === 0 ? (
          <CardContent>
            <EmptyState
              compact
              icon={FileSearch}
              title="ยังไม่มีประวัติการวิเคราะห์"
              description="เริ่มต้นวิเคราะห์ไฟล์ในโมดูลใดก็ได้เพื่อบันทึกข้อมูลจริง หรือกดปุ่มดูตัวอย่างข้อมูล (Demo) ด้านบน"
            />
          </CardContent>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#263247] bg-[#111827] text-[11px] text-[#64748B]">
                  <th className="px-5 py-3 font-medium">ชื่อไฟล์</th>
                  <th className="px-4 py-3 font-medium">โมดูล</th>
                  <th className="px-4 py-3 font-medium">ขนาด</th>
                  <th className="px-4 py-3 font-medium">SHA-256</th>
                  <th className="px-4 py-3 font-medium">สถานะ</th>
                  <th className="px-5 py-3 text-right font-medium">เวลา</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263247]">
                {filteredHistory.map((row) => {
                  const status =
                    STATUS_BADGE[row.status] || STATUS_BADGE.completed
                  return (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-[#1B253A]/40"
                    >
                      <td
                        className={`max-w-[200px] px-5 font-mono font-medium text-[#F8FAFC] sm:max-w-[260px] ${
                          settings.compactTables ? 'py-2.5' : 'py-3.5'
                        }`}
                      >
                        <span
                          title={row.filename}
                          className="block truncate"
                        >
                          {row.filename}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 text-[#94A3B8]">
                        {row.analysis_type}
                      </td>
                      <td className="whitespace-nowrap px-4 font-mono tabular-nums text-[#94A3B8]">
                        {formatBytes(row.file_size)}
                      </td>
                      <td className="whitespace-nowrap px-4">
                        <button
                          type="button"
                          onClick={() => handleCopyHash(row.sha256)}
                          className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-[#94A3B8] hover:text-[#38BDF8]"
                        >
                          <span>{row.sha256.slice(0, 14)}...</span>
                          <Copy className="h-3 w-3 opacity-70" />
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4">
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-5 text-right text-[#64748B]">
                        {formatRelativeTime(row.created_at)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
