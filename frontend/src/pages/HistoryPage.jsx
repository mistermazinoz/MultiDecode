import { useCallback, useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Clock,
  Copy,
  Database,
  Eye,
  Info,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader } from '../components/ui/Card'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingState } from '../components/ui/LoadingState'
import { useToast } from '../hooks/useToast'
import { apiRequest } from '../services/apiClient'
import { DEMO_RECENT_HISTORY } from '../utils/demoData'
import { formatBytes, formatTimestamp } from '../utils/formatters'

const STATUS_BADGE = {
  signal_flagged: { label: 'พบสัญญาณต้องสงสัย', variant: 'warning' },
  completed: { label: 'เสร็จสมบูรณ์', variant: 'success' },
  clean_no_match: { label: 'ไม่พบสัญญาณชัดเจน', variant: 'neutral' },
}

export function HistoryPage() {
  const { settings } = useOutletContext()
  const { notify } = useToast()

  const [records, setRecords] = useState([])
  const [sourceInfo, setSourceInfo] = useState({
    source: 'session_memory',
    database_configured: false,
  })
  const [useDemoView, setUseDemoView] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [selectedDetail, setSelectedDetail] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await apiRequest('/api/history?limit=100')
      setRecords(data.items || [])
      setSourceInfo({
        source: data.source || 'session_memory',
        database_configured: Boolean(data.database_configured),
      })
    } catch (err) {
      setError(err.message || 'ไม่สามารถดึงข้อมูลประวัติการวิเคราะห์ได้')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/history?limit=100')
      .then(({ data }) => {
        if (cancelled) return
        setRecords(data.items || [])
        setSourceInfo({
          source: data.source || 'session_memory',
          database_configured: Boolean(data.database_configured),
        })
        setError('')
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'ไม่สามารถดึงข้อมูลประวัติการวิเคราะห์ได้')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [settings.apiBaseUrl])

  const activeRows = useDemoView ? DEMO_RECENT_HISTORY : records

  const analysisTypes = useMemo(() => {
    const unique = new Set(activeRows.map((r) => r.analysis_type))
    return ['all', ...Array.from(unique)]
  }, [activeRows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return activeRows.filter((row) => {
      const matchesType = typeFilter === 'all' || row.analysis_type === typeFilter
      const matchesQuery =
        !q ||
        row.filename.toLowerCase().includes(q) ||
        row.sha256.toLowerCase().includes(q) ||
        row.file_type.toLowerCase().includes(q)
      return matchesType && matchesQuery
    })
  }, [activeRows, search, typeFilter])

  const handleInspect = async (row) => {
    if (useDemoView) {
      setSelectedDetail({ ...row, decoded_results: [] })
      return
    }
    try {
      const { data } = await apiRequest(`/api/history/${row.id}`)
      setSelectedDetail(data)
    } catch (err) {
      notify({
        title: 'โหลดรายละเอียดไม่สำเร็จ',
        description: err.message,
        variant: 'error',
      })
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    if (useDemoView) {
      setDeleteTarget(null)
      notify({
        title: 'อยู่ในโหมดข้อมูลตัวอย่าง',
        description: 'สลับกลับเป็นข้อมูลจริงหากต้องการลบรายการที่บันทึกไว้',
        variant: 'info',
      })
      return
    }
    try {
      await apiRequest(`/api/history/${deleteTarget.id}`, { method: 'DELETE' })
      setRecords((prev) => prev.filter((item) => item.id !== deleteTarget.id))
      if (selectedDetail?.id === deleteTarget.id) setSelectedDetail(null)
      notify({
        title: 'ลบรายการแล้ว',
        description: `ลบประวัติของ ${deleteTarget.filename} เรียบร้อย`,
        variant: 'success',
      })
    } catch (err) {
      const isAuthErr = err.status === 401 || err.status === 403
      notify({
        title: isAuthErr ? 'ต้องใช้สิทธิ์ผู้ดูแลระบบ (Admin)' : 'ลบรายการไม่สำเร็จ',
        description: isAuthErr
          ? `${err.message} — ไปที่หน้า “ตั้งค่าระบบ” เพื่อเข้าสู่ระบบผู้ดูแลก่อน`
          : err.message,
        variant: isAuthErr ? 'warning' : 'error',
      })
    } finally {
      setDeleteTarget(null)
    }
  }

  const handleCopySha = async (sha) => {
    try {
      await navigator.clipboard.writeText(sha)
      notify({ title: 'คัดลอก SHA-256 แล้ว', variant: 'success' })
    } catch {
      notify({ title: 'ไม่สามารถคัดลอกได้', variant: 'error' })
    }
  }

  const badgeLabel = useDemoView
    ? 'ข้อมูลตัวอย่าง (DEMO)'
    : sourceInfo.source === 'supabase_postgresql'
      ? 'ข้อมูลจริง · Supabase'
      : 'ข้อมูลจริง · เซสชันปัจจุบัน'

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
              ประวัติการวิเคราะห์ทั้งหมด
            </h1>
            <Badge variant={useDemoView ? 'demo' : 'success'} dot>
              {badgeLabel}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            รายการประวัติการตรวจสอบไฟล์และผลลัพธ์ที่ถอดรหัสได้ผ่าน FastAPI และ Supabase PostgreSQL
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setUseDemoView((prev) => !prev)
              setSelectedDetail(null)
            }}
          >
            {useDemoView ? 'แสดงข้อมูลจริง' : 'ดูตัวอย่างข้อมูล (Demo)'}
          </Button>
          <Button variant="secondary" size="sm" onClick={loadHistory}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรช
          </Button>
        </div>
      </div>

      {!useDemoView && !sourceInfo.database_configured && (
        <div className="flex items-start gap-3 rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/8 px-4 py-3 text-xs text-[#BAE6FD]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
          <p>
            <span className="font-semibold text-[#F8FAFC]">
              กำลังใช้งานหน่วยความจำประจำเซสชัน:
            </span>{' '}
            ยังไม่ได้กำหนดค่า <code className="font-mono">DATABASE_URL</code> สำหรับ Supabase ระบบจึงจัดเก็บประวัติจริงไว้ในหน่วยความจำของเซิร์ฟเวอร์ชั่วคราว หากต้องการเก็บถาวรให้รันสคริปต์{' '}
            <code className="font-mono text-[#38BDF8]">
              backend/app/database/migrations/001_initial_schema.sql
            </code>{' '}
            และตั้งค่าใน <code className="font-mono">backend/.env</code>
          </p>
        </div>
      )}

      {error && !useDemoView && (
        <ErrorState
          title="ไม่สามารถโหลดประวัติการวิเคราะห์ได้"
          description={error}
          onRetry={loadHistory}
        />
      )}

      <Card>
        <CardHeader
          title={`รายการทั้งหมด (${filtered.length})`}
          description="ค้นหาจากชื่อไฟล์ ชนิด MIME หรือค่าแฮช SHA-256"
          badge={<Badge variant={useDemoView ? 'demo' : 'success'}>{badgeLabel}</Badge>}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อไฟล์หรือ SHA-256..."
                aria-label="ค้นหารายการประวัติ"
                className="h-8 w-56 rounded-lg border border-[#263247] bg-[#0B0F19] px-3 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                aria-label="กรองตามโมดูล"
                className="h-8 rounded-lg border border-[#263247] bg-[#0B0F19] px-2.5 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
              >
                {analysisTypes.map((t) => (
                  <option key={t} value={t}>
                    {t === 'all' ? 'ทุกโมดูล' : t}
                  </option>
                ))}
              </select>
            </div>
          }
        />

        {loading && !useDemoView ? (
          <CardContent>
            <LoadingState
              compact
              variant="history"
              title="กำลังโหลดประวัติการวิเคราะห์..."
            />
          </CardContent>
        ) : filtered.length === 0 ? (
          <CardContent>
            <EmptyState
              compact
              icon={Clock}
              title="ยังไม่มีรายการประวัติ"
              description="ลองวิเคราะห์ไฟล์ภาพ เสียง Steganography หรือไฟล์เชิงลึกเพื่อสร้างประวัติจริงที่นี่"
            />
          </CardContent>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#263247] bg-[#111827] text-[11px] text-[#64748B]">
                  <th className="px-5 py-3 font-medium">ชื่อไฟล์</th>
                  <th className="px-4 py-3 font-medium">ชนิดไฟล์</th>
                  <th className="px-4 py-3 font-medium">โมดูล</th>
                  <th className="px-4 py-3 font-medium">ขนาด</th>
                  <th className="px-4 py-3 font-medium">สถานะ</th>
                  <th className="px-4 py-3 font-medium">วันเวลา</th>
                  <th className="px-5 py-3 text-right font-medium">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263247]">
                {filtered.map((row) => {
                  const status =
                    STATUS_BADGE[row.status] || STATUS_BADGE.completed
                  const isSelected = selectedDetail?.id === row.id
                  return (
                    <tr
                      key={row.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-[#38BDF8]/8' : 'hover:bg-[#1B253A]/40'
                      }`}
                    >
                      <td
                        className={`max-w-[180px] px-5 font-mono font-medium text-[#F8FAFC] sm:max-w-[240px] ${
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
                      <td className="whitespace-nowrap px-4 font-mono text-[11px] text-[#94A3B8]">
                        {row.file_type}
                      </td>
                      <td className="whitespace-nowrap px-4 text-[#94A3B8]">
                        {row.analysis_type}
                      </td>
                      <td className="whitespace-nowrap px-4 font-mono tabular-nums text-[#94A3B8]">
                        {formatBytes(row.file_size)}
                      </td>
                      <td className="whitespace-nowrap px-4">
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 text-[11px] text-[#64748B]">
                        {formatTimestamp(row.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleInspect(row)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            ดูข้อมูล
                          </Button>
                          {!useDemoView && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteTarget(row)}
                              aria-label={`ลบ ${row.filename}`}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[#EF4444]" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {selectedDetail && (
        <Card>
          <CardHeader
            title="รายละเอียดรายการวิเคราะห์"
            description={selectedDetail.filename}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleCopySha(selectedDetail.sha256)}
              >
                <Copy className="h-3.5 w-3.5" />
                คัดลอก SHA-256
              </Button>
            }
          />
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
              <p className="text-[11px] text-[#64748B]">ชื่อไฟล์เต็ม</p>
              <p className="mt-1 break-all font-mono text-xs text-[#F8FAFC]">
                {selectedDetail.filename}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                <p className="text-[11px] text-[#64748B]">รหัสรายการ (UUID)</p>
                <p className="mt-1 truncate font-mono text-xs text-[#F8FAFC]">
                  {selectedDetail.id}
                </p>
              </div>
              <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                <p className="text-[11px] text-[#64748B]">โมดูลที่ใช้</p>
                <p className="mt-1 text-xs text-[#F8FAFC]">
                  {selectedDetail.analysis_type}
                </p>
              </div>
              <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                <p className="text-[11px] text-[#64748B]">เวลาที่บันทึก</p>
                <p className="mt-1 text-xs text-[#F8FAFC]">
                  {formatTimestamp(selectedDetail.created_at)}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
              <p className="text-[11px] text-[#64748B]">ค่าแฮช SHA-256</p>
              <p className="mt-1 break-all font-mono text-xs text-[#38BDF8]">
                {selectedDetail.sha256}
              </p>
            </div>

            {selectedDetail.decoded_results?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#94A3B8]">
                  ผลลัพธ์ที่เชื่อมโยง ({selectedDetail.decoded_results.length})
                </p>
                {selectedDetail.decoded_results.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="primary">{res.result_type}</Badge>
                      <span className="text-[10px] text-[#64748B]">
                        {formatTimestamp(res.created_at)}
                      </span>
                    </div>
                    {res.result_content && (
                      <pre className="mt-2 overflow-auto whitespace-pre-wrap break-all rounded border border-[#263247] bg-[#111827] p-2.5 font-mono text-xs text-[#22C55E]">
                        {res.result_content}
                      </pre>
                    )}
                    {res.metadata && Object.keys(res.metadata).length > 0 && (
                      <pre className="mt-2 overflow-auto rounded border border-[#263247] bg-[#111827] p-2.5 font-mono text-[11px] text-[#94A3B8]">
                        {JSON.stringify(res.metadata, null, 2)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-2 text-xs text-[#64748B]">
        <Database className="h-3.5 w-3.5" />
        <span>
          การเชื่อมต่อฐานข้อมูลทั้งหมดดำเนินการผ่าน FastAPI Backend เท่านั้น (SQLAlchemy + Psycopg)
        </span>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="ยืนยันการลบประวัติการวิเคราะห์?"
        description={`ต้องการลบรายการ "${deleteTarget?.filename}" และผลลัพธ์ที่เกี่ยวข้องออกอย่างถาวรหรือไม่?`}
        confirmLabel="ลบรายการ"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
