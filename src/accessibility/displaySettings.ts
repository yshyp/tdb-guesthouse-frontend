/**
 * Display settings a devotee can change: text size and high contrast. They are kept
 * on the device and applied to <html>, so they work on every page and before React renders.
 */
export type TextSize = 'normal' | 'large' | 'largest'

export interface DisplaySettings {
  textSize: TextSize
  highContrast: boolean
}

export const TEXT_SIZES: readonly TextSize[] = ['normal', 'large', 'largest']

/** Root font size per setting. Tailwind sizes are in rem, so text, spacing and layout all scale together. */
const ROOT_FONT_SIZE: Record<TextSize, string> = { normal: '', large: '125%', largest: '150%' }

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = { textSize: 'normal', highContrast: false }

const STORAGE_KEY = 'display'

export function loadDisplaySettings(): DisplaySettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<DisplaySettings> | null
    return {
      textSize: TEXT_SIZES.includes(saved?.textSize as TextSize) ? (saved?.textSize as TextSize) : 'normal',
      highContrast: saved?.highContrast === true,
    }
  } catch {
    return DEFAULT_DISPLAY_SETTINGS
  }
}

export function applyDisplaySettings(settings: DisplaySettings): void {
  const root = document.documentElement
  root.style.fontSize = ROOT_FONT_SIZE[settings.textSize]
  if (settings.highContrast) root.dataset.contrast = 'high'
  else delete root.dataset.contrast
}

export function saveDisplaySettings(settings: DisplaySettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}
