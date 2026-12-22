import { useEffect, useState } from 'react'
import { CheckCircle2, Lightbulb } from 'lucide-react'
import { LOADER_VARIANTS } from './loaderVariants'

const SCRAMBLE_GLYPHS = '0123456789ABCDEF#%*+/:='

const HEX_BYTES = [
  '89', '50', '4E', '47', 'FF', 'D8',
  '52', '49', '46', '46', '66', '4C',
  '25', '50', '44', '46', '50', '4B',
  '4D', '44', '00', 'AE', '42', '60',
]

const FORENSIC_TIPS = [
  'ตรวจสอบค่าแฮช SHA-256 และ MD5 ทุกครั้งเพื่อยืนยันความสมบูรณ์ของไฟล์หลักฐาน',
  'ไฟล์ภาพแบบไม่บีบอัด (PNG, BMP, TIFF) คงบิต LSB ได้ครบกว่า JPEG',
  'ไฟล์ Polyglot มักซ่อนข้อมูลต่อท้ายเครื่องหมายจบไฟล์ เช่น PNG IEND หรือ JPEG FF D9',
  'ค่า Shannon Entropy ใกล้ 8.0 บิต มักบ่งชี้ว่าข้อมูลถูกบีบอัดหรือเข้ารหัสไว้',
  'โหมด Caesar Cipher มีปุ่มสแกนครบทั้ง 25 Shift ในคลิกเดียวสำหรับโจทย์ CTF',
  'ไฟล์เสียง WAV/FLAC เหมาะกับการตรวจ Audio LSB ส่วน Spectrogram ใช้ตรวจข้อความในย่านความถี่',
]

function useScrambleText(targetText) {
  const [display, setDisplay] = useState(targetText)

  useEffect(() => {
    const clean = String(targetText || 'MODULE_LOADER')
    let frame = 0
    const totalFrames = Math.max(12, clean.length + 5)

    const timer = setInterval(() => {
      frame += 1
      const revealCount = Math.floor((frame / totalFrames) * clean.length)
      const next = clean
        .split('')
        .map((ch, idx) => {
          if (ch === ' ' || ch === ':' || ch === '_' || ch === '-' || ch === '/') return ch
          if (idx < revealCount) return ch
          return SCRAMBLE_GLYPHS[(frame * 7 + idx * 13) % SCRAMBLE_GLYPHS.length]
        })
        .join('')
      setDisplay(next)

      if (frame >= totalFrames) {
        setDisplay(clean)
        clearInterval(timer)
      }
    }, 34)

    return () => clearInterval(timer)
  }, [targetText])

  return display
}

/* ============================================================
   8 Unique Visual Widgets — One per Module Variant!
   ============================================================ */

function OverviewVisual({ tick }) {
  const heights = [45, 72, 58, 88, 66, 94, 76, 62]
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono text-[10px] text-[#64748B]">
        <span>7-DAY TELEMETRY SYNC</span>
        <span className="text-[#38BDF8]">LIVE METRICS</span>
      </div>
      <div className="flex h-24 items-end justify-between gap-2 rounded-lg border border-[#263247] bg-[#111827] px-3.5 py-3">
        {heights.map((h, idx) => {
          const active = idx === tick % heights.length
          const modulated = Math.max(22, Math.min(100, h + ((tick + idx) % 3 - 1) * 10))
          return (
            <div key={idx} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
              <span
                className={`w-full rounded-t transition-all duration-200 ${
                  active
                    ? 'bg-[#38BDF8]'
                    : idx % 2 === 0
                      ? 'bg-[#38BDF8]/45'
                      : 'bg-[#8B5CF6]/45'
                }`}
                style={{ height: `${modulated}%` }}
              />
            </div>
          )
        })}
      </div>
      <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
        <div className="rounded border border-[#263247] bg-[#111827] px-2 py-1 text-[#38BDF8]">
          IMG SYNC
        </div>
        <div className="rounded border border-[#263247] bg-[#111827] px-2 py-1 text-[#A78BFA]">
          AUD SYNC
        </div>
        <div className="rounded border border-[#263247] bg-[#111827] px-2 py-1 text-[#22C55E]">
          DB OK
        </div>
      </div>
    </div>
  )
}

