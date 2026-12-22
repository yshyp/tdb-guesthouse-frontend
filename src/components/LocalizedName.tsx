import type { LocalizedText } from '../api/types'
import { usePickText } from '../i18n/useLocale'

/** A server-provided name in the current language, marked with its real language. */
export function LocalizedName({ text }: { text: LocalizedText }) {
  const { value, lang } = usePickText()(text)
  return <span lang={lang}>{value}</span>
}
