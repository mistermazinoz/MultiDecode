import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Activity,
  AudioWaveform,
  Copy,
  Download,
  Hash,
  Play,
  Radio,
  ShieldAlert,
  Sliders,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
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
import { FileDropzone } from '../components/ui/FileDropzone'
import { LoadingState } from '../components/ui/LoadingState'
import { useToast } from '../hooks/useToast'
import { apiUploadFormData } from '../services/apiClient'
import { formatBytes } from '../utils/formatters'

const ALLOWED_AUDIO_EXTS = ['wav', 'mp3', 'flac', 'ogg']

export function AudioAnalysisPage() {
  const { settings } = useOutletContext()
  const { notify } = useToast()

  const [file, setFile] = useState(null)
  const [audioUrl, setAudioUrl] = useState('')
  const [activeTab, setActiveTab] = useState('waveform')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [analysis, setAnalysis] = useState(null)

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [audioUrl])

  const handleFileSelect = (selected) => {
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    setAudioUrl(URL.createObjectURL(selected))
    setFile(selected)
    setAnalysis(null)
    setError('')
    notify({
      title: 'เลือกไฟล์เสียงแล้ว',
      description: `${selected.name} (${formatBytes(selected.size)}) พร้อมส่งวิเคราะห์`,
      variant: 'info',
    })
  }

  const handleClear = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    setAudioUrl('')
    setFile(null)
    setAnalysis(null)
    setError('')
  }

  const handleRunAnalysis = async () => {
    if (!file) return
    setError('')
    setIsLoading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const { data } = await apiUploadFormData('/api/audio/analyze', formData)
      setAnalysis(data)

      const signal =
        data?.morse?.signal_found ||
        data?.lsb?.detection_assessment?.status === 'candidate_signal'
      notify({
        title: signal
          ? 'วิเคราะห์เสียงเสร็จสิ้น — พบสัญญาณน่าสนใจ'
          : 'วิเคราะห์ไฟล์เสียงเสร็จสิ้น',
        description: `วิเคราะห์ความยาว ${data.metadata.duration} วินาที ที่ ${data.metadata.sample_rate} Hz เรียบร้อย`,
        variant: signal ? 'warning' : 'success',
      })
    } catch (err) {
      setError(err.message || 'ไม่สามารถวิเคราะห์ไฟล์เสียงได้')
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

  const meta = analysis?.metadata
  const morse = analysis?.morse
  const lsb = analysis?.lsb

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
              วิเคราะห์ไฟล์เสียง
            </h1>
            <Badge variant="success" dot>
              พร้อมใช้งาน
            </Badge>
            <Badge variant="secondary">Librosa · SoundFile · NumPy</Badge>
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            วิเคราะห์ไฟล์ WAV, MP3, FLAC และ OGG เพื่อดูคลื่นเสียง Waveform, ภาพความถี่ Spectrogram, เมตาดาตา, ถอดรหัสมอร์ส และ Audio LSB
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          disabled={!file || isLoading}
          onClick={handleRunAnalysis}
        >
          <Play className="h-4 w-4" />
          {isLoading ? 'กำลังประมวลผลเสียง...' : 'เริ่มวิเคราะห์เสียง'}
        </Button>
      </div>

      {error && (
        <ErrorState
          title="เกิดข้อผิดพลาดในการวิเคราะห์เสียง"
          description={error}
          onRetry={file ? handleRunAnalysis : undefined}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="อัปโหลดไฟล์เสียง"
            description="รองรับรูปแบบไฟล์: WAV, MP3, FLAC, OGG"
          />
          <CardContent>
            <FileDropzone
              title="ลากไฟล์เสียงมาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์"
              subtitle="ระบบจัดการไฟล์ที่เสียหายหรือไม่รองรับอย่างปลอดภัยบน Backend"
              accept=".wav,.mp3,.flac,.ogg,audio/*"
              allowedExtensions={ALLOWED_AUDIO_EXTS}
              maxSizeMb={settings.maxUploadSizeMb}
              selectedFile={file}
              onFileSelect={handleFileSelect}
              onClear={handleClear}
              disabled={isLoading}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="เครื่องเล่นเสียงและคุณสมบัติสตรีม"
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
                <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                  <audio controls src={audioUrl} className="w-full" />
                </div>

                <dl className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-2.5">
                    <dt className="text-[11px] text-[#64748B]">ความยาว</dt>
                    <dd className="mt-0.5 font-mono text-[#F8FAFC]">
                      {meta?.duration != null ? `${meta.duration} วินาที` : '—'}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-2.5">
                    <dt className="text-[11px] text-[#64748B]">อัตราสุ่ม (Sample Rate)</dt>
                    <dd className="mt-0.5 font-mono text-[#38BDF8]">
                      {meta?.sample_rate ? `${meta.sample_rate} Hz` : '—'}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-2.5">
                    <dt className="text-[11px] text-[#64748B]">ช่องสัญญาณ</dt>
                    <dd className="mt-0.5 font-mono text-[#F8FAFC]">
                      {meta?.channels
                        ? meta.channels === 1
                          ? '1 (โมโน)'
                          : `${meta.channels} ช่อง`
                        : '—'}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-2.5">
                    <dt className="text-[11px] text-[#64748B]">Bit Depth / Subtype</dt>
                    <dd className="mt-0.5 font-mono text-[#A78BFA]">
                      {meta?.bit_depth
                        ? `${meta.bit_depth}-bit`
                        : meta?.subtype || 'ไม่ระบุ (บีบอัด)'}
                    </dd>
                  </div>
                </dl>

                {analysis?.hashes?.sha256 && (
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#64748B]">
                        <Hash className="h-3 w-3 text-[#38BDF8]" />
                        SHA-256
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(analysis.hashes.sha256, 'ค่าแฮช SHA-256')}
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[#38BDF8] hover:underline"
                      >
                        <Copy className="h-3 w-3" />
                        คัดลอก
                      </button>
                    </div>
                    <p className="mt-1 break-all font-mono text-[11px] text-[#F8FAFC]">
                      {analysis.hashes.sha256}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <EmptyState
                compact
                icon={AudioWaveform}
                title="ยังไม่ได้เลือกไฟล์เสียง"
                description="อัปโหลดไฟล์เสียงเพื่อเปิดฟังและดูข้อมูลสตรีมเสียง"
              />
            )}
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <LoadingState
          variant="audio"
          moduleCode="AUDIO_DSP :: LIBROSA_STFT"
          title="กำลังคำนวณ Waveform, Spectrogram, รหัสมอร์ส และบิต LSB..."
          description="ประมวลผลภายในเครื่องด้วย Librosa และ SoundFile"
        />
      ) : analysis ? (
        <Card>
          <div className="flex flex-wrap gap-1 border-b border-[#263247] px-5 pt-3">
            {[
              { id: 'waveform', label: 'Waveform และ Spectrogram', icon: Activity },
              {
                id: 'morse',
                label: 'ถอดรหัสมอร์สจากเสียง',
                icon: Radio,
                dot: Boolean(morse?.signal_found),
              },
              {
                id: 'lsb',
                label: 'วิเคราะห์ Audio LSB',
                icon: Sliders,
                dot: lsb?.detection_assessment?.status === 'candidate_signal',
              },
            ].map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'border-[#8B5CF6] text-[#F8FAFC]'
                      : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                  {tab.dot && (
                    <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                  )}
                </button>
              )
            })}
          </div>

          <CardContent className="space-y-6">
            {activeTab === 'waveform' && (
              <>
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#F8FAFC]">
                      กราฟแอมพลิจูดคลื่นเสียง (Waveform Peak / RMS)
                    </h3>
                    <span className="font-mono text-[11px] text-[#64748B]">
                      {analysis.waveform.length} ช่วงเวลา
                    </span>
                  </div>
                  <div className="h-52 rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analysis.waveform}>
                        <CartesianGrid
                          stroke={settings.theme === 'light' ? '#E2E8F0' : '#263247'}
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="time"
                          tick={{
                            fill: settings.theme === 'light' ? '#475569' : '#94A3B8',
                            fontSize: 10,
                          }}
                          tickFormatter={(v) => `${v}s`}
                        />
                        <YAxis
                          domain={[-1, 1]}
                          tick={{
                            fill: settings.theme === 'light' ? '#475569' : '#94A3B8',
                            fontSize: 10,
                          }}
                        />
                        <RechartsTooltip
                          contentStyle={{
                            backgroundColor:
                              settings.theme === 'light' ? '#FFFFFF' : '#0B0F19',
                            borderColor:
                              settings.theme === 'light' ? '#CBD5E1' : '#33435E',
                            color:
                              settings.theme === 'light' ? '#0F172A' : '#F8FAFC',
                            fontSize: 11,
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="max"
                          name="ค่าสูงสุด (+)"
                          stroke="#38BDF8"
                          fill="#38BDF8"
                          fillOpacity={0.18}
                          strokeWidth={1.5}
                        />
                        <Area
                          type="monotone"
                          dataKey="min"
                          name="ค่าต่ำสุด (-)"
                          stroke="#8B5CF6"
                          fill="#8B5CF6"
                          fillOpacity={0.18}
                          strokeWidth={1.5}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[#F8FAFC]">
                        สเปกโตรแกรมความถี่ STFT (0 – {analysis.spectrogram.max_frequency_hz} Hz)
                      </h3>
                      <p className="text-[11px] text-[#94A3B8]">
                        ตรวจสอบแถบสว่างในย่านความถี่เพื่อหาข้อความภาพที่ซ่อนอยู่ในเสียงหรือคลื่นความถี่พาหะ
                      </p>
                    </div>
                    <a
                      href={analysis.spectrogram.image_data_url}
                      download={`${analysis.filename}_spectrogram.png`}
                    >
                      <Button variant="secondary" size="sm">
                        <Download className="h-3.5 w-3.5" />
                        ดาวน์โหลด PNG
                      </Button>
                    </a>
                  </div>
                  <div className="overflow-hidden rounded-lg border border-[#263247] bg-[#0B0F19] p-2">
                    <img
                      src={analysis.spectrogram.image_data_url}
                      alt="ภาพสเปกโตรแกรมเสียง STFT"
                      className="h-auto w-full rounded"
                    />
                  </div>
                </div>
              </>
            )}

            {activeTab === 'morse' && morse && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                    <p className="text-[11px] text-[#64748B]">สถานะสัญญาณ</p>
                    <p className="mt-1 text-xs font-semibold text-[#F8FAFC]">
                      {morse.signal_found ? 'ตรวจพบรูปแบบรหัสมอร์ส' : 'ไม่พบรหัสมอร์สที่ชัดเจน'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                    <p className="text-[11px] text-[#64748B]">ความถี่หลักที่ตรวจพบ</p>
                    <p className="mt-1 font-mono text-xs text-[#38BDF8]">
                      {morse.detected_frequency_hz ? `${morse.detected_frequency_hz} Hz` : '—'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                    <p className="text-[11px] text-[#64748B]">ความยาว 1 จุด (Dot)</p>
                    <p className="mt-1 font-mono text-xs text-[#F8FAFC]">
                      {morse.estimated_unit_ms ? `${morse.estimated_unit_ms} ms` : '—'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                    <p className="text-[11px] text-[#64748B]">ความเร็วโดยประมาณ</p>
                    <p className="mt-1 font-mono text-xs text-[#A78BFA]">
                      {morse.estimated_wpm ? `${morse.estimated_wpm} WPM` : '—'}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F8FAFC]">
                      ข้อความที่ถอดรหัสจากเสียงมอร์ส
                    </span>
                    {morse.decoded_text && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopy(morse.decoded_text, 'ข้อความมอร์ส')}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        คัดลอก
                      </Button>
                    )}
                  </div>
                  <pre className="mt-2 whitespace-pre-wrap break-all rounded-md border border-[#263247] bg-[#111827] p-3 font-mono text-sm text-[#22C55E]">
                    {morse.decoded_text || '(ไม่พบข้อความมอร์สที่ถอดรหัสได้)'}
                  </pre>
                  {morse.morse_sequence && (
                    <div className="mt-3">
                      <p className="text-[11px] text-[#64748B]">สัญลักษณ์มอร์สที่แยกได้</p>
                      <p className="mt-1 break-all font-mono text-xs text-[#94A3B8]">
                        {morse.morse_sequence}
                      </p>
                    </div>
                  )}
                  <p className="mt-3 text-[11px] text-[#64748B]">{morse.note}</p>
                </div>
              </div>
            )}

            {activeTab === 'lsb' && lsb && (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/8 p-3.5 text-xs text-[#FDE68A]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                  <div>
                    <p className="font-semibold text-[#F8FAFC]">
                      {lsb.detection_assessment.status === 'candidate_signal'
                        ? 'พบสัญญาณข้อความที่น่าสงสัยใน PCM LSB'
                        : 'ไม่พบรูปแบบข้อความเรียงลำดับที่ชัดเจนใน PCM LSB'}
                    </p>
                    <p className="mt-0.5">{lsb.detection_assessment.confidence_note}</p>
                    <p className="mt-1 text-[11px] opacity-85">
                      {lsb.detection_assessment.limitation_notice}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F8FAFC]">
                      ข้อความที่ดึงได้จาก PCM LSB
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopy(lsb.extracted_text, 'ข้อความ Audio LSB')}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      คัดลอก
                    </Button>
                  </div>
                  <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap break-all rounded-md border border-[#263247] bg-[#111827] p-3 font-mono text-xs text-[#38BDF8]">
                    {lsb.extracted_text || '(ว่างเปล่า)'}
                  </pre>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                    <p className="text-[11px] text-[#64748B]">จำนวนตัวอย่างเสียงที่ตรวจ</p>
                    <p className="mt-1 font-mono text-xs text-[#F8FAFC]">
                      {lsb.sample_lsb_stats.samples_inspected.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                    <p className="text-[11px] text-[#64748B]">สัดส่วนบิต LSB เป็น 0</p>
                    <p className="mt-1 font-mono text-xs text-[#38BDF8]">
                      {(lsb.sample_lsb_stats.lsb_zero_ratio * 100).toFixed(2)}%
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#263247] bg-[#0B0F19] p-3">
                    <p className="text-[11px] text-[#64748B]">สัดส่วนบิต LSB เป็น 1</p>
                    <p className="mt-1 font-mono text-xs text-[#A78BFA]">
                      {(lsb.sample_lsb_stats.lsb_one_ratio * 100).toFixed(2)}%
                    </p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={AudioWaveform}
          title="พร้อมวิเคราะห์ไฟล์เสียง"
          description="อัปโหลดไฟล์ WAV, MP3, FLAC หรือ OGG แล้วกดปุ่มเริ่มวิเคราะห์เสียง"
        />
      )}
    </div>
  )
}
