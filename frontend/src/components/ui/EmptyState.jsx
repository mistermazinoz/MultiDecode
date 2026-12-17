import { Inbox } from 'lucide-react'

export function EmptyState({
  icon,
  title = 'ยังไม่มีข้อมูล',
  description = 'อัปโหลดไฟล์หรือเริ่มการวิเคราะห์เพื่อแสดงผลลัพธ์ในส่วนนี้',
  action,
  compact = false,
}) {
  const Icon = icon || Inbox
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-[#263247] bg-[#111827]/50 text-center ${
        compact ? 'px-4 py-7' : 'px-6 py-12'
      }`}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#263247] bg-[#151D2E] text-[#94A3B8]">
        <Icon className="h-5 w-5" />
      </div>
      <p className="mt-3.5 text-sm font-medium text-[#F8FAFC]">{title}</p>
      {description && (
        <p className="mt-1 max-w-md text-xs leading-relaxed text-[#94A3B8]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
