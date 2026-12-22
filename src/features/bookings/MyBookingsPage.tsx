import { useState, type FormEvent } from 'react'
import { EmptyState, ErrorMessage, Spinner } from '../../components/Feedback'
import { clock } from '../../lib/clock'
import { getErrorMessage } from '../../lib/errors'
import { normalizePhone } from '../booking/validation'
import { BookingRow } from './BookingRow'
import { useBookings } from './queries'
import { useCancelBooking } from './useCancelBooking'

const PHONE_PATTERN = /^[6-9]\d{9}$/

export function MyBookingsPage() {
  const [phoneInput, setPhoneInput] = useState('')
  const [phone, setPhone] = useState<string | null>(null)
  const [phoneError, setPhoneError] = useState<string | null>(null)

  const bookingsQuery = useBookings(phone)
  const cancel = useCancelBooking(phone ?? '')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalized = normalizePhone(phoneInput)
    if (!PHONE_PATTERN.test(normalized)) {
      setPhoneError('Enter a valid 10-digit Indian mobile number, for example 9876543210.')
      return
    }
    setPhoneError(null)
    cancel.reset()
    setPhone(normalized)
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} noValidate className="space-y-2">
        <label htmlFor="lookup-phone" className="block font-medium">
          Mobile number used for booking
        </label>
        <div className="flex gap-2">
          <input
            id="lookup-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            aria-invalid={phoneError !== null}
            aria-describedby={phoneError ? 'lookup-phone-error' : undefined}
            className="w-full rounded-md border border-slate-400 bg-white px-3 py-2 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600"
          />
          <button
            type="submit"
            className="rounded-md bg-indigo-700 px-4 py-2 font-medium text-white hover:bg-indigo-800"
          >
            Find bookings
          </button>
        </div>
        {phoneError && (
          <p id="lookup-phone-error" className="text-sm font-medium text-red-800">
            {phoneError}
          </p>
        )}
      </form>

      {cancel.isError && <ErrorMessage message={getErrorMessage(cancel.error)} />}

      {bookingsQuery.isPending && phone !== null && <Spinner label="Loading your bookings…" />}
      {bookingsQuery.isError && (
        <ErrorMessage
          message={getErrorMessage(bookingsQuery.error)}
          onRetry={() => void bookingsQuery.refetch()}
        />
      )}
      {bookingsQuery.isSuccess && bookingsQuery.data.length === 0 && (
        <EmptyState title="No bookings found" hint="Check the number, or make a booking first." />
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