function ImageVisual({ tick, progress }) {
  const activeRow = tick % 4
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono text-[10px] text-[#64748B]">
        <span>RGB PIXEL MATRIX</span>
        <span className="text-[#38BDF8]">ROW {activeRow + 1}/4</span>
      </div>
      <div className="relative overflow-hidden rounded-lg border border-[#263247] bg-[#111827] p-2.5">
        <span
          aria-hidden="true"
          className="animate-md-scan-sweep pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-[#38BDF8]/25 to-transparent"
        />
        <div className="grid grid-cols-8 gap-1">
          {Array.from({ length: 32 }, (_, idx) => {
            const row = Math.floor(idx / 8)
            const isScanned = row === activeRow
            const palette = ['bg-[#EF4444]/40', 'bg-[#22C55E]/40', 'bg-[#38BDF8]/45', 'bg-[#8B5CF6]/35']
            return (
              <span
                key={idx}
                className={`h-4 rounded-[3px] transition-all duration-150 ${
                  isScanned
                    ? 'scale-105 bg-[#38BDF8] shadow-sm'
                    : palette[(idx + row) % palette.length]
                }`}
              />
            )
          })}
        </div>
      </div>
      {/* R / G / B Channel Histogram */}
      <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
        {[
          { ch: 'R', color: 'bg-[#EF4444]', pct: Math.min(100, progress + 12) },
          { ch: 'G', color: 'bg-[#22C55E]', pct: Math.min(100, progress + 4) },
          { ch: 'B', color: 'bg-[#38BDF8]', pct: progress },
        ].map((c) => (
          <div key={c.ch} className="space-y-1">
            <div className="flex justify-between text-[#94A3B8]">
              <span>CH-{c.ch}</span>
              <span>{c.pct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#1B253A]">
              <div className={`h-full rounded-full ${c.color}`} style={{ width: `${c.pct}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function AudioVisual({ tick }) {
  const bars = [35, 70, 50, 95, 62, 86, 44, 98, 68, 84, 48, 76, 56, 90, 40, 64]
  const morseTokens = ['...', '---', '...', '/', '--', '..-', '.-..', '-']
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono text-[10px] text-[#64748B]">
        <span>STFT FREQUENCY SPECTRUM</span>
        <span className="text-[#A78BFA]">44.1 kHz · PCM</span>
      </div>
      <div className="flex h-24 items-end justify-between gap-1 rounded-lg border border-[#263247] bg-[#111827] px-3 py-2.5">
        {bars.map((h, idx) => (
          <span
            key={idx}
            className={`animate-md-eq-bar flex-1 rounded-full ${
              idx % 3 === 0
                ? 'bg-[#8B5CF6]'
                : idx % 3 === 1
                  ? 'bg-[#38BDF8]'
                  : 'bg-[#A78BFA]/70'
            }`}
            style={{
              height: `${h}%`,
              animationDelay: `${(idx * 65) % 420}ms`,
            }}
          />
        ))}
      </div>
      <div className="flex items-center justify-between rounded-md border border-[#263247] bg-[#111827] px-2.5 py-1.5 font-mono text-[11px]">
        <span className="text-[#64748B]">MORSE</span>
        <span className="tracking-widest text-[#38BDF8]">
          {morseTokens.map((t, i) => (
            <span
              key={i}
              className={i === tick % morseTokens.length ? 'font-bold text-[#F59E0B]' : 'opacity-65'}
            >
              {t}{' '}
            </span>
          ))}
        </span>
      </div>
    </div>
  )
}

function StegoVisual({ tick }) {
  const activePlane = tick % 4
  const planes = ['BIT-PLANE 3', 'BIT-PLANE 2', 'BIT-PLANE 1', 'LSB PLANE (0)']
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono text-[10px] text-[#64748B]">
        <span>LSB BIT-PLANE STACK</span>
        <span className="text-[#F59E0B]">LAYER {activePlane}</span>
      </div>
      <div className="space-y-1.5">
        {planes.map((plane, idx) => {
          const active = idx === activePlane
          const isLsb = idx === 3
          return (
            <div
              key={plane}
              className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 font-mono text-[10px] transition-all duration-200 ${
                active
                  ? 'translate-x-1 border-[#F59E0B]/60 bg-[#F59E0B]/12 text-[#F59E0B]'
                  : isLsb
                    ? 'border-[#8B5CF6]/40 bg-[#8B5CF6]/10 text-[#A78BFA]'
                    : 'border-[#263247] bg-[#111827] text-[#64748B]'
              }`}
            >
              <span>{plane}</span>
              <span className="tracking-widest">
                {Array.from({ length: 8 }, (_, b) => ((tick + idx + b) % 2)).join('')}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function CipherVisual({ tick }) {
  const codecs = ['BASE64', 'HEX', 'BINARY', 'ROT13', 'CAESAR', 'XOR', 'MORSE']
  const activeIdx = tick % codecs.length
  const sampleRows = [
    { from: '4D 55 4C 54 49', to: 'MULTI', tag: 'HEX' },
    { from: 'TXVsdGlEZWNvZGU=', to: 'MultiDecode', tag: 'B64' },
    { from: '... --- ...', to: 'SOS', tag: 'MRS' },
  ]
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono text-[10px] text-[#64748B]">
        <span>CIPHER SUBSTITUTION MATRIX</span>
        <span className="text-[#22C55E]">{codecs[activeIdx]}</span>
      </div>
      <div className="flex flex-wrap gap-1">
        {codecs.map((c, idx) => (
          <span
            key={c}
            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
              idx === activeIdx
                ? 'border-[#22C55E] bg-[#22C55E]/15 font-bold text-[#22C55E]'
                : 'border-[#263247] bg-[#111827] text-[#64748B]'
            }`}
          >
            {c}
          </span>
        ))}
      </div>
      <div className="space-y-1.5 font-mono text-[10px]">
        {sampleRows.map((row, idx) => {
          const highlight = idx === tick % sampleRows.length
          return (
            <div
              key={row.tag}
              className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 transition-colors ${
                highlight
                  ? 'border-[#22C55E]/50 bg-[#22C55E]/10 text-[#F8FAFC]'
                  : 'border-[#263247] bg-[#111827] text-[#64748B]'
              }`}
            >
              <span className="truncate">{row.from}</span>
              <span className="text-[#38BDF8]">→</span>
              <span className="font-semibold text-[#22C55E]">{row.to}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ForensicsVisual({ tick, progress }) {
  const activeCell = tick % HEX_BYTES.length
  const entropy = (Math.min(7.94, 4.1 + (progress / 100) * 3.7)).toFixed(2)
  return (
    <div className="relative space-y-2.5 overflow-hidden">
      <span
        aria-hidden="true"
        className="animate-md-scan-x pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-[#22C55E]/20 to-transparent"
      />
      <div className="flex items-center justify-between font-mono text-[10px] text-[#64748B]">
        <span>HEX PACKET BUFFER</span>
        <span className="text-[#22C55E]">H={entropy} b/B</span>
      </div>
      <div className="grid grid-cols-6 gap-1 font-mono text-[11px]">
        {HEX_BYTES.map((byte, idx) => {
          const isActive = idx === activeCell
          const isTrail = idx === (activeCell - 1 + HEX_BYTES.length) % HEX_BYTES.length
          return (
            <span
              key={`${byte}-${idx}`}
              className={`flex h-7 items-center justify-center rounded border transition-colors duration-150 ${
                isActive
                  ? 'border-[#22C55E] bg-[#22C55E]/20 font-bold text-[#22C55E]'
                  : isTrail
                    ? 'border-[#38BDF8]/45 bg-[#38BDF8]/12 text-[#38BDF8]'
                    : 'border-[#263247] bg-[#111827] text-[#64748B]'
              }`}
            >
              {byte}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function HistoryVisual({ tick }) {
  const activeRow = tick % 4
  const rows = [
    { name: 'analysis_history', tag: 'UUID' },
    { name: 'decoded_results', tag: 'JSONB' },
    { name: 'activity_logs', tag: 'INDEX' },
    { name: 'sha256_digest', tag: 'SYNC' },
  ]
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono text-[10px] text-[#64748B]">
        <span>POSTGRESQL RECORD STREAM</span>
        <span className="text-[#38BDF8]">SELECT *</span>
      </div>
      <div className="space-y-1.5">
        {rows.map((r, idx) => {
          const active = idx === activeRow
          return (
            <div
              key={r.name}
              className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 font-mono text-[10px] transition-colors ${
                active
                  ? 'border-[#38BDF8]/55 bg-[#38BDF8]/12 text-[#F8FAFC]'
                  : 'border-[#263247] bg-[#111827] text-[#64748B]'
              }`}
            >
              <span className="flex items-center gap-2">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    active ? 'bg-[#38BDF8]' : 'bg-[#22C55E]/60'
                  }`}
                />
                <span>{r.name}</span>
              </span>
              <span className="rounded bg-[#0B0F19] px-1.5 py-0.5 text-[9px] text-[#38BDF8]">
                {r.tag}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SettingsVisual({ tick }) {
  const items = [
    { label: 'THEME_ENGINE', on: true },
    { label: 'CLIENT_SHA256', on: tick % 2 === 0 },
    { label: 'HEALTH_POLLING', on: true },
    { label: 'LOADER_DELAY', on: tick % 3 !== 0 },
  ]
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono text-[10px] text-[#64748B]">
        <span>CONFIG MATRIX</span>
        <span className="text-[#A78BFA]">LOCALSTORAGE</span>
      </div>
      <div className="space-y-1.5">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between rounded-md border border-[#263247] bg-[#111827] px-2.5 py-2 font-mono text-[10px]"
          >
            <span className="text-[#94A3B8]">{item.label}</span>
            <span
              className={`inline-flex h-4 w-8 items-center rounded-full p-0.5 transition-colors ${
                item.on ? 'justify-end bg-[#38BDF8]/30' : 'justify-start bg-[#263247]'
              }`}
            >
              <span
                className={`h-3 w-3 rounded-full ${
                  item.on ? 'bg-[#38BDF8]' : 'bg-[#64748B]'
                }`}
              />
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function VariantVisualizer({ variant, tick, progress }) {
  switch (variant) {
    case 'overview':
      return <OverviewVisual tick={tick} />
    case 'image':
      return <ImageVisual tick={tick} progress={progress} />
    case 'audio':
      return <AudioVisual tick={tick} />
    case 'stego':
      return <StegoVisual tick={tick} />
    case 'cipher':
      return <CipherVisual tick={tick} />
    case 'history':
      return <HistoryVisual tick={tick} />
    case 'settings':
      return <SettingsVisual tick={tick} />
    case 'forensics':
    default:
      return <ForensicsVisual tick={tick} progress={progress} />
  }
}

/* ============================================================
   Main Exported LoadingState Component
   ============================================================ */

export function LoadingState({
  title = 'กำลังโหลดโมดูล...',
  description = 'กำลังเตรียมเอนจินวิเคราะห์นิติวิทยาศาสตร์แบบ Open Source (ไม่ใช้ AI API)',
  moduleCode = 'MULTIDECODE :: MODULE_STREAM',
  variant = 'forensics',
  durationMs = null,
  compact = false,
}) {
  const [progress, setProgress] = useState(0)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [tick, setTick] = useState(0)
  const [tipIndex, setTipIndex] = useState(() =>
    Math.floor(Math.random() * FORENSIC_TIPS.length),
  )

  const config = LOADER_VARIANTS[variant] || LOADER_VARIANTS.forensics
  const VariantIcon = config.icon
  const scrambledCode = useScrambleText(moduleCode || config.badge)

  useEffect(() => {
    const startedAt = performance.now()
    let rafId = 0

    const loop = (now) => {
      const elapsed = Math.max(0, now - startedAt)
      setElapsedMs(Math.round(elapsed))
      setTick(Math.floor(elapsed / 160))

      if (durationMs && durationMs > 0) {
        const ratio = Math.min(1, elapsed / durationMs)
        const eased = 1 - Math.pow(1 - ratio, 2.2)
        setProgress(Math.min(100, Math.round(eased * 100)))
        if (ratio < 1) {
          rafId = requestAnimationFrame(loop)
        }
      } else {
        const pct = Math.min(94, Math.round((1 - Math.exp(-elapsed / 1150)) * 96))
        setProgress(pct)
        rafId = requestAnimationFrame(loop)
      }
    }

    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [durationMs, title, moduleCode, variant])

  const handleCycleTip = () => {
    setTipIndex((prev) => (prev + 1) % FORENSIC_TIPS.length)
  }

  if (compact) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="relative overflow-hidden rounded-xl border border-[#263247] bg-[#111827]/75 px-5 py-6"
      >
        <div className="flex flex-col items-center text-center">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl border bg-[#0B0F19]"
            style={{ borderColor: `${config.accent}55`, color: config.accent }}
          >
            <VariantIcon className="h-5 w-5 animate-pulse" />
          </span>
          <p className="mt-3 text-sm font-semibold text-[#F8FAFC]">{title}</p>
          {description && (
            <p className="mt-1 max-w-sm text-xs text-[#94A3B8]">{description}</p>
          )}
          <div className="mt-4 flex w-full max-w-xs items-center gap-2">
            <div className="grid flex-1 grid-cols-12 gap-1">
              {Array.from({ length: 12 }, (_, idx) => {
                const on = idx < Math.round((progress / 100) * 12)
                return (
                  <span
                    key={idx}
                    className="h-1.5 rounded-sm transition-colors duration-150"
                    style={{
                      backgroundColor: on ? config.accent : 'var(--md-border-subtle)',
                    }}
                  />
                )
              })}
            </div>
            <span
              className="w-9 text-right font-mono text-[11px] font-semibold tabular-nums"
              style={{ color: config.accent }}
            >
              {progress}%
            </span>
          </div>
        </div>
      </div>
    )
  }

  const stages = config.stages
  const activeStageIdx = stages.reduce(
    (acc, stage, idx) => (progress >= stage.threshold ? idx : acc),
    0,
  )
  const totalSegs = 20
  const filledSegs = Math.round((progress / 100) * totalSegs)

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-md-fade-up relative overflow-hidden rounded-2xl border border-[#263247] bg-[#151D2E] shadow-xl shadow-black/25"
    >
      {/* Accent top stripe unique per module */}
      <div
        aria-hidden="true"
        className="h-1 w-full"
        style={{
          background: `linear-gradient(90deg, ${config.accent}, transparent 85%)`,
        }}
      />

      {/* Diagnostic Window Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#263247] bg-[#111827] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-6 w-6 items-center justify-center rounded-md border bg-[#0B0F19]"
            style={{ borderColor: `${config.accent}55`, color: config.accent }}
          >
            <VariantIcon className="h-3.5 w-3.5" />
          </span>
          <span
            className="font-mono text-[11px] font-semibold tracking-wider"
            style={{ color: config.accent }}
          >
            {scrambledCode}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="rounded border border-[#263247] bg-[#0B0F19] px-2 py-0.5 tabular-nums text-[#94A3B8]">
            {durationMs
              ? `${Math.min(elapsedMs, durationMs)} / ${durationMs} ms`
              : `${elapsedMs} ms`}
          </span>
          <span
            className="rounded border px-2 py-0.5 font-bold tabular-nums"
            style={{
              borderColor: `${config.accent}55`,
              backgroundColor: `${config.accent}1A`,
              color: config.accent,
            }}
          >
            {String(progress).padStart(2, '0')}%
          </span>
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {/* Heading */}
        <div>
          <p className="font-mono text-[10px] tracking-widest text-[#64748B]">
            {config.badge}
          </p>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-[#F8FAFC]">
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              {description}
            </p>
          )}
        </div>

        {/* Segmented LED Progress Bar */}
        <div className="rounded-xl border border-[#263247] bg-[#0B0F19] p-3">
          <div className="grid grid-cols-20 gap-1">
            {Array.from({ length: totalSegs }, (_, idx) => {
              const isFilled = idx < filledSegs
              return (
                <span
                  key={idx}
                  className="h-2 rounded-[3px] transition-all duration-150"
                  style={{
                    backgroundColor: isFilled
                      ? config.accent
                      : 'var(--md-border-subtle)',
                    opacity: isFilled ? 1 : 0.45,
                  }}
                />
              )
            })}
          </div>
        </div>

        {/* Split Workspace: Module-Specific Live Visual + Vertical Stepper */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={handleCycleTip}
            title="คลิกเพื่อเปลี่ยนเกร็ดนิติวิทยาศาสตร์"
            className="cursor-pointer rounded-xl border border-[#263247] bg-[#0B0F19] p-3.5 text-left transition-colors hover:border-[#38BDF8]/45"
          >
            <VariantVisualizer variant={variant} tick={tick} progress={progress} />
          </button>

          <div className="rounded-xl border border-[#263247] bg-[#0B0F19] p-3.5">
            <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] text-[#64748B]">
              <span>MODULE PIPELINE</span>
              <span>ZERO-AI</span>
            </div>
            <ul className="space-y-2">
              {stages.map((stage, idx) => {
                const Icon = stage.icon
                const isDone = idx < activeStageIdx || progress >= 100
                const isCurrent = idx === activeStageIdx && progress < 100
                return (
                  <li
                    key={stage.label}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                      isDone
                        ? 'border-[#22C55E]/35 bg-[#22C55E]/10 text-[#22C55E]'
                        : isCurrent
                          ? 'border-[#38BDF8]/50 bg-[#38BDF8]/12 text-[#38BDF8]'
                          : 'border-[#263247] bg-[#111827] text-[#64748B]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {isDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate font-medium">{stage.label}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px]">
                      {isDone ? 'OK' : isCurrent ? 'RUN' : 'WAIT'}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        {/* Clickable Forensic Tip */}
        <button
          type="button"
          onClick={handleCycleTip}
          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#263247] bg-[#111827] px-3.5 py-2.5 text-left transition-colors hover:border-[#38BDF8]/45"
        >
          <span className="flex items-start gap-2 text-xs text-[#94A3B8]">
            <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
            <span>
              <strong className="font-semibold text-[#F8FAFC]">เกร็ดนิติวิทยาศาสตร์:</strong>{' '}
              {FORENSIC_TIPS[tipIndex]}
            </span>
          </span>
          <span className="shrink-0 font-mono text-[10px] text-[#38BDF8]">
            คลิกเปลี่ยน
          </span>
        </button>
      </div>
    </div>
  )
}
