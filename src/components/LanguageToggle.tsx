import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { changeLanguage } from '@/i18n'

export function LanguageToggle() {
  const { t, i18n } = useTranslation()
  const isChinese = i18n.resolvedLanguage === 'zh-CN'
  const next = isChinese ? 'en' : 'zh-CN'
  const label = isChinese ? t('app.chinese') : 'EN'

  return (
    <button
      type="button"
      onClick={() => void changeLanguage(next)}
      title={t('app.switchLanguage')}
      aria-label={t('app.switchLanguage')}
      className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-muted hover:bg-hover hover:text-fg"
    >
      <Languages className="h-3.5 w-3.5" />
      {label}
    </button>
  )
}
