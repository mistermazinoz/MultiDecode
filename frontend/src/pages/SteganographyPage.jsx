import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  AlertTriangle,
  AudioWaveform,
  CheckCircle2,
  Copy,
  EyeOff,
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
import { LoadingState } from '../components/ui/LoadingState'
import { useToast } from '../hooks/useToast'
import { apiUploadFormData } from '../services/apiClient'

export function SteganographyPage() {
  const { settings } = useOutletContext()
  const { notify } = useToast()

  const [mode, setMode] = useState('image')
  const [file, setFile] = useState(null)
  const [channels, setChannels] = useState({
    R: true,
    G: true,
    B: true,
    A: false,
  })
  const [bitsPerChannel, setBitsPerChannel] = useState(1)
  const [bitOrder, setBitOrder] = useState('msb-first')
  const [outputView, setOutputView] = useState('text')
  const [stopAtNull, setStopAtNull] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const handleModeChange = (nextMode) => {
    setMode(nextMode)
    setFile(null)
    setResult(null)
    setError('')
  }

  const handleExtract = async () => {
    setError('')
    if (!file) {
      setError(`กรุณาอัปโหลดไฟล์${mode === 'image' ? 'ภาพ' : 'เสียง'}ก่อนเริ่มดึงข้อมูล`)
      return
    }
    const activeChannels = Object.entries(channels)
      .filter(([, on]) => on)
      .map(([c]) => c)
    if (mode === 'image' && activeChannels.length === 0) {
      setError('กรุณาเลือกช่องสี (R, G, B หรือ A) อย่างน้อย 1 ช่อง')
      return
    }

    setIsLoading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('bit_order', bitOrder)
      formData.append('stop_at_null', String(stopAtNull))
      if (mode === 'image') {
        formData.append('channels', activeChannels.join(','))
        formData.append('bits_per_channel', String(bitsPerChannel))
      }

      const endpoint =
        mode === 'image'
          ? '/api/steganography/image/extract'
          : '/api/steganography/audio/extract'
      const { data } = await apiUploadFormData(endpoint, formData)
      setResult(data)

      const flagged =
        data?.lsb?.detection_assessment?.status === 'candidate_signal'
      notify({
        title: flagged ? 'พบสัญญาณ LSB ที่น่าสนใจ' : 'ดึงข้อมูลเสร็จสิ้น',
        description: data?.lsb?.detection_assessment?.confidence_note,
        variant: flagged ? 'warning' : 'success',
      })
    } catch (err) {
      setError(err.message || 'ไม่สามารถดึงข้อมูล Steganography ได้')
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

  const lsb = result?.lsb
  const activePayload =
    outputView === 'binary'
      ? lsb?.binary_preview
      : outputView === 'hex'
        ? lsb?.hex_preview
        : lsb?.extracted_text

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
              ตรวจสอบข้อมูลที่ซ่อนอยู่ (Steganography)
            </h1>
            <Badge variant="success" dot>
              พร้อมใช้งาน
            </Badge>
            <Badge variant="secondary">บิต LSB ภาพและเสียง</Badge>
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            ดึงลำดับบิต LSB จากช่องสี RGB/Alpha ของไฟล์ภาพ หรือตัวอย่างเสียง PCM เพื่อตรวจสอบข้อมูลที่อาจถูกซ่อนไว้
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#263247] bg-[#111827] p-1">
          <button
            type="button"
            onClick={() => handleModeChange('image')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'image'
                ? 'bg-[#151D2E] text-[#38BDF8]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Stego ไฟล์ภาพ
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('audio')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'audio'
                ? 'bg-[#151D2E] text-[#8B5CF6]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <AudioWaveform className="h-3.5 w-3.5" />
            Stego ไฟล์เสียง
          </button>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/8 px-4 py-3 text-xs leading-relaxed text-[#FDE68A]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
        <div>
          <span className="font-semibold text-[#F8FAFC]">
            การแยกสัญญาณต้องสงสัยออกจากการยืนยันข้อมูลลับจริง:
          </span>{' '}
          เครื่องมือนี้แสดงผลบิตที่ดึงได้ตามพารามิเตอร์ที่ระบุพร้อมตัวชี้วัดเบื้องต้น ไม่สามารถรับรองว่าพบหรือไม่พบข้อมูลลับได้อย่างเด็ดขาด ผู้วิเคราะห์ควรตรวจสอบข้อความที่ดึงได้ด้วยตนเองทุกครั้ง
        </div>
      </div>

      {error && (
        <ErrorState
          title="เกิดข้อผิดพลาดในการดึงข้อมูล"
          description={error}
          onRetry={file ? handleExtract : undefined}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={mode === 'image' ? 'อัปโหลดไฟล์ภาพพาหะ' : 'อัปโหลดไฟล์เสียงพาหะ'}
            description={
              mode === 'image'
                ? 'ไฟล์แบบไม่สูญเสียข้อมูล (PNG, BMP, TIFF) จะคงค่าบิต LSB ของพิกเซลไว้อย่างครบถ้วน'
                : 'ไฟล์เสียง PCM หรือไม่สูญเสียข้อมูล (WAV, FLAC) จะคงค่าบิต LSB ของเสียงไว้ครบถ้วน'
            }
          />
          <CardContent>
            <FileDropzone
              title={
                mode === 'image'
                  ? 'ลากไฟล์ภาพมาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์'
                  : 'ลากไฟล์เสียงมาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์'
              }
              accept={
                mode === 'image'
                  ? '.png,.bmp,.tiff,.jpg,.jpeg,.webp'
                  : '.wav,.flac,.mp3,.ogg'
              }
              allowedExtensions={
                mode === 'image'
                  ? ['png', 'bmp', 'tiff', 'jpg', 'jpeg', 'webp']
                  : ['wav', 'flac', 'mp3', 'ogg']
              }
              maxSizeMb={settings.maxUploadSizeMb}
              selectedFile={file}
              onFileSelect={(f) => {
                setFile(f)
                setResult(null)
                setError('')
              }}
              onClear={() => {
                setFile(null)
                setResult(null)
                setError('')
              }}
              disabled={isLoading}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="พารามิเตอร์การดึงข้อมูล"
            description="กำหนดรูปแบบการอ่านบิต LSB อย่างชัดเจน"
          />
          <CardContent className="space-y-4">
            {mode === 'image' ? (
              <>
                <div>
                  <p className="text-xs font-semibold text-[#F8FAFC]">
                    ช่องสีเป้าหมาย
                  </p>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {['R', 'G', 'B', 'A'].map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() =>
                          setChannels((prev) => ({ ...prev, [ch]: !prev[ch] }))
                        }
                        className={`cursor-pointer rounded-lg border py-2 font-mono text-xs font-semibold transition-colors ${
                          channels[ch]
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
                    htmlFor="stego-bits"
                    className="block text-xs font-semibold text-[#F8FAFC]"
                  >
                    จำนวนบิต LSB ต่อช่องสี
                  </label>
                  <select
                    id="stego-bits"
                    value={bitsPerChannel}
                    onChange={(e) => setBitsPerChannel(Number(e.target.value))}
                    className="mt-1.5 h-9 w-full rounded-lg border border-[#263247] bg-[#0B0F19] px-3 font-mono text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  >
                    <option value={1}>1-bit LSB (มาตรฐาน)</option>
                    <option value={2}>2-bit LSB</option>
                  </select>
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3 text-xs text-[#94A3B8]">
                อ่านตัวอย่างเสียง 16-bit PCM ผ่าน SoundFile และดึงบิตต่ำสุด (1-bit LSB) เรียงตามลำดับ
              </div>
            )}

            <div>
              <label
                htmlFor="stego-bit-order"
                className="block text-xs font-semibold text-[#F8FAFC]"
              >
                ลำดับการประกอบบิตเป็นไบต์
              </label>
              <select
                id="stego-bit-order"
                value={bitOrder}
                onChange={(e) => setBitOrder(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-lg border border-[#263247] bg-[#0B0F19] px-3 font-mono text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
              >
                <option value="msb-first">MSB ก่อน (มาตรฐาน 8-bit)</option>
                <option value="lsb-first">LSB ก่อน</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center justify-between text-xs text-[#94A3B8]">
              <span>หยุดแปลงข้อความเมื่อพบไบต์ NUL (0x00)</span>
              <input
                type="checkbox"
                checked={stopAtNull}
                onChange={(e) => setStopAtNull(e.target.checked)}
                className="h-4 w-4 accent-[#38BDF8]"
              />
            </label>

            <Button
              variant="primary"
              className="w-full"
              onClick={handleExtract}
              disabled={!file || isLoading}
            >
              <Play className="h-4 w-4" />
              {isLoading ? 'กำลังดึงบิต...' : 'เริ่มดึงข้อมูล LSB'}
            </Button>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <LoadingState
          variant="stego"
          moduleCode="STEGO_ENGINE :: BITPLANE_SCAN"
          title="กำลังดึงข้อมูลจากบิต LSB..."
          description="กำลังสแกนช่องสัญญาณบน FastAPI Backend"
        />
      ) : lsb ? (
        <Card>
          <CardHeader
            title="รายงานผลการดึงข้อมูล"
            description={lsb.methodology}
            badge={
              <Badge
                variant={
                  lsb.detection_assessment.status === 'candidate_signal'
                    ? 'warning'
                    : 'neutral'
                }
              >
                {lsb.detection_assessment.status === 'candidate_signal'
                  ? 'พบสัญญาณต้องสงสัย'
                  : 'ไม่พบข้อความชัดเจน'}
              </Badge>
            }
            action={
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-[#263247] bg-[#0B0F19] p-0.5">
                  {[
                    { id: 'text', label: 'ข้อความ' },
                    { id: 'binary', label: 'ไบนารี' },
                    { id: 'hex', label: 'Hex' },
                  ].map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setOutputView(v.id)}
                      className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium ${
                        outputView === v.id
                          ? 'bg-[#151D2E] text-[#38BDF8]'
                          : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleCopy(activePayload, 'ผลลัพธ์ที่ดึงได้')}
                >
                  <Copy className="h-3.5 w-3.5" />
                  คัดลอก
                </Button>
              </div>
            }
          />
          <CardContent className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-[#263247] bg-[#0B0F19] p-3.5 text-xs text-[#94A3B8]">
              {lsb.detection_assessment.status === 'candidate_signal' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
              )}
              <div>
                <p className="text-[#F8FAFC]">
                  {lsb.detection_assessment.confidence_note}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {lsb.detection_assessment.limitation_notice}
                </p>
              </div>
            </div>

            <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-[#263247] bg-[#0B0F19] p-4 font-mono text-xs leading-relaxed text-[#38BDF8]">
              {activePayload || '(ว่างเปล่า)'}
            </pre>

            {lsb.printable_sequences?.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-[#94A3B8]">
                  ชุดข้อความที่อ่านได้ที่ตรวจพบ ({lsb.printable_sequences.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {lsb.printable_sequences.map((seq, idx) => (
                    <button
                      key={`${seq}-${idx}`}
                      type="button"
                      onClick={() => handleCopy(seq, 'ชุดข้อความ')}
                      className="cursor-pointer rounded-md border border-[#263247] bg-[#0B0F19] px-2.5 py-1 font-mono text-[11px] text-[#F8FAFC] hover:border-[#38BDF8]"
                    >
                      {seq.slice(0, 64)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={mode === 'image' ? Layers : EyeOff}
          title="รอการดึงข้อมูล"
          description="อัปโหลดไฟล์พาหะด้านบน แล้วกดปุ่มเริ่มดึงข้อมูล LSB"
        />
      )}
    </div>
  )
}
