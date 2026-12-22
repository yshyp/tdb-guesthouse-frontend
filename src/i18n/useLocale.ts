import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '.'
import type { LocalizedText } from '../api/types'
import { pickText, type PickedText } from '../lib/localized'

/** The Intl locale for the current language: 'en-IN' or 'ml-IN'. Dates stay in IST either way. */
export function useLocale(): string {
  const { i18n } = useTranslation()
  return LANGUAGES.find((l) => l.code === i18n.language)?.locale ?? 'en-IN'
}

/** Returns a function that picks server text (names) in the current language. */
export function usePickText(): (text: LocalizedText) => PickedText {
  const { i18n } = useTranslation()
  return (text) => pickText(text, i18n.language)
}
