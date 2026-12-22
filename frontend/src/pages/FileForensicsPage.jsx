import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileSearch,
  Hash,
  Play,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { FileDropzone } from '../components/ui/FileDropzone'
import { HexViewer } from '../components/ui/HexViewer'
import { LoadingState } from '../components/ui/LoadingState'
import { useToast } from '../hooks/useToast'
import { apiUploadFormData } from '../services/apiClient'
import { formatBytes } from '../utils/formatters'

export function FileForensicsPage() {
  const { settings } = useOutletContext()
  const { notify } = useToast()

  const [file, setFile] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [report, setReport] = useState(null)

  const handleClear = () => {
    setFile(null)
    setReport(null)
    setError('')
  }

  const handleRunForensics = async () => {
    if (!file) return
    setError('')
    setIsLoading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const { data } = await apiUploadFormData('/api/forensics/analyze', formData)
      setReport(data)

      const flagged =
        data?.extension_validation?.status === 'mismatch' ||
        data?.appended_data?.detected
      notify({
        title: flagged
          ? 'ตรวจสอบเสร็จสิ้น — พบความผิดปกติในไฟล์'
          : 'ตรวจสอบไฟล์เสร็จสิ้น',
        description: `ตรวจพบชนิดไฟล์จริง: ${data.signature.format} (${data.signature.mime_type})`,
        variant: flagged ? 'warning' : 'success',
      })
    } catch (err) {
      setError(err.message || 'ไม่สามารถตรวจสอบไฟล์เชิงลึกได้')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopy = async (value, label) => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      notify({ title: `คัดลอก${label}แล้ว`, variant: 'success' })
    } catch {
      notify({ title: 'ไม่สามารถคัดลอกได้', variant: 'error' })
    }
  }

  const extStatus = report?.extension_validation?.status
  const extBadge =
    extStatus === 'match'
      ? { label: 'นามสกุลตรงกัน', variant: 'success' }
      : extStatus === 'mismatch'
        ? { label: 'นามสกุลไม่ตรงกับไฟล์จริง', variant: 'error' }
        : { label: 'ไม่สามารถยืนยันนามสกุล', variant: 'warning' }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
              นิติวิทยาศาสตร์ไฟล์ (File Forensics)
            </h1>
            <Badge variant="success" dot>
              พร้อมใช้งาน
            </Badge>
            <Badge variant="primary">Magic Bytes · ตรวจท้ายไฟล์ · Entropy</Badge>
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            ตรวจสอบลายเซ็นไฟล์จริงจากไบต์เนื้อหา ตรวจจับนามสกุลปลอม ตรวจสอบ Header/Footer และตรวจหาข้อมูลที่ถูกต่อท้ายไฟล์
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          disabled={!file || isLoading}
          onClick={handleRunForensics}
        >
          <Play className="h-4 w-4" />
          {isLoading ? 'กำลังตรวจสอบ...' : 'เริ่มตรวจสอบไฟล์เชิงลึก'}
        </Button>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/8 px-4 py-3 text-xs text-[#BBF7D0]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
        <p>
          <span className="font-semibold text-[#F8FAFC]">
            การตรวจสอบแบบอ่านอย่างเดียว (Read-Only):
          </span>{' '}
          ระบบอ่านเฉพาะข้อมูลไบต์ดิบของไฟล์เท่านั้น จะไม่รันไฟล์ที่ผู้ใช้อัปโหลด และไม่เชื่อถือเฉพาะนามสกุลไฟล์
        </p>
      </div>

      {error && (
        <ErrorState
          title="เกิดข้อผิดพลาดในการตรวจสอบไฟล์"
          description={error}
          onRetry={file ? handleRunForensics : undefined}
        />
      )}

      <Card>
        <CardHeader
          title="อัปโหลดไฟล์เป้าหมาย"
          description="รองรับไฟล์ทุกประเภทภายใต้ขีดจำกัดขนาดไฟล์ที่กำหนด"
        />
        <CardContent>
          <FileDropzone
            title="ลากไฟล์ใดก็ได้มาวางที่นี่ เพื่อตรวจ Magic Bytes, ท้ายไฟล์ และค่าแฮช"
            subtitle="ตรวจจับไฟล์ซ้อน (Polyglot) และข้อมูลต่อท้ายหลัง PNG IEND, JPEG EOI, PDF %%EOF, ZIP EOCD, RIFF และ BMP"
            maxSizeMb={settings.maxUploadSizeMb}
            selectedFile={file}
            onFileSelect={(f) => {
              setFile(f)
              setReport(null)
              setError('')
            }}
            onClear={handleClear}
            disabled={isLoading}
          />
        </CardContent>
      </Card>

      {isLoading ? (
        <LoadingState
          variant="forensics"
          moduleCode="FILE_FORENSICS :: MAGIC_EOF"
          title="กำลังตรวจสอบ Magic Bytes, ค่า Entropy และเครื่องหมายท้ายไฟล์..."
          description="วิเคราะห์โครงสร้างไบนารีแบบปลอดภัยบน FastAPI"
        />
      ) : report ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] text-[#64748B]">ลายเซ็นไฟล์ที่ตรวจพบ</p>
                <p className="mt-1 text-sm font-semibold text-[#38BDF8]">
                  {report.signature.format}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                  {report.signature.mime_type}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-[#64748B]">ตรวจสอบนามสกุล</p>
                  <Badge variant={extBadge.variant}>{extBadge.label}</Badge>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                  {report.extension_validation.message}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] text-[#64748B]">ค่าความสุ่ม (Shannon Entropy)</p>
                <p className="mt-1 font-mono text-sm font-semibold text-[#F8FAFC]">
                  {report.entropy.value} / 8.0 บิต
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F19]">
                  <div
                    className="h-full rounded-full bg-[#8B5CF6]"
                    style={{
                      width: `${Math.min(100, (report.entropy.value / 8) * 100)}%`,
                    }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {report.entropy.assessment}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] text-[#64748B]">ขนาดไฟล์และ Magic Bytes</p>
                <p className="mt-1 font-mono text-sm font-semibold text-[#F8FAFC]">
                  {formatBytes(report.file_size)} ({report.file_size.toLocaleString()} ไบต์)
                </p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-[#64748B]">
                  {report.signature.matched_magic || 'ไม่ตรงกับ Magic Bytes ในฐานข้อมูล'}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* ตรวจจับข้อมูลต่อท้ายไฟล์ */}
          <Card
            className={
              report.appended_data.detected ? 'border-[#F59E0B]/50' : ''
            }
          >
            <CardHeader
              title="การตรวจจับข้อมูลต่อท้ายไฟล์ (Appended Data)"
              description={report.appended_data.note}
              badge={
                report.appended_data.detected ? (
                  <Badge variant="warning">
                    พบข้อมูลต่อท้าย +{report.appended_data.trailing_bytes_count} ไบต์
                  </Badge>
                ) : (
                  <Badge variant="success">จบไฟล์ปกติ</Badge>
                )
              }
            />
            {report.appended_data.detected && (
              <CardContent className="space-y-3">
                <div className="flex items-start gap-2.5 rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3 text-xs text-[#FDE68A]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                  <div>
                    <p className="font-semibold text-[#F8FAFC]">
                      ตรวจพบข้อมูลต่อท้ายตั้งแต่ตำแหน่ง Offset 0x
                      {report.appended_data.eof_offset.toString(16).toUpperCase()}
                    </p>
                    <p className="mt-0.5">
                      ลักษณะข้อมูลที่ต่อท้ายตรงกับ:{' '}
                      <span className="font-mono text-[#38BDF8]">
                        {report.appended_data.embedded_signature?.format}
                      </span>{' '}
                      ({report.appended_data.embedded_signature?.mime_type})
                    </p>
                  </div>
                </div>
                {report.appended_data.trailing_preview && (
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                      <p className="text-[11px] text-[#64748B]">ตัวอย่าง Hex ของข้อมูลต่อท้าย</p>
                      <pre className="mt-1.5 overflow-x-auto font-mono text-xs text-[#F59E0B]">
                        {report.appended_data.trailing_preview.hex}
                      </pre>
                    </div>
                    <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                      <p className="text-[11px] text-[#64748B]">ตัวอย่างข้อความ ASCII ของข้อมูลต่อท้าย</p>
                      <pre className="mt-1.5 overflow-x-auto font-mono text-xs text-[#F8FAFC]">
                        {report.appended_data.trailing_preview.ascii}
                      </pre>
                    </div>
                  </div>
                )}
              </CardContent>
            )}
          </Card>

          {/* ค่าแฮช */}
          <Card>
            <CardHeader title="ค่าแฮชตรวจสอบความถูกต้อง (Cryptographic Hashes)" />
            <CardContent className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {[
                { label: 'SHA-256', val: report.hashes.sha256, tone: 'text-[#38BDF8]' },
                { label: 'MD5', val: report.hashes.md5, tone: 'text-[#A78BFA]' },
              ].map((h) => (
                <div
                  key={h.label}
                  className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold ${h.tone}`}>
                      <Hash className="h-3.5 w-3.5" />
                      {h.label}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopy(h.val, `ค่าแฮช ${h.label}`)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <p className="mt-1.5 break-all font-mono text-xs text-[#F8FAFC]">
                    {h.val}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Header & Footer */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="ตรวจสอบส่วนหัวไฟล์ (Header — 64 ไบต์แรก)"
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCopy(report.header.hex, 'Header Hex')}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                }
              />
              <CardContent className="space-y-2.5">
                <pre className="overflow-x-auto rounded-lg border border-[#263247] bg-[#0B0F19] p-3 font-mono text-xs text-[#38BDF8]">
                  {report.header.hex}
                </pre>
                <div className="rounded-lg border border-[#263247] bg-[#111827] px-3 py-2 font-mono text-[11px] text-[#94A3B8]">
                  ASCII: <span className="text-[#F8FAFC]">{report.header.ascii}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                title="ตรวจสอบส่วนท้ายไฟล์ (Footer — 64 ไบต์สุดท้าย)"
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCopy(report.footer.hex, 'Footer Hex')}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                }
              />
              <CardContent className="space-y-2.5">
                <pre className="overflow-x-auto rounded-lg border border-[#263247] bg-[#0B0F19] p-3 font-mono text-xs text-[#A78BFA]">
                  {report.footer.hex}
                </pre>
                <div className="rounded-lg border border-[#263247] bg-[#111827] px-3 py-2 font-mono text-[11px] text-[#94A3B8]">
                  ASCII: <span className="text-[#F8FAFC]">{report.footer.ascii}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {report.printable_strings?.length > 0 && (
            <Card>
              <CardHeader
                title="ข้อความที่อ่านได้ที่ดึงได้จากไฟล์ (Printable Strings)"
                badge={
                  <Badge variant="neutral">
                    {report.printable_strings.length} รายการ
                  </Badge>
                }
              />
              <CardContent>
                <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
                  {report.printable_strings.map((str, i) => (
                    <button
                      key={`${str}-${i}`}
                      type="button"
                      onClick={() => handleCopy(str, 'ข้อความ')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#263247] bg-[#0B0F19] px-2.5 py-1 font-mono text-[11px] text-[#F8FAFC] hover:border-[#38BDF8]"
                    >
                      <Terminal className="h-3 w-3 text-[#64748B]" />
                      <span className="max-w-xs truncate">{str}</span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader
              title="ตัวแสดงเลขฐานสิบหก (Hexadecimal Viewer)"
              description="แสดงโครงสร้าง 2,048 ไบต์แรกพร้อมตำแหน่ง Offset และข้อความ ASCII"
              badge={
                <Badge variant="neutral">
                  <CheckCircle2 className="h-3 w-3 text-[#22C55E]" />
                  ข้อมูลดิบ
                </Badge>
              }
            />
            <CardContent>
              <HexViewer
                rows={report.hex_rows}
                truncated={report.hex_truncated}
                onCopyAll={() =>
                  handleCopy(
                    report.hex_rows.map((r) => r.hex).join(' '),
                    'ข้อมูล Hex',
                  )
                }
              />
            </CardContent>
          </Card>
        </div>
      ) : (
        <EmptyState
          icon={FileSearch}
          title="ยังไม่ได้ตรวจสอบไฟล์"
          description="อัปโหลดไฟล์ด้านบนแล้วกดเริ่มตรวจสอบไฟล์เชิงลึก เพื่อตรวจลายเซ็นไฟล์ ค่าแฮช Entropy และข้อมูลต่อท้าย"
        />
      )}
    </div>
  )
}
