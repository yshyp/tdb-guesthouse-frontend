import { useTranslation } from 'react-i18next'

/** Small shared components for the three non-happy states: loading, empty, error. */

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-4 text-slate-600">
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700"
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
      className="flex flex-wrap items-center gap-3 rounded-md border border-red-300 bg-red-50 p-3 text-red-900"
    >
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded border border-red-700 px-3 py-1 font-medium text-red-900 hover:bg-red-100"
        >
          {t('common.retry')}
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-md border border-dashed border-slate-300 p-6 text-center text-slate-600">
      <p className="font-medium text-slate-800">{title}</p>
      {hint && <p className="mt-1 text-sm">{hint}</p>}
    </div>
  )
}
