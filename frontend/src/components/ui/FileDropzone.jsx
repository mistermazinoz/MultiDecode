import { useRef, useState } from 'react'
import { AlertCircle, FileCheck2, Trash2, UploadCloud } from 'lucide-react'
import { formatBytes, getFileExtension } from '../../utils/formatters'
import { Button } from './Button'

export function FileDropzone({
  title = 'ลากไฟล์มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์',
  subtitle = 'ระบบตรวจสอบชนิดและขนาดไฟล์ก่อนประมวลผล และจะไม่รันไฟล์ที่อัปโหลด',
  accept = '',
  allowedExtensions = [],
  maxSizeMb = 25,
  selectedFile = null,
  onFileSelect,
  onClear,
  disabled = false,
}) {
  const inputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const [validationError, setValidationError] = useState('')

  const maxBytes = maxSizeMb * 1024 * 1024

  const validateAndSelect = (file) => {
    setValidationError('')
    if (!file) return

    if (file.size === 0) {
      setValidationError('ไฟล์ที่เลือกว่างเปล่า (0 ไบต์)')
      return
    }

    if (file.size > maxBytes) {
      setValidationError(
        `ขนาดไฟล์เกินขีดจำกัดที่กำหนดไว้ ${maxSizeMb} MB (ไฟล์ที่เลือกมีขนาด ${formatBytes(file.size)})`,
      )
      return
    }

    if (allowedExtensions.length > 0) {
      const ext = getFileExtension(file.name)
      const normalized = allowedExtensions.map((e) => e.toLowerCase().replace(/^\./, ''))
      if (!ext || !normalized.includes(ext)) {
        setValidationError(
          `ไม่รองรับนามสกุลไฟล์ ".${ext || 'ไม่มีนามสกุล'}" รูปแบบที่รองรับ: ${normalized
            .map((e) => e.toUpperCase())
            .join(', ')}`,
        )
        return
      }
    }

    onFileSelect?.(file)
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    if (!disabled) setIsDragging(true)
  }

  const handleDragLeave = (event) => {
    event.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setIsDragging(false)
    if (disabled) return
    const dropped = event.dataTransfer?.files?.[0]
    if (dropped) validateAndSelect(dropped)
  }

  const handleChange = (event) => {
    const file = event.target.files?.[0]
    if (file) validateAndSelect(file)
    event.target.value = ''
  }

  const handleClear = () => {
    setValidationError('')
    onClear?.()
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !disabled && inputRef.current?.click()}
        role="button"
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        className={`surface-grid group relative flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 ${
          disabled
            ? 'cursor-not-allowed border-[#263247] bg-[#111827]/40 opacity-60'
            : isDragging
              ? 'border-[#38BDF8] bg-[#38BDF8]/8'
              : 'border-[#33435E] bg-[#111827]/70 hover:border-[#38BDF8]/60 hover:bg-[#111827]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleChange}
          disabled={disabled}
          className="hidden"
          aria-label={title}
        />
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl border transition-colors ${
            isDragging
              ? 'border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]'
              : 'border-[#263247] bg-[#151D2E] text-[#94A3B8] group-hover:border-[#38BDF8]/40 group-hover:text-[#38BDF8]'
          }`}
        >
          <UploadCloud className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-semibold text-[#F8FAFC]">{title}</p>
        <p className="mt-1 max-w-md text-xs text-[#94A3B8]">{subtitle}</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] text-[#64748B]">
          {allowedExtensions.length > 0 ? (
            <span className="rounded border border-[#263247] bg-[#0B0F19] px-2 py-0.5 text-[#94A3B8]">
              {allowedExtensions.map((e) => e.toUpperCase()).join(' · ')}
            </span>
          ) : (
            <span className="rounded border border-[#263247] bg-[#0B0F19] px-2 py-0.5 text-[#94A3B8]">
              รองรับไฟล์ไบนารีทุกประเภท
            </span>
          )}
          <span className="rounded border border-[#263247] bg-[#0B0F19] px-2 py-0.5 text-[#94A3B8]">
            สูงสุด {maxSizeMb} MB
          </span>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
          <span>{validationError}</span>
        </div>
      )}

      {selectedFile && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#263247] bg-[#111827] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/10 text-[#22C55E]">
              <FileCheck2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-medium text-[#F8FAFC]">
                {selectedFile.name}
              </p>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                {formatBytes(selectedFile.size)} ·{' '}
                {selectedFile.type || 'application/octet-stream'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              เปลี่ยนไฟล์
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClear}
              aria-label="ลบไฟล์ที่เลือก"
            >
              <Trash2 className="h-3.5 w-3.5 text-[#EF4444]" />
              ล้าง
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
