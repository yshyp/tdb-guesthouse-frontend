import { useTranslation } from 'react-i18next'
import { AlertIcon } from './icons'
import { ui } from './ui'

/** Small shared components for the three non-happy states: loading, empty, error. */

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center gap-2.5 py-6 text-sm text-slate-600">
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-slate-200 border-t-brand-700"
      />
      <span>{label}</span>
    </div>
  )
}

interface ErrorMessageProps {
  message: string
  onRetry?: () => void
  /**
   * true (default): announce this message itself with role="alert".
   * false: the caller already wraps it in a permanent live region.
   */
  live?: boolean
}

export function ErrorMessage({ message, onRetry, live = true }: ErrorMessageProps) {
  const { t } = useTranslation()
  return (
    <div
      role={live ? 'alert' : undefined}
      className="flex flex-wrap items-start gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
    >
      <AlertIcon className="mt-0.5 size-4" />
      <span className="min-w-0 flex-1">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className={ui.buttonDanger}>
          {t('common.retry')}
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center">
      <p className="font-medium text-slate-800">{title}</p>
      {hint && <p className="mt-1 text-sm text-slate-600">{hint}</p>}
    </div>
  )
}
