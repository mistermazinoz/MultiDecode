import { Copy } from 'lucide-react'
import { Button } from './Button'

export function HexViewer({
  rows = [],
  truncated = false,
  onCopyAll,
  maxHeightClass = 'max-h-80',
}) {
  if (!rows || rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[#263247] bg-[#0B0F19] px-4 py-8 text-center text-xs text-[#94A3B8]">
        ไม่มีข้อมูลเลขฐานสิบหก (Hex) สำหรับแสดงผล
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border border-[#263247] bg-[#0B0F19]">
      <div className="flex items-center justify-between border-b border-[#263247] bg-[#111827] px-3.5 py-2">
        <span className="font-mono text-[11px] text-[#94A3B8]">
          ตำแหน่ง (OFFSET) · เลขฐานสิบหก (16 ไบต์/แถว) · ASCII
          {truncated ? ' · แสดงตัวอย่างส่วนต้น' : ''}
        </span>
        {onCopyAll && (
          <Button variant="ghost" size="sm" onClick={onCopyAll}>
            <Copy className="h-3.5 w-3.5" />
            คัดลอก Hex
          </Button>
        )}
      </div>
      <div className={`overflow-auto ${maxHeightClass}`}>
        <table className="w-full min-w-[640px] border-collapse font-mono text-[11px]">
          <thead className="sticky top-0 bg-[#111827] text-left text-[#64748B]">
            <tr className="border-b border-[#263247]">
              <th className="w-24 px-3.5 py-2 font-medium">Offset</th>
              <th className="px-3 py-2 font-medium">Hexadecimal</th>
              <th className="w-44 px-3.5 py-2 font-medium">ASCII</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#151D2E]">
            {rows.map((row) => (
              <tr key={row.offset} className="hover:bg-[#151D2E]/80">
                <td className="px-3.5 py-1.5 text-[#64748B]">{row.offset}</td>
                <td className="px-3 py-1.5 tracking-wider text-[#38BDF8]">
                  {row.hex}
                </td>
                <td className="px-3.5 py-1.5 text-[#F8FAFC]">{row.ascii}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
