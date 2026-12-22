import { useState } from 'react'
import {
  ArrowLeftRight,
  Binary,
  Copy,
  Eraser,
  Info,
  KeyRound,
  Play,
  Sparkles,
} from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader } from '../components/ui/Card'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingState } from '../components/ui/LoadingState'
import { useToast } from '../hooks/useToast'
import { apiRequest } from '../services/apiClient'

const ALGORITHMS = [
  {
    id: 'base64',
    name: 'Base64',
    description: 'เข้ารหัสและถอดรหัส Base64 มาตรฐาน RFC 4648 (รองรับภาษาไทย UTF-8)',
    sampleEncode: 'MultiDecode นิติวิทยาศาสตร์ดิจิทัล 2026',
    sampleDecode: 'TXVsdGlEZWNvZGUg4LiZ4Li04LiV4Li04Lin4Li04LiX4Lii4Liy4Lio4Liy4Liq4LiV4Lij4LmM4LiU4Li04LiI4Li04LiX4Lix4LilIDIwMjY=',
  },
  {
    id: 'binary',
    name: 'Binary (8-bit)',
    description: 'แปลงข้อความ UTF-8 เป็นเลขฐานสอง 8 บิต และถอดกลับเป็นข้อความ',
    sampleEncode: 'FLAG',
    sampleDecode: '01000110 01001100 01000001 01000111',
  },
  {
    id: 'hex',
    name: 'Hexadecimal',
    description: 'แปลงข้อความเป็นเลขฐานสิบหก (Hex) และถอดรหัสกลับ (รองรับ UTF-8)',
    sampleEncode: 'MultiDecode',
    sampleDecode: '4d756c74694465636f6465',
  },
  {
    id: 'ascii',
    name: 'ASCII เลขฐานสิบ',
    description: 'แปลงตัวอักษรเป็นรหัสไบต์เลขฐานสิบ (0–255) และแปลงกลับ',
    sampleEncode: 'CTF',
    sampleDecode: '67 84 70',
  },
  {
    id: 'rot13',
    name: 'ROT13',
    description: 'เลื่อนตัวอักษรภาษาอังกฤษ 13 ตำแหน่งแบบสมมาตร',
    sampleEncode: 'MultiDecode Forensics',
    sampleDecode: 'ZhygvQrpbqr Sberafvpf',
  },
  {
    id: 'caesar',
    name: 'Caesar Cipher',
    description: 'รหัสซีซาร์กำหนดค่า Shift 1–25 พร้อมโหมดสแกนครบทั้ง 25 รูปแบบ',
    sampleEncode: 'CYBERSECURITY',
    sampleDecode: 'FBEHUVHFXULWB',
    needsShift: true,
  },
  {
    id: 'xor',
    name: 'XOR Cipher',
    description: 'เข้ารหัส XOR แบบคีย์วนซ้ำ (เข้ารหัสเป็น Hex และถอดได้ทั้ง Hex หรือข้อความดิบ)',
    sampleEncode: 'secret-payload',
    sampleDecode: '18001a19000d4615181209160a01',
    needsKey: true,
  },
  {
    id: 'url',
    name: 'URL Encoding',
    description: 'เข้ารหัสและถอดรหัส Percent-Encoding สำหรับ URL / Query String',
    sampleEncode: 'flag{สวัสดี world & forensics=1}',
    sampleDecode: 'flag%7B%E0%B8%AA%E0%B8%A7%E0%B8%B1%E0%B8%AA%E0%B8%94%E0%B8%B5%20world%20%26%20forensics%3D1%7D',
  },
  {
    id: 'morse',
    name: 'รหัสมอร์ส (Morse)',
    description: 'เข้ารหัสและถอดรหัสมอร์สสากล (. และ - แยกคำด้วย /)',
    sampleEncode: 'SOS MULTIDECODE',
    sampleDecode: '... --- ... / -- ..- .-.. - .. -.. . -.-. --- -.. .',
  },
]

