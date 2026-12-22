import { CloudMoon, X } from 'lucide-react'

export function RenderWakeNotice({ onDismiss }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-md-fade-up mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#38BDF8]/30 bg-[#151D2E] px-4 py-2.5 text-xs text-[#94A3B8]"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <CloudMoon className="h-4 w-4 shrink-0 text-[#38BDF8]" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-[#F8FAFC]">
            หมายเหตุการใช้งาน (Render Free):
          </strong>{' '}
          หากเข้าใช้งานแล้วเชื่อม API ไม่ได้ เนื่องจากเซิร์ฟเวอร์บน Render จะหลับอัตโนมัติเมื่อไม่มีคนใช้งาน กรุณารอสักครู่ (~30–50 วินาที) แล้วกดปุ่ม{' '}
          <strong className="font-semibold text-[#F8FAFC]">เชื่อมต่อใหม่</strong>{' '}
          หรือกดที่สถานะ API มุมขวาบน
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="ปิดป้ายแจ้งเตือน"
        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-[#1B253A] hover:text-[#F8FAFC]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
