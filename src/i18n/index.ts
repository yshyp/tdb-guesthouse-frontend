import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'
import ml from './ml.json'

export const LANGUAGES = [
  { code: 'en', label: 'English', locale: 'en-IN' },
  { code: 'ml', label: 'മലയാളം', locale: 'ml-IN' },
] as const

const STORAGE_KEY = 'language'

function savedLanguage(): string {
  const saved = localStorage.getItem(STORAGE_KEY)
  return LANGUAGES.some((l) => l.code === saved) ? (saved as string) : 'en'
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ml: { translation: ml } },
  lng: savedLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes
  react: { useSuspense: false },
})

// Keep the page's lang attribute (screen readers pick a voice from it) and storage in step.
function applyLanguage(code: string) {
  document.documentElement.lang = code
  localStorage.setItem(STORAGE_KEY, code)
}
applyLanguage(i18n.language)
i18n.on('languageChanged', applyLanguage)

export default i18n
