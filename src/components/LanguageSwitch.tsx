import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '../i18n'
import { GlobeIcon } from './icons'

export function LanguageSwitch() {
  const { t, i18n } = useTranslation()
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <GlobeIcon className="size-4 text-slate-500" />
      <label htmlFor="language" className="text-sm font-medium text-slate-700">
        {t('lang.label')}
      </label>
      <select
        id="language"
        value={i18n.language}
        onChange={(e) => void i18n.changeLanguage(e.target.value)}
        className="rounded-md border border-slate-300 bg-white py-1.5 pr-8 pl-2.5 text-sm text-slate-900 shadow-xs hover:border-slate-400"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </div>
  )
}
