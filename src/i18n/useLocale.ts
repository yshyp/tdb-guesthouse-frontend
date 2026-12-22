import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '.'

/** The Intl locale for the current language: 'en-IN' or 'ml-IN'. Dates stay in IST either way. */
export function useLocale(): string {
  const { i18n } = useTranslation()
  return LANGUAGES.find((l) => l.code === i18n.language)?.locale ?? 'en-IN'
}
