import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityIcon } from '../components/icons'
import { TEXT_SIZES, type TextSize } from './displaySettings'
import { useDisplaySettings } from './useDisplaySettings'

const SAMPLE_SIZE: Record<TextSize, string> = { normal: 'text-sm', large: 'text-base', largest: 'text-lg' }

/**
 * A disclosure button that opens the display settings. Escape, a click outside, or
 * keyboard focus moving outside closes it; Escape returns focus to the button.
 * Settings apply immediately.
 */
export function DisplayMenu() {
  const { t } = useTranslation()
  const { settings, update, reset } = useDisplaySettings()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    function closeIfOutside(event: Event) {
      const target = event.target as Node
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpen(false)
    }
    // focusin: tabbing past the panel closes it, so it never covers the element
    // that now has focus (WCAG 2.2, 2.4.11 Focus Not Obscured).
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', closeIfOutside)
    document.addEventListener('focusin', closeIfOutside)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', closeIfOutside)
      document.removeEventListener('focusin', closeIfOutside)
    }
  }, [open])

  // Not `relative`: the panel is placed against the header's own edges, so it never
  // hangs off the screen wherever this button wraps to on a narrow phone.
  return (
    <div>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-800 shadow-xs hover:border-slate-400"
      >
        <AccessibilityIcon className="size-4 text-slate-600" />
        {t('display.button')}
      </button>
      {open && (
        <div
          ref={panel}
          id={`${id}-panel`}
          role="group"
          aria-labelledby={`${id}-title`}
          className="absolute right-4 z-20 mt-2 w-80 max-w-[calc(100%-2rem)] space-y-4 sm:right-6 sm:max-w-[calc(100%-3rem)] rounded-lg border border-slate-200 bg-white p-4 shadow-lg"
        >
          <h2 id={`${id}-title`} className="text-sm font-semibold text-slate-900">
            {t('display.title')}
          </h2>

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-slate-800">{t('display.textSize')}</legend>
            {/* Wraps instead of squeezing, so long Malayalam labels at large text never overlap. */}
            <div className="flex flex-wrap gap-1 rounded-md border border-slate-300 p-1">
              {TEXT_SIZES.map((size) => (
                <label
                  key={size}
                  className="flex flex-1 cursor-pointer flex-col items-center whitespace-nowrap rounded px-2 py-1.5 text-center text-xs font-medium text-slate-700 hover:bg-slate-50 has-checked:bg-brand-700 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-700"
                >
                  <input
                    type="radio"
                    name={`${id}-text-size`}
                    value={size}
                    checked={settings.textSize === size}
                    onChange={() => update({ textSize: size })}
                    className="sr-only"
                  />
                  <span aria-hidden="true" className={`font-semibold leading-tight ${SAMPLE_SIZE[size]}`}>
                    A
                  </span>
                  {t(`display.size.${size}`)}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex cursor-pointer items-start justify-between gap-3">
            <span>
              <span className="block text-sm font-medium text-slate-800">{t('display.highContrast')}</span>
              <span className="block text-xs text-slate-600">{t('display.highContrastHint')}</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={settings.highContrast}
              onChange={(e) => update({ highContrast: e.target.checked })}
              className="mt-0.5 size-5 shrink-0 accent-brand-700"
            />
          </label>

          <button
            type="button"
            onClick={reset}
            className="text-left text-sm font-medium text-brand-800 underline underline-offset-2 hover:text-brand-900"
          >
            {t('display.reset')}
          </button>
        </div>
      )}
    </div>
  )
}
