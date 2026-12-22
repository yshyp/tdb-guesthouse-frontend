import type { LocalizedText } from '../api/types'

export type TextLanguage = 'en' | 'ml'

export interface PickedText {
  value: string
  /** The language of `value`, for the element's `lang` attribute. */
  lang: TextLanguage
}

/**
 * Picks the server text for a language ('ml', 'ml-IN', 'en'...). Falls back to
 * English when the Malayalam text is missing, and says so through `lang`, so a
 * screen reader still reads it with the right voice.
 */
export function pickText(text: LocalizedText, language: string): PickedText {
  if (language.startsWith('ml') && text.ml.trim() !== '') return { value: text.ml, lang: 'ml' }
  return { value: text.en, lang: 'en' }
}