export function CipherDecoderPage() {
  const { notify } = useToast()
  const [algorithmId, setAlgorithmId] = useState('base64')
  const [mode, setMode] = useState('decode')
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [notes, setNotes] = useState([])
  const [outputBytes, setOutputBytes] = useState(0)
  const [shift, setShift] = useState(3)
  const [xorKey, setXorKey] = useState('key')
  const [xorFormat, setXorFormat] = useState('auto')
  const [bruteCandidates, setBruteCandidates] = useState([])
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const currentAlgo =
    ALGORITHMS.find((a) => a.id === algorithmId) || ALGORITHMS[0]

  const handleLoadSample = () => {
    setError('')
    setOutput('')
    setNotes([])
    setBruteCandidates([])
    setInput(mode === 'encode' ? currentAlgo.sampleEncode : currentAlgo.sampleDecode)
    notify({
      title: 'โหลดข้อความตัวอย่างแล้ว',
      description: `โหลดตัวอย่างสำหรับ${mode === 'encode' ? 'เข้ารหัส' : 'ถอดรหัส'} ${currentAlgo.name}`,
      variant: 'info',
    })
  }

  const handleSwap = () => {
    if (!output) return
    setInput(output)
    setOutput('')
    setNotes([])
    setMode((prev) => (prev === 'encode' ? 'decode' : 'encode'))
    setError('')
  }

  const handleClear = () => {
    setInput('')
    setOutput('')
    setNotes([])
    setBruteCandidates([])
    setError('')
  }

  const handleCopy = async (value, label = 'ผลลัพธ์') => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      notify({
        title: `คัดลอก${label}แล้ว`,
        description: 'คัดลอกลงคลิปบอร์ดเรียบร้อย',
        variant: 'success',
      })
    } catch {
      notify({ title: 'ไม่สามารถคัดลอกได้', variant: 'error' })
    }
  }

  const handleExecute = async (event) => {
    event?.preventDefault()
    setError('')
    setBruteCandidates([])

    if (!input.trim()) {
      setError('กรุณากรอกข้อความนำเข้าก่อนดำเนินการ')
      return
    }
    if (currentAlgo.needsShift && (shift < 1 || shift > 25 || Number.isNaN(shift))) {
      setError('ค่าเลื่อน (Shift) ของ Caesar Cipher ต้องอยู่ระหว่าง 1 ถึง 25')
      return
    }
    if (currentAlgo.needsKey && !xorKey) {
      setError('กรุณาระบุคีย์สำหรับ XOR Cipher')
      return
    }

    setIsLoading(true)
    try {
      const endpoint = mode === 'encode' ? '/api/cipher/encode' : '/api/cipher/decode'
      const { data } = await apiRequest(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          algorithm: algorithmId,
          text: input,
          options: {
            ...(currentAlgo.needsShift ? { shift: Number(shift) } : {}),
            ...(currentAlgo.needsKey ? { key: xorKey, input_format: xorFormat } : {}),
          },
        }),
      })
      setOutput(data?.result ?? '')
      setNotes(data?.notes ?? [])
      setOutputBytes(data?.byte_length ?? 0)
      notify({
        title: `${mode === 'encode' ? 'เข้ารหัส' : 'ถอดรหัส'} ${currentAlgo.name} สำเร็จ`,
        variant: 'success',
      })
    } catch (err) {
      setError(err.message || 'ไม่สามารถประมวลผลการถอดรหัสได้')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCaesarBruteforce = async () => {
    setError('')
    if (!input.trim()) {
      setError('กรุณากรอกข้อความรหัสซีซาร์ก่อนสแกนครบทั้ง 25 Shift')
      return
    }
    setIsLoading(true)
    try {
      const { data } = await apiRequest('/api/cipher/caesar/bruteforce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: input }),
      })
      setBruteCandidates(data?.candidates || [])
      notify({
        title: 'สแกน Caesar ครบ 25 Shift แล้ว',
        description: 'แสดงผลลัพธ์ที่เป็นไปได้ทั้งหมดด้านล่าง',
        variant: 'success',
      })
    } catch (err) {
      setError(err.message || 'ไม่สามารถสแกน Caesar Brute-Force ได้')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
              เครื่องมือถอดรหัสข้อความ (Cipher Decoder)
            </h1>
            <Badge variant="success" dot>
              พร้อมใช้งาน
            </Badge>
            <Badge variant="primary">9 อัลกอริทึม · รองรับ Unicode</Badge>
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            เข้ารหัสและถอดรหัสข้อความหลากหลายรูปแบบผ่าน FastAPI Backend โดยตรง
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#263247] bg-[#111827] p-1">
          {[
            { id: 'decode', label: 'ถอดรหัส (Decode)' },
            { id: 'encode', label: 'เข้ารหัส (Encode)' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id)
                setError('')
              }}
              className={`cursor-pointer rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                mode === m.id
                  ? 'bg-[#38BDF8] text-[#0B0F19]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader
          title="เลือกอัลกอริทึม"
          description={currentAlgo.description}
          action={
            <Button variant="secondary" size="sm" onClick={handleLoadSample}>
              <Sparkles className="h-3.5 w-3.5 text-[#38BDF8]" />
              โหลดตัวอย่าง
            </Button>
          }
        />
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {ALGORITHMS.map((algo) => (
              <button
                key={algo.id}
                type="button"
                onClick={() => {
                  setAlgorithmId(algo.id)
                  setError('')
                  setBruteCandidates([])
                }}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  algorithmId === algo.id
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                    : 'border-[#263247] bg-[#0B0F19] text-[#94A3B8] hover:border-[#33435E] hover:text-[#F8FAFC]'
                }`}
              >
                {algo.name}
              </button>
            ))}
          </div>

          {(currentAlgo.needsShift || currentAlgo.needsKey) && (
            <div className="mt-4 flex flex-wrap items-end gap-4 border-t border-[#263247] pt-4">
              {currentAlgo.needsShift && (
                <>
                  <div>
                    <label
                      htmlFor="caesar-shift"
                      className="block text-xs text-[#94A3B8]"
                    >
                      ค่าเลื่อน Shift (1–25)
                    </label>
                    <input
                      id="caesar-shift"
                      type="number"
                      min={1}
                      max={25}
                      value={shift}
                      onChange={(e) => setShift(Number(e.target.value))}
                      className="mt-1.5 h-9 w-28 rounded-lg border border-[#263247] bg-[#0B0F19] px-3 font-mono text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <Button
                    variant="accent"
                    size="md"
                    onClick={handleCaesarBruteforce}
                    disabled={isLoading}
                  >
                    <KeyRound className="h-4 w-4" />
                    สแกนครบทั้ง 25 Shift
                  </Button>
                </>
              )}
              {currentAlgo.needsKey && (
                <>
                  <div className="min-w-[200px] flex-1 max-w-xs">
                    <label
                      htmlFor="xor-key"
                      className="block text-xs text-[#94A3B8]"
                    >
                      คีย์ XOR
                    </label>
                    <input
                      id="xor-key"
                      type="text"
                      value={xorKey}
                      onChange={(e) => setXorKey(e.target.value)}
                      placeholder="กรอกคีย์สำหรับ XOR"
                      className="mt-1.5 h-9 w-full rounded-lg border border-[#263247] bg-[#0B0F19] px-3 font-mono text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  {mode === 'decode' && (
                    <div>
                      <label
                        htmlFor="xor-format"
                        className="block text-xs text-[#94A3B8]"
                      >
                        รูปแบบข้อมูลนำเข้า
                      </label>
                      <select
                        id="xor-format"
                        value={xorFormat}
                        onChange={(e) => setXorFormat(e.target.value)}
                        className="mt-1.5 h-9 rounded-lg border border-[#263247] bg-[#0B0F19] px-3 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                      >
                        <option value="auto">อัตโนมัติ (Hex หากถูกต้อง)</option>
                        <option value="hex">เลขฐานสิบหก (Hex)</option>
                        <option value="text">ข้อความดิบ UTF-8</option>
                      </select>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {error && (
        <ErrorState
          title="ไม่สามารถดำเนินการได้"
          description={error}
          onRetry={handleExecute}
        />
      )}

      <form onSubmit={handleExecute} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="ข้อความนำเข้า (Input)"
              badge={
                <Badge variant="neutral">
                  {input.length} อักขระ · {new TextEncoder().encode(input).length} ไบต์
                </Badge>
              }
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClear}
                  disabled={!input && !output}
                >
                  <Eraser className="h-3.5 w-3.5" />
                  ล้างข้อมูล
                </Button>
              }
            />
            <CardContent>
              <textarea
                rows={9}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`วางข้อความที่ต้องการ${mode === 'encode' ? 'เข้ารหัส' : 'ถอดรหัส'} (${currentAlgo.name}) ที่นี่...`}
                aria-label="ข้อความนำเข้า"
                className="w-full resize-y rounded-lg border border-[#263247] bg-[#0B0F19] p-3.5 font-mono text-xs leading-relaxed text-[#F8FAFC] placeholder-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="ผลลัพธ์ (Output)"
              badge={
                <Badge variant={output ? 'success' : 'neutral'}>
                  {output ? `${output.length} อักขระ · ${outputBytes} ไบต์` : 'รอประมวลผล'}
                </Badge>
              }
              action={
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleSwap}
                    disabled={!output}
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    สลับฝั่ง
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleCopy(output)}
                    disabled={!output}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    คัดลอก
                  </Button>
                </div>
              }
            />
            <CardContent className="space-y-2.5">
              {isLoading ? (
                <LoadingState
                  compact
                  variant="cipher"
                  title={`กำลัง${mode === 'encode' ? 'เข้ารหัส' : 'ถอดรหัส'} ${currentAlgo.name}...`}
                />
              ) : (
                <textarea
                  rows={9}
                  readOnly
                  value={output}
                  placeholder="ผลลัพธ์การเข้ารหัสหรือถอดรหัสจะแสดงที่นี่..."
                  aria-label="ผลลัพธ์การถอดรหัส"
                  className="w-full resize-y rounded-lg border border-[#263247] bg-[#0B0F19] p-3.5 font-mono text-xs leading-relaxed text-[#38BDF8] placeholder-[#64748B] focus:outline-none"
                />
              )}
              {notes.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/8 px-3 py-2 text-[11px] text-[#BAE6FD]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                  <span>{notes.join(' ')}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#263247] bg-[#151D2E] px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <Binary className="h-4 w-4 text-[#38BDF8]" />
            <span>
              ปลายทาง API:{' '}
              <code className="font-mono text-[#F8FAFC]">
                POST /api/cipher/{mode}
              </code>
            </span>
          </div>
          <Button type="submit" variant="primary" disabled={isLoading}>
            <Play className="h-4 w-4" />
            {mode === 'encode'
              ? `เข้ารหัส (${currentAlgo.name})`
              : `ถอดรหัส (${currentAlgo.name})`}
          </Button>
        </div>
      </form>

      {bruteCandidates.length > 0 && (
        <Card>
          <CardHeader
            title="ผลการสแกน Caesar ครบทั้ง 25 Shift"
            description="คลิกปุ่มคัดลอกในแถวที่ต้องการ"
            badge={<Badge variant="secondary">25 รูปแบบ</Badge>}
          />
          <div className="max-h-80 overflow-y-auto divide-y divide-[#263247]">
            {bruteCandidates.map((cand) => (
              <div
                key={cand.shift}
                className="flex items-center justify-between gap-4 px-5 py-2.5 text-xs hover:bg-[#1B253A]/50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-16 shrink-0 font-mono text-[11px] text-[#8B5CF6]">
                    ROT-{String(cand.shift).padStart(2, '0')}
                  </span>
                  <span className="truncate font-mono text-[#F8FAFC]">
                    {cand.result}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleCopy(cand.result, `ผลลัพธ์ Shift ${cand.shift}`)}
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
