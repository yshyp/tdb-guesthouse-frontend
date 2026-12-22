import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorMessage, Spinner } from '../../components/Feedback'
import { clock } from '../../lib/clock'
import { getErrorMessage } from '../../lib/errors'
import { isValidPassCode, normalizePassCode } from '../../lib/passCode'
import { BookingRow } from './BookingRow'
import { useBooking, type PassCredentials } from './queries'
import { useCancelBooking } from './useCancelBooking'

const inputClass =
  'w-full rounded-md border border-slate-400 bg-white px-3 py-2 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600'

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
      <h2 className="text-xl font-semibold">{t('bookings.heading')}</h2>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="text-sm text-slate-700">{t('bookings.lookupHint')}</p>
        <div>
          <label htmlFor="lookup-code" className="mb-1 block font-medium">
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
            className={`${inputClass} font-mono uppercase tracking-widest`}
          />
          <p id="lookup-code-hint" className="mt-1 text-sm text-slate-600">
            {t('bookings.codeHint')}
          </p>
          {errors.code && (
            <p id="lookup-code-error" className="mt-1 text-sm font-medium text-red-800">
              {t('bookings.codeInvalid')}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="lookup-last4" className="mb-1 block font-medium">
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
            className={`${inputClass} w-32`}
          />
          {errors.last4 && (
            <p id="lookup-last4-error" className="mt-1 text-sm font-medium text-red-800">
              {t('bookings.last4Invalid')}
            </p>
          )}
        </div>
        <button
          type="submit"
          className="rounded-md bg-indigo-700 px-4 py-2 font-medium text-white hover:bg-indigo-800"
        >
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
        <ul>
          <BookingRow booking={bookingQuery.data} now={clock.now()} onCancel={(b) => cancel.mutate(b)} />
        </ul>
      )}
    </div>
  )
}
