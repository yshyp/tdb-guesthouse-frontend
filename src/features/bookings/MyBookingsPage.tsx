import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorMessage, Spinner } from '../../components/Feedback'
import { ui } from '../../components/ui'
import { clock } from '../../lib/clock'
import { getErrorMessage } from '../../lib/errors'
import { isValidPassCode, normalizePassCode } from '../../lib/passCode'
import { BookingRow } from './BookingRow'
import { useBooking, type PassCredentials } from './queries'
import { useCancelBooking } from './useCancelBooking'

export function MyBookingsPage() {
  const { t } = useTranslation()
  const [codeInput, setCodeInput] = useState('')
  const [last4Input, setLast4Input] = useState('')
  const [credentials, setCredentials] = useState<PassCredentials | null>(null)
  const [errors, setErrors] = useState<{ code?: boolean; last4?: boolean }>({})

  const bookingQuery = useBooking(credentials)
  const cancel = useCancelBooking(credentials)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const passCode = normalizePassCode(codeInput)
    const phoneLast4 = last4Input.trim()
    const found = { code: !isValidPassCode(passCode), last4: !/^\d{4}$/.test(phoneLast4) }
    setErrors(found)
    if (found.code || found.last4) {
      document.getElementById(found.code ? 'lookup-code' : 'lookup-last4')?.focus()
      return
    }
    cancel.reset()
    setCredentials({ passCode, phoneLast4 })
  }

  return (
    <div className="space-y-6">
      <h2 className={ui.pageTitle}>{t('bookings.heading')}</h2>
      <form onSubmit={handleSubmit} noValidate className={`${ui.panel} max-w-2xl space-y-4 p-4 sm:p-5`}>
        <p className="text-sm text-slate-600">{t('bookings.lookupHint')}</p>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_17rem]">
        <div>
          <label htmlFor="lookup-code" className={ui.label}>
            {t('bookings.codeLabel')}
          </label>
          <input
            id="lookup-code"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            aria-invalid={errors.code === true}
            aria-describedby={errors.code ? 'lookup-code-hint lookup-code-error' : 'lookup-code-hint'}
            className={`${ui.input} font-mono uppercase tracking-widest`}
          />
          <p id="lookup-code-hint" className={ui.hint}>
            {t('bookings.codeHint')}
          </p>
          {errors.code && (
            <p id="lookup-code-error" className={ui.error}>
              {t('bookings.codeInvalid')}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="lookup-last4" className={ui.label}>
            {t('bookings.last4Label')}
          </label>
          <input
            id="lookup-last4"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={last4Input}
            onChange={(e) => setLast4Input(e.target.value.replace(/\D/g, ''))}
            aria-invalid={errors.last4 === true}
            aria-describedby={errors.last4 ? 'lookup-last4-error' : undefined}
            className={`${ui.input} tabular-nums tracking-widest`}
          />
          {errors.last4 && (
            <p id="lookup-last4-error" className={ui.error}>
              {t('bookings.last4Invalid')}
            </p>
          )}
        </div>
        </div>
        <button type="submit" className={ui.buttonPrimary}>
          {t('bookings.find')}
        </button>
      </form>

      {/* Permanent live region: the error text is added to it when a cancel fails. */}
      <div role="alert">
        {cancel.isError && <ErrorMessage live={false} message={getErrorMessage(cancel.error)} />}
      </div>

      {bookingQuery.isPending && credentials !== null && <Spinner label={t('bookings.loading')} />}
      {bookingQuery.isError && (
        <ErrorMessage
          message={getErrorMessage(bookingQuery.error)}
          onRetry={() => void bookingQuery.refetch()}
        />
      )}
      {bookingQuery.isSuccess && (
        <ul className="max-w-2xl">
          <BookingRow booking={bookingQuery.data} now={clock.now()} onCancel={(b) => cancel.mutate(b)} />
        </ul>
      )}
    </div>
  )
}
