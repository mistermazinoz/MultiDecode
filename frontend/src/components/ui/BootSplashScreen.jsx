import { useEffect, useMemo, useState } from 'react'
import {
  AudioWaveform,
  Binary,
  CheckCircle2,
  EyeOff,
  FileSearch,
  Image as ImageIcon,
  ShieldCheck,
  SkipForward,
} from 'lucide-react'

const SUBTITLE_TARGET = 'MULTIMEDIA DIGITAL FORENSICS & DECODER'
const SCRAMBLE_CHARS = '0123456789ABCDEF#*/:='
const HEX_RIBBON =
  '89 50 4E 47 0D 0A 1A 0A · FF D8 FF E0 · 52 49 46 46 57 41 56 45 · 66 4C 61 43 · 25 50 44 46 2D · 50 4B 03 04 · 4D 55 4C 54 49 44 45 43 4F 44 45 · '

const BOOT_MODULES = [
  { id: 'img', label: 'วิเคราะห์ภาพ (EXIF/LSB)', icon: ImageIcon, at: 16 },
  { id: 'aud', label: 'วิเคราะห์เสียง (STFT/Morse)', icon: AudioWaveform, at: 34 },
  { id: 'stg', label: 'ตรวจข้อมูลซ่อน (Stego)', icon: EyeOff, at: 52 },
  { id: 'cip', label: 'ถอดรหัสข้อความ (9 Codecs)', icon: Binary, at: 70 },
  { id: 'for', label: 'นิติวิทยาศาสตร์ไฟล์ (Magic)', icon: FileSearch, at: 86 },
]

