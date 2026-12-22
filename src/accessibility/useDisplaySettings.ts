import { useState } from 'react'
import {
  applyDisplaySettings,
  DEFAULT_DISPLAY_SETTINGS,
  loadDisplaySettings,
  saveDisplaySettings,
  type DisplaySettings,
} from './displaySettings'

export function useDisplaySettings() {
  const [settings, setSettings] = useState<DisplaySettings>(loadDisplaySettings)

  function update(change: Partial<DisplaySettings>) {
    const next = { ...settings, ...change }
    applyDisplaySettings(next)
    saveDisplaySettings(next)
    setSettings(next)
  }

  return { settings, update, reset: () => update(DEFAULT_DISPLAY_SETTINGS) }
}
