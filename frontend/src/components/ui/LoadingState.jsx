import { useEffect, useState } from 'react'
import { Cpu, ShieldCheck, Sparkles } from 'lucide-react'

const HEX_STREAM =
  '4D 55 4C 54 49 44 45 43 4F 44 45 · 89 50 4E 47 0D 0A 1A 0A · FF D8 FF E0 · 52 49 46 46 57 41 56 45 · 66 4C 61 43 · 25 50 44 46 2D · 50 4B 03 04 · 01001101 01000100 · '

const STAGES = [
  { label: 'เตรียมโครงสร้างโมดูล', icon: Cpu },
  { label: 'ตั้งค่าตัวตรวจสอบปลอดภัย', icon: ShieldCheck },
  { label: 'พร้อมเริ่มการวิเคราะห์', icon: Sparkles },
]

function ForensicRingIcon({ size = 76 }) {
  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      {/* Outer rotating dashed ring */}
      <svg
        viewBox="0 0 100 100"
        className="animate-md-spin-slow absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="var(--md-border-strong)"
          strokeWidth="1.5"
        />
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="var(--md-accent-primary)"
          strokeWidth="2.2"
          strokeDasharray="48 22 14 22"
          strokeLinecap="round"
        />
      </svg>

      {/* Inner counter-rotating accent ring */}
      <svg
        viewBox="0 0 100 100"
        className="animate-md-spin-reverse absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)]"
        aria-hidden="true"
      >
        <circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          stroke="var(--md-accent-secondary)"
          strokeWidth="2"
          strokeDasharray="24 38 12 38"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>

      {/* Center MultiDecode mark */}
      <div className="animate-md-pulse-soft relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#263247] bg-[#0B0F19] shadow-sm">
        <svg
          width="20"
          height="20"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M6 23V9L16 17.5L26 9V23"
            stroke="var(--md-accent-primary)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="23.5" r="2.2" fill="var(--md-accent-secondary)" />
        </svg>
      </div>
    </div>
  )
}

export function LoadingState({
  title = 'กำลังโหลดโมดูล...',
  description = 'กำลังเตรียมเอนจินวิเคราะห์นิติวิทยาศาสตร์แบบ Open Source (ไม่ใช้ AI API)',
  compact = false,
}) {
  const [activeStage, setActiveStage] = useState(0)

  useEffect(() => {
    if (compact) return undefined
    const timer = setInterval(() => {
      setActiveStage((prev) => (prev + 1) % STAGES.length)
    }, 650)
    return () => clearInterval(timer)
  }, [compact])

  if (compact) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-[#263247] bg-[#111827]/70 px-5 py-7 text-center">
        <div className="flex flex-col items-center justify-center">
          <ForensicRingIcon size={54} />
          <p className="mt-3 text-sm font-semibold text-[#F8FAFC]">{title}</p>
          {description && (
            <p className="mt-1 max-w-sm text-xs text-[#94A3B8]">{description}</p>
          )}
          <div className="mt-4 h-1 w-44 overflow-hidden rounded-full bg-[#263247]">
            <div className="animate-md-progress h-full w-1/2 rounded-full bg-[#38BDF8]" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="surface-grid relative overflow-hidden rounded-2xl border border-[#263247] bg-[#151D2E] px-6 py-12 text-center shadow-lg shadow-black/20"
    >
      {/* Subtle sweeping horizontal scan beam */}
      <div
        aria-hidden="true"
        className="animate-md-scan-sweep pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-[#38BDF8]/10 to-transparent"
      />

      {/* Corner technical brackets */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3 h-3 w-3 border-t-2 border-l-2 border-[#38BDF8]/50"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 right-3 h-3 w-3 border-t-2 border-r-2 border-[#38BDF8]/50"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 left-3 h-3 w-3 border-b-2 border-l-2 border-[#8B5CF6]/50"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 bottom-3 h-3 w-3 border-r-2 border-b-2 border-[#8B5CF6]/50"
      />

      <div className="relative z-10 mx-auto flex max-w-lg flex-col items-center">
        <ForensicRingIcon size={82} />

        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-1 font-mono text-[11px] font-medium text-[#38BDF8]">
          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-current" />
          MULTIDECODE MODULE ENGINE
        </div>

        <h2 className="mt-3 text-base font-bold tracking-tight text-[#F8FAFC] sm:text-lg">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
            {description}
          </p>
        )}

        {/* Animated 3-stage pipeline pills */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon
            const isCurrent = idx === activeStage
            const isDone = idx < activeStage
            return (
              <div
                key={stage.label}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all duration-300 ${
                  isCurrent
                    ? 'border-[#38BDF8]/60 bg-[#38BDF8]/12 text-[#38BDF8]'
                    : isDone
                      ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]'
                      : 'border-[#263247] bg-[#0B0F19] text-[#64748B]'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{stage.label}</span>
              </div>
            )
          })}
        </div>

        {/* Sleek indeterminate progress track */}
        <div className="mt-6 h-1.5 w-full max-w-sm overflow-hidden rounded-full border border-[#263247] bg-[#0B0F19]">
          <div className="animate-md-progress h-full w-2/5 rounded-full bg-[#38BDF8]" />
        </div>

        {/* Scrolling hexadecimal magic-bytes telemetry ribbon */}
        <div className="mt-6 w-full max-w-md overflow-hidden rounded-lg border border-[#263247] bg-[#0B0F19] py-1.5">
          <div className="animate-md-hex-marquee flex w-max whitespace-nowrap font-mono text-[10px] tracking-wider text-[#64748B]">
            <span className="pr-4">{HEX_STREAM}</span>
            <span className="pr-4" aria-hidden="true">
              {HEX_STREAM}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