export function BootSplashScreen({ durationMs = 2200, onFinish }) {
  const [progress, setProgress] = useState(0)
  const [subtitle, setSubtitle] = useState(SUBTITLE_TARGET)
  const [exiting, setExiting] = useState(false)

  const ticks = useMemo(() => Array.from({ length: 36 }, (_, i) => i * 10), [])

  useEffect(() => {
    const safeDuration = Math.max(800, Number(durationMs) || 2200)
    const startedAt = performance.now()
    let rafId = 0
    let doneTimer = 0
    let finished = false

    const triggerExit = () => {
      if (finished) return
      finished = true
      setProgress(100)
      setSubtitle(SUBTITLE_TARGET)
      setExiting(true)
      doneTimer = window.setTimeout(() => {
        onFinish?.()
      }, 420)
    }

    const tick = (now) => {
      const elapsed = Math.max(0, now - startedAt)
      const ratio = Math.min(1, elapsed / safeDuration)
      // Smooth tactile curve
      const eased = 1 - Math.pow(1 - ratio, 2.3)
      const pct = Math.min(100, Math.round(eased * 100))
      setProgress(pct)

      // Live cipher-scramble reveal on subtitle during first 70% of splash
      const revealRatio = Math.min(1, ratio / 0.72)
      const revealedCount = Math.floor(revealRatio * SUBTITLE_TARGET.length)
      if (revealRatio >= 1) {
        setSubtitle(SUBTITLE_TARGET)
      } else {
        const frameSeed = Math.floor(elapsed / 35)
        const scrambled = SUBTITLE_TARGET.split('')
          .map((ch, idx) => {
            if (ch === ' ' || ch === '&') return ch
            if (idx < revealedCount) return ch
            return SCRAMBLE_CHARS[(frameSeed * 7 + idx * 11) % SCRAMBLE_CHARS.length]
          })
          .join('')
        setSubtitle(scrambled)
      }

      if (ratio < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        triggerExit()
      }
    }

    const handleKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        cancelAnimationFrame(rafId)
        triggerExit()
      }
    }

    window.addEventListener('keydown', handleKey)
    rafId = requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('keydown', handleKey)
      cancelAnimationFrame(rafId)
      window.clearTimeout(doneTimer)
    }
  }, [durationMs, onFinish])

  const handleSkip = () => {
    setExiting(true)
    window.setTimeout(() => {
      onFinish?.()
    }, 280)
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="กำลังเริ่มต้นแพลตฟอร์ม MultiDecode"
      className={`surface-grid fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#0B0F19] px-5 text-[#F8FAFC] transition-all duration-400 ${
        exiting ? 'pointer-events-none scale-[1.02] opacity-0' : 'scale-100 opacity-100'
      }`}
    >
      {/* Subtle radial technical glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[480px] w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#38BDF8]/8 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[300px] w-[300px] -translate-x-1/3 -translate-y-1/3 rounded-full bg-[#8B5CF6]/10 blur-3xl"
      />

      {/* Sweeping scan line */}
      <div
        aria-hidden="true"
        className="animate-md-scan-sweep pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-transparent via-[#38BDF8]/10 to-transparent"
      />

      {/* Screen corner brackets */}
      <span
        aria-hidden="true"
        className="pointer-events-none fixed top-5 left-5 h-5 w-5 border-t-2 border-l-2 border-[#38BDF8]/55"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none fixed top-5 right-5 h-5 w-5 border-t-2 border-r-2 border-[#38BDF8]/55"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none fixed bottom-12 left-5 h-5 w-5 border-b-2 border-l-2 border-[#8B5CF6]/55"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none fixed right-5 bottom-12 h-5 w-5 border-r-2 border-b-2 border-[#8B5CF6]/55"
      />

      {/* Skip button top-right */}
      <button
        type="button"
        onClick={handleSkip}
        className="fixed top-6 right-12 z-20 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#263247] bg-[#151D2E]/90 px-3 py-1.5 font-mono text-[11px] text-[#94A3B8] transition-colors hover:border-[#38BDF8]/50 hover:text-[#F8FAFC]"
      >
        <SkipForward className="h-3.5 w-3.5" />
        ข้าม (Skip)
      </button>

      {/* Main Centered Boot Card */}
      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center text-center">
        {/* Calibrated Radar Emblem */}
        <div className="relative flex h-32 w-32 items-center justify-center sm:h-36 sm:w-36">
          <svg
            viewBox="0 0 140 140"
            className="animate-md-spin-slow absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <circle
              cx="70"
              cy="70"
              r="65"
              fill="none"
              stroke="var(--md-border-strong)"
              strokeWidth="1"
              opacity="0.7"
            />
            {ticks.map((deg) => {
              const major = deg % 90 === 0
              return (
                <line
                  key={deg}
                  x1="70"
                  y1={major ? '2' : '5'}
                  x2="70"
                  y2="11"
                  stroke={major ? 'var(--md-accent-primary)' : 'var(--md-text-muted)'}
                  strokeWidth={major ? '2' : '1'}
                  opacity={major ? '0.95' : '0.4'}
                  transform={`rotate(${deg} 70 70)`}
                />
              )
            })}
            <circle
              cx="70"
              cy="70"
              r="56"
              fill="none"
              stroke="var(--md-accent-primary)"
              strokeWidth="2.5"
              strokeDasharray="68 28 16 28"
              strokeLinecap="round"
            />
            <circle cx="70" cy="14" r="3.5" fill="var(--md-accent-primary)" />
          </svg>

          <svg
            viewBox="0 0 140 140"
            className="animate-md-spin-radar pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="md-boot-wedge" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--md-accent-primary)" stopOpacity="0.32" />
                <stop offset="100%" stopColor="var(--md-accent-primary)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M70 70 L70 16 A54 54 0 0 1 116 42 Z"
              fill="url(#md-boot-wedge)"
            />
          </svg>

          <svg
            viewBox="0 0 140 140"
            className="animate-md-spin-reverse absolute inset-4 h-[calc(100%-32px)] w-[calc(100%-32px)]"
            aria-hidden="true"
          >
            <circle
              cx="70"
              cy="70"
              r="52"
              fill="none"
              stroke="var(--md-accent-secondary)"
              strokeWidth="2.2"
              strokeDasharray="34 46 14 46"
              strokeLinecap="round"
            />
          </svg>

          <div className="animate-md-pulse-soft relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#263247] bg-[#151D2E] shadow-xl">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path
                d="M6 23V9L16 17.5L26 9V23"
                stroke="var(--md-accent-primary)"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="16" cy="23.5" r="2.3" fill="var(--md-accent-secondary)" />
            </svg>
          </div>
        </div>

        {/* Wordmark + Decrypted Subtitle */}
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
          Multi<span className="text-[#38BDF8]">Decode</span>
        </h1>
        <p className="mt-2 font-mono text-[11px] tracking-[0.2em] text-[#38BDF8] sm:text-xs">
          {subtitle}
        </p>
        <p className="mt-2 text-xs text-[#94A3B8] sm:text-sm">
          กำลังเตรียมแพลตฟอร์มวิเคราะห์นิติวิทยาศาสตร์ดิจิทัลและถอดรหัสมัลติมีเดีย
        </p>

        {/* Progress Bar */}
        <div className="mt-7 w-full max-w-md">
          <div className="mb-2 flex items-center justify-between font-mono text-xs">
            <span className="text-[#94A3B8]">
              {progress >= 100 ? 'ระบบพร้อมเข้าใช้งาน' : 'กำลังเริ่มต้นโมดูลทั้งหมด...'}
            </span>
            <span className="font-bold tabular-nums text-[#38BDF8]">
              {String(progress).padStart(2, '0')}%
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#263247] bg-[#151D2E] p-0.5">
            <div
              className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#38BDF8] to-[#8B5CF6] transition-[width] duration-75"
              style={{ width: `${Math.max(4, progress)}%` }}
            >
              <span
                aria-hidden="true"
                className="animate-md-shimmer absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
              />
            </div>
          </div>
        </div>

        {/* 5-Module Boot Checklist */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {BOOT_MODULES.map((mod) => {
            const Icon = mod.icon
            const ready = progress >= mod.at
            return (
              <div
                key={mod.id}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all duration-200 ${
                  ready
                    ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]'
                    : 'border-[#263247] bg-[#151D2E]/80 text-[#64748B]'
                }`}
              >
                {ready ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{mod.label}</span>
              </div>
            )
          })}
        </div>

        {/* Security Assurance Pill */}
        <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#263247] bg-[#151D2E] px-3.5 py-1.5 text-[11px] text-[#94A3B8]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" />
          <span>Open-Source Forensics · ไม่ใช้ AI API ภายนอก · ไม่รันไฟล์ผู้ใช้งาน</span>
        </div>
      </div>

      {/* Bottom Scrolling Magic-Bytes Ribbon */}
      <div className="fixed inset-x-0 bottom-0 border-t border-[#263247] bg-[#111827]/90 py-2">
        <div className="animate-md-hex-marquee flex w-max whitespace-nowrap font-mono text-[10px] tracking-widest text-[#64748B]">
          <span className="pr-4">{HEX_RIBBON}</span>
          <span className="pr-4" aria-hidden="true">
            {HEX_RIBBON}
          </span>
        </div>
      </div>
    </div>
  )
}
