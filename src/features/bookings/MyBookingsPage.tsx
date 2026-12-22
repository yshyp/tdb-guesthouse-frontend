import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { EmptyState, ErrorMessage, Spinner } from '../../components/Feedback'
import { clock } from '../../lib/clock'
import { getErrorMessage } from '../../lib/errors'
import { normalizePhone } from '../booking/validation'
import { BookingRow } from './BookingRow'
import { useBookings } from './queries'
import { useCancelBooking } from './useCancelBooking'

const PHONE_PATTERN = /^[6-9]\d{9}$/

export function MyBookingsPage() {
  const { t } = useTranslation()
  const [phoneInput, setPhoneInput] = useState('')
  const [phone, setPhone] = useState<string | null>(null)
  const [phoneError, setPhoneError] = useState(false)

  const bookingsQuery = useBookings(phone)
  const cancel = useCancelBooking(phone ?? '')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalized = normalizePhone(phoneInput)
    if (!PHONE_PATTERN.test(normalized)) {
      setPhoneError(true)
      document.getElementById('lookup-phone')?.focus()
      return
    }
    setPhoneError(false)
    cancel.reset()
    setPhone(normalized)
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">{t('bookings.heading')}</h2>
      <form onSubmit={handleSubmit} noValidate className="space-y-2">
        <label htmlFor="lookup-phone" className="block font-medium">
          {t('bookings.phoneLabel')}
        </label>
        <div className="flex gap-2">
          <input
            id="lookup-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            aria-invalid={phoneError}
            aria-describedby={phoneError ? 'lookup-phone-error' : undefined}
            className="w-full rounded-md border border-slate-400 bg-white px-3 py-2 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600"
          />
          <button
            type="submit"
            className="rounded-md bg-indigo-700 px-4 py-2 font-medium text-white hover:bg-indigo-800"
          >
            {t('bookings.find')}
          </button>
        </div>
        {phoneError && (
          <p id="lookup-phone-error" className="text-sm font-medium text-red-800">
            {t('booking.fieldErrors.phoneInvalid')}
          </p>
        )}
      </form>

      {/* Permanent live region: the error text is added to it when a cancel fails. */}
      <div role="alert">
        {cancel.isError && <ErrorMessage live={false} message={getErrorMessage(cancel.error)} />}
      </div>

      {bookingsQuery.isPending && phone !== null && <Spinner label={t('bookings.loading')} />}
      {bookingsQuery.isError && (
        <ErrorMessage
          message={getErrorMessage(bookingsQuery.error)}
          onRetry={() => void bookingsQuery.refetch()}
        />
      )}
      {bookingsQuery.isSuccess && bookingsQuery.data.length === 0 && (
        <EmptyState title={t('bookings.emptyTitle')} hint={t('bookings.emptyHint')} />
      )}
      {bookingsQuery.isSuccess && bookingsQuery.data.length > 0 && (
        <ul className="space-y-3">
          {bookingsQuery.data.map((booking) => (
            <BookingRow
              key={booking.id}
              booking={booking}
              now={clock.now()}
              onCancel={(b) => cancel.mutate(b)}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
