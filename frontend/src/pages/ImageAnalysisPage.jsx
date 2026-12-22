import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  AlertTriangle,
  Binary,
  CheckCircle2,
  Copy,
  FileCode2,
  Hash,
  Image as ImageIcon,
  Layers,
  Play,
  ShieldAlert,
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
import { formatBytes, getFileExtension } from '../utils/formatters'

const ALLOWED_IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'bmp', 'tiff', 'webp']

const TABS = [
  { id: 'overview', label: 'เมตาดาตาและ EXIF', icon: ImageIcon },
  { id: 'hashes', label: 'ค่าแฮชไฟล์', icon: Hash },
  { id: 'lsb', label: 'วิเคราะห์ LSB และข้อความซ่อน', icon: Layers },
  { id: 'hex', label: 'โครงสร้างไบนารีและ Hex', icon: FileCode2 },
]

export function ImageAnalysisPage() {
  const { settings } = useOutletContext()
  const { notify } = useToast()

  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [activeTab, setActiveTab] = useState('overview')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [analysis, setAnalysis] = useState(null)

  const [lsbConfig, setLsbConfig] = useState({
    channels: { R: true, G: true, B: true, A: false },
    bitsPerChannel: 1,
    bitOrder: 'msb-first',
    stopAtNull: true,
  })

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const handleFileSelect = (selected) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(URL.createObjectURL(selected))
    setFile(selected)
    setAnalysis(null)
    setError('')
    notify({
      title: 'เลือกไฟล์ภาพแล้ว',
      description: `${selected.name} (${formatBytes(selected.size)}) พร้อมส่งวิเคราะห์`,
      variant: 'info',
    })
  }

  const handleClear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl('')
    setFile(null)
    setAnalysis(null)
    setError('')
  }

  const toggleChannel = (ch) => {
    setLsbConfig((prev) => ({
      ...prev,
      channels: { ...prev.channels, [ch]: !prev.channels[ch] },
    }))
  }

  const handleRunAnalysis = async () => {
    if (!file) {
      setError('กรุณาเลือกไฟล์ภาพก่อนเริ่มการวิเคราะห์')
      return
    }
    const selectedChannels = Object.entries(lsbConfig.channels)
      .filter(([, enabled]) => enabled)
      .map(([ch]) => ch)
    if (selectedChannels.length === 0) {
      setError('กรุณาเลือกช่องสี (R, G, B หรือ A) อย่างน้อย 1 ช่องสำหรับดึงบิต LSB')
      return
    }

    setError('')
    setIsLoading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('channels', selectedChannels.join(','))
      formData.append('bits_per_channel', String(lsbConfig.bitsPerChannel))
      formData.append('bit_order', lsbConfig.bitOrder)
      formData.append('stop_at_null', String(lsbConfig.stopAtNull))

      const { data } = await apiUploadFormData('/api/image/analyze', formData)
      setAnalysis(data)

      const flagged =
        data?.lsb?.detection_assessment?.status === 'candidate_signal'
      notify({
        title: flagged
          ? 'วิเคราะห์เสร็จสิ้น — พบสัญญาณ LSB ที่น่าสนใจ'
          : 'วิเคราะห์ไฟล์ภาพเสร็จสิ้น',
        description: `ตรวจสอบ ${data.dimensions.width}×${data.dimensions.height} ${data.format} (${data.color_mode}) เรียบร้อย`,
        variant: flagged ? 'warning' : 'success',
      })
    } catch (err) {
      setError(err.message || 'ไม่สามารถวิเคราะห์ไฟล์ภาพได้')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopy = async (text, label) => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      notify({ title: `คัดลอก${label}แล้ว`, variant: 'success' })
    } catch {
      notify({ title: 'ไม่สามารถคัดลอกได้', variant: 'error' })
    }
  }

  const exifEntries = Object.entries(analysis?.exif || {})
  const chunkEntries = Object.entries(analysis?.info_chunks || {})
  const lsb = analysis?.lsb

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
              วิเคราะห์ไฟล์ภาพ
            </h1>
            <Badge variant="success" dot>
              พร้อมใช้งาน
            </Badge>
            <Badge variant="primary">Pillow · NumPy · LSB</Badge>
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            ตรวจสอบขนาดภาพ, ข้อมูล EXIF, แท็กข้อความใน PNG, ค่าแฮช SHA-256/MD5, การดึงข้อมูล LSB และดูโครงสร้าง Hex
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          onClick={handleRunAnalysis}
          disabled={!file || isLoading}
        >
          <Play className="h-4 w-4" />
          {isLoading ? 'กำลังวิเคราะห์...' : 'เริ่มวิเคราะห์ภาพ'}
        </Button>
      </div>

      {error && (
        <ErrorState
          title="เกิดข้อผิดพลาดในการวิเคราะห์ภาพ"
          description={error}
          onRetry={file ? handleRunAnalysis : undefined}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="อัปโหลดไฟล์ภาพและตั้งค่า LSB"
            description="รองรับรูปแบบไฟล์: PNG, JPG, JPEG, BMP, TIFF, WEBP"
          />
          <CardContent className="space-y-4">
            <FileDropzone
              title="ลากไฟล์ภาพมาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์"
              subtitle="ระบบตรวจสอบไฟล์จริงด้วย Pillow บน Backend และลบไฟล์ชั่วคราวทันทีหลังประมวลผล"
              accept=".png,.jpg,.jpeg,.bmp,.tiff,.webp,image/*"
              allowedExtensions={ALLOWED_IMAGE_EXTS}
              maxSizeMb={settings.maxUploadSizeMb}
              selectedFile={file}
              onFileSelect={handleFileSelect}
              onClear={handleClear}
              disabled={isLoading}
            />

            <div className="grid grid-cols-1 gap-3 border-t border-[#263247] pt-4 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-medium text-[#94A3B8]">
                  ช่องสี LSB
                </p>
                <div className="mt-1.5 flex gap-1.5">
                  {['R', 'G', 'B', 'A'].map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => toggleChannel(ch)}
                      className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
                        lsbConfig.channels[ch]
                          ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                          : 'border-[#263247] bg-[#0B0F19] text-[#64748B]'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="img-lsb-bits"
                  className="block text-[11px] font-medium text-[#94A3B8]"
                >
                  ความลึกบิต (Bit Depth)
                </label>
                <select
                  id="img-lsb-bits"
                  value={lsbConfig.bitsPerChannel}
                  onChange={(e) =>
                    setLsbConfig((prev) => ({
                      ...prev,
                      bitsPerChannel: Number(e.target.value),
                    }))
                  }
                  className="mt-1.5 h-8 w-full rounded-lg border border-[#263247] bg-[#0B0F19] px-2.5 font-mono text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                >
                  <option value={1}>1-bit LSB (มาตรฐาน)</option>
                  <option value={2}>2-bit LSB</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="img-lsb-order"
                  className="block text-[11px] font-medium text-[#94A3B8]"
                >
                  ลำดับการรวมบิต
                </label>
                <select
                  id="img-lsb-order"
                  value={lsbConfig.bitOrder}
                  onChange={(e) =>
                    setLsbConfig((prev) => ({
                      ...prev,
                      bitOrder: e.target.value,
                    }))
                  }
                  className="mt-1.5 h-8 w-full rounded-lg border border-[#263247] bg-[#0B0F19] px-2.5 font-mono text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                >
                  <option value="msb-first">MSB ก่อน (มาตรฐาน)</option>
                  <option value="lsb-first">LSB ก่อน</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="ตัวอย่างภาพและข้อมูลเบื้องต้น"
            badge={
              analysis ? (
                <Badge variant="success">ตรวจสอบแล้ว</Badge>
              ) : (
                <Badge variant="neutral">รอวิเคราะห์</Badge>
              )
            }
          />
          <CardContent>
            {file ? (
              <div className="space-y-4">
                <div className="flex h-44 items-center justify-center overflow-hidden rounded-lg border border-[#263247] bg-[#0B0F19] p-2">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={file.name}
                      className="max-h-full max-w-full rounded object-contain"
                    />
                  ) : (
                    <span className="text-xs text-[#64748B]">
                      เบราว์เซอร์ไม่รองรับการแสดงตัวอย่างไฟล์รูปแบบนี้โดยตรง
                    </span>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-2.5">
                    <dt className="text-[11px] text-[#64748B]">ความละเอียดภาพ</dt>
                    <dd className="mt-0.5 font-mono text-[#F8FAFC]">
                      {analysis
                        ? `${analysis.dimensions.width} × ${analysis.dimensions.height} px`
                        : 'กดวิเคราะห์'}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-2.5">
                    <dt className="text-[11px] text-[#64748B]">รูปแบบไฟล์</dt>
                    <dd className="mt-0.5 font-mono uppercase text-[#38BDF8]">
                      {analysis?.format || getFileExtension(file.name) || '—'}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-2.5">
                    <dt className="text-[11px] text-[#64748B]">โหมดสี</dt>
                    <dd className="mt-0.5 font-mono text-[#F8FAFC]">
                      {analysis?.color_mode || '—'}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-2.5">
                    <dt className="text-[11px] text-[#64748B]">ขนาดไฟล์</dt>
                    <dd className="mt-0.5 font-mono text-[#F8FAFC]">
                      {formatBytes(analysis?.file_size ?? file.size)}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <EmptyState
                compact
                icon={ImageIcon}
                title="ยังไม่ได้เลือกไฟล์ภาพ"
                description="เลือกไฟล์ภาพทางด้านซ้าย แล้วกดปุ่มเริ่มวิเคราะห์ภาพ"
              />
            )}
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <LoadingState
          variant="image"
          moduleCode="IMAGE_FORENSICS :: PILLOW_LSB"
          title="กำลังวิเคราะห์โครงสร้างภาพ EXIF และบิต LSB..."
          description="ประมวลผลอย่างปลอดภัยบน FastAPI ด้วย Pillow และ NumPy"
        />
      ) : analysis ? (
        <Card>
          <div className="flex flex-wrap gap-1 border-b border-[#263247] px-5 pt-3">
            {TABS.map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#38BDF8] text-[#F8FAFC]'
                      : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                  {tab.id === 'lsb' &&
                    lsb?.detection_assessment?.status === 'candidate_signal' && (
                      <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                    )}
                </button>
              )
            })}
          </div>

          <CardContent>
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#94A3B8]">
                      ข้อมูล EXIF Metadata
                    </p>
                    <Badge variant="neutral">{exifEntries.length} แท็ก</Badge>
                  </div>
                  {exifEntries.length === 0 ? (
                    <p className="mt-3 text-xs text-[#64748B]">
                      ไม่พบข้อมูล EXIF ฝังอยู่ในไฟล์ภาพนี้
                    </p>
                  ) : (
                    <dl className="mt-3 max-h-72 space-y-2 overflow-y-auto text-xs">
                      {exifEntries.map(([key, val]) => (
                        <div
                          key={key}
                          className="flex justify-between gap-4 border-b border-[#151D2E] pb-1.5"
                        >
                          <dt className="shrink-0 font-mono text-[#94A3B8]">
                            {key}
                          </dt>
                          <dd className="break-all text-right font-mono text-[#F8FAFC]">
                            {typeof val === 'object'
                              ? JSON.stringify(val)
                              : String(val)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>

                <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#94A3B8]">
                      ข้อมูลเพิ่มเติมและแท็กข้อความในภาพ
                    </p>
                    <Badge variant="neutral">{chunkEntries.length} รายการ</Badge>
                  </div>
                  {chunkEntries.length === 0 ? (
                    <p className="mt-3 text-xs text-[#64748B]">
                      ไม่พบแท็กข้อมูลเสริมเพิ่มเติมในหัวไฟล์ภาพ
                    </p>
                  ) : (
                    <dl className="mt-3 max-h-72 space-y-2 overflow-y-auto text-xs">
                      {chunkEntries.map(([key, val]) => (
                        <div
                          key={key}
                          className="flex justify-between gap-4 border-b border-[#151D2E] pb-1.5"
                        >
                          <dt className="shrink-0 font-mono text-[#38BDF8]">
                            {key}
                          </dt>
                          <dd className="break-all text-right font-mono text-[#F8FAFC]">
                            {typeof val === 'object'
                              ? JSON.stringify(val)
                              : String(val)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'hashes' && (
              <div className="space-y-3">
                {[
                  { label: 'SHA-256', value: analysis.hashes.sha256, color: 'text-[#38BDF8]' },
                  { label: 'MD5', value: analysis.hashes.md5, color: 'text-[#A78BFA]' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg border border-[#263247] bg-[#0B0F19] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-mono text-xs font-semibold ${item.color}`}>
                        {item.label}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopy(item.value, `ค่าแฮช ${item.label}`)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        คัดลอก
                      </Button>
                    </div>
                    <p className="mt-2 break-all font-mono text-xs text-[#F8FAFC]">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'lsb' && lsb && (
              <div className="space-y-4">
                <div
                  className={`flex items-start gap-3 rounded-lg border p-4 text-xs ${
                    lsb.detection_assessment.status === 'candidate_signal'
                      ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FDE68A]'
                      : 'border-[#263247] bg-[#0B0F19] text-[#94A3B8]'
                  }`}
                >
                  {lsb.detection_assessment.status === 'candidate_signal' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                  )}
                  <div className="space-y-1">
                    <p className="font-semibold text-[#F8FAFC]">
                      {lsb.detection_assessment.status === 'candidate_signal'
                        ? 'พบสัญญาณข้อความที่น่าสงสัยในบิต LSB'
                        : 'ไม่พบรูปแบบข้อความเรียงลำดับที่ชัดเจนในบิต LSB'}
                    </p>
                    <p>{lsb.detection_assessment.confidence_note}</p>
                    <p className="text-[11px] opacity-80">
                      <span className="font-semibold">วิธีการดึงข้อมูล:</span> {lsb.methodology}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#F8FAFC]">
                        ข้อความที่ดึงได้จาก LSB
                      </span>
                      <Badge variant="neutral">
                        อักขระที่อ่านได้: {Math.round(lsb.printable_ratio * 100)}%
                      </Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopy(lsb.extracted_text, 'ข้อความ LSB')}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      คัดลอก
                    </Button>
                  </div>
                  <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-md border border-[#263247] bg-[#111827] p-3 font-mono text-xs text-[#38BDF8]">
                    {lsb.extracted_text || '(ว่างเปล่า)'}
                  </pre>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Object.entries(lsb.channel_stats || {}).map(([ch, st]) => (
                    <div
                      key={ch}
                      className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-[#F8FAFC]">
                          ช่องสี {ch}
                        </span>
                        <span className="text-[10px] text-[#64748B]">
                          {st.present ? 'มีข้อมูล' : 'ไม่มี'}
                        </span>
                      </div>
                      {st.present ? (
                        <div className="mt-2 space-y-1 font-mono text-[11px] text-[#94A3B8]">
                          <p>บิต 0: {(st.lsb_zero_ratio * 100).toFixed(1)}%</p>
                          <p>บิต 1: {(st.lsb_one_ratio * 100).toFixed(1)}%</p>
                        </div>
                      ) : (
                        <p className="mt-2 text-[11px] text-[#64748B]">
                          ไม่มีในโหมดสีของภาพนี้
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]">
                      <Binary className="h-3.5 w-3.5 text-[#8B5CF6]" />
                      สายบิตไบนารี LSB (256 บิตแรก)
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopy(lsb.binary_preview, 'บิตไบนารี')}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      คัดลอก
                    </Button>
                  </div>
                  <p className="mt-2 break-all font-mono text-[11px] leading-relaxed text-[#94A3B8]">
                    {lsb.binary_preview}
                  </p>
                </div>

                <div className="flex items-start gap-2 rounded-lg border border-[#263247] bg-[#111827] px-3.5 py-2.5 text-[11px] text-[#94A3B8]">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                  <span>{lsb.detection_assessment.limitation_notice}</span>
                </div>
              </div>
            )}

            {activeTab === 'hex' && (
              <HexViewer
                rows={analysis.hex_rows}
                truncated={analysis.file_size > 1024}
                onCopyAll={() =>
                  handleCopy(
                    analysis.hex_rows.map((r) => r.hex).join(' '),
                    'ข้อมูล Hex',
                  )
                }
              />
            )}
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={ImageIcon}
          title="พร้อมวิเคราะห์ไฟล์ภาพ"
          description="อัปโหลดไฟล์ภาพที่รองรับด้านบนแล้วกดปุ่มเริ่มวิเคราะห์ภาพเพื่อดู EXIF, ค่าแฮช, บิต LSB และโครงสร้าง Hex"
        />
      )}
    </div>
  )
}
