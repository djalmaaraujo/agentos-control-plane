import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy, Download } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TIME_RANGES, type TimeRangeKey } from '@/lib/timeRange'

// Copy text to the clipboard, falling back to execCommand when the async
// Clipboard API is unavailable (insecure context, e.g. plain-http access).
async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

// A labelled code block with a copy-to-clipboard button.
export function CopyBlock({ label, value }: { label: string; value: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="label">{label}</span>
        <button
          onClick={async () => {
            if (await copyToClipboard(value)) {
              setCopied(true)
              setTimeout(() => setCopied(false), 1200)
            }
          }}
          className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-faint hover:text-fg"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {t('common.copy')}
        </button>
      </div>
      <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-inset p-3 font-mono text-[11px] leading-relaxed text-muted">
        {value}
      </pre>
    </div>
  )
}

// A compact Database / Table / … metadata strip used under page headers.
export function DbTableHeader({
  items
}: {
  items: { label: string; value?: ReactNode }[]
}) {
  return (
    <div className="flex items-center gap-8 text-[12px]">
      {items.map((it) => (
        <div key={it.label}>
          <div className="label">{it.label}</div>
          <div className="font-mono text-muted">{it.value ?? '—'}</div>
        </div>
      ))}
    </div>
  )
}

// Export button with a CSV / JSON menu. Pass whichever formats apply.
export function ExportMenu({
  onCsv,
  onJson
}: {
  onCsv?: () => void
  onJson?: () => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-muted hover:bg-hover hover:text-fg"
      >
        <Download className="h-3.5 w-3.5" />
        {t('common.export')}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1 w-32 rounded-md border border-border bg-panel p-1 shadow-xl">
          {onCsv && (
            <button
              onClick={() => {
                onCsv()
                setOpen(false)
              }}
              className="block w-full rounded px-2 py-1.5 text-left text-[12px] text-muted hover:bg-hover hover:text-fg"
            >
              {t('common.exportCsv')}
            </button>
          )}
          {onJson && (
            <button
              onClick={() => {
                onJson()
                setOpen(false)
              }}
              className="block w-full rounded px-2 py-1.5 text-left text-[12px] text-muted hover:bg-hover hover:text-fg"
            >
              {t('common.exportJson')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function TimeRange({
  value,
  onChange
}: {
  value: TimeRangeKey
  onChange: (k: TimeRangeKey) => void
}) {
  const { t } = useTranslation()
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as TimeRangeKey)}
      className="rounded-md border border-border bg-panel px-3 py-1.5 text-[12px] text-muted outline-none hover:bg-hover"
    >
      {TIME_RANGES.map((r) => (
        <option key={r.key} value={r.key}>
          {t(r.labelKey)}
        </option>
      ))}
    </select>
  )
}

// Big centered empty state with a primary action, for Studio-style pages.
export function PageEmpty({
  icon,
  title,
  subtitle,
  action
}: {
  icon?: ReactNode
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-8 py-24 text-center">
      {icon && <div className="mb-4">{icon}</div>}
      <h2 className="text-lg font-semibold text-fg">{title}</h2>
      {subtitle && <p className="mt-1 max-w-md text-sm text-muted">{subtitle}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

// A responsive card grid, reused by Home and Studio.
export function CardGrid({ children }: { children: ReactNode }) {
  return (
    <div className={cn('grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3')}>
      {children}
    </div>
  )
}
