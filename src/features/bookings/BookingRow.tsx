import type { Booking } from '../../api/types'
import { formatDateTime, formatNight } from '../../lib/dates'

interface BookingRowProps {
  booking: Booking
  now: Date
  onCancel: (booking: Booking) => void
}

export function BookingRow({ booking, now, onCancel }: BookingRowProps) {
  const cancelled = booking.status === 'cancelled'
  const checkInPassed = new Date(booking.checkInAt) <= now
  const checkIn = formatDateTime(booking.checkInAt)

  return (
    <li className="rounded-md border border-slate-300 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{booking.guestHouseName}</p>
          <p className="text-sm text-slate-700">
            {formatNight(booking.date)} · {booking.roomTypeName} · {booking.rooms}{' '}
            {booking.rooms === 1 ? 'room' : 'rooms'}
          </p>
          <p className="text-sm text-slate-700">Check-in: {checkIn}</p>
          <p className="text-xs text-slate-600">Booking {booking.id}</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            cancelled ? 'bg-slate-200 text-slate-800' : 'bg-green-100 text-green-900'
          }`}
        >
          {cancelled ? 'Cancelled' : 'Confirmed'}
        </span>
      </div>

      {!cancelled && !checkInPassed && (
        <button
          type="button"
          onClick={() => onCancel(booking)}
          className="mt-3 rounded-md border border-red-700 px-3 py-1.5 font-medium text-red-800 hover:bg-red-50"
        >
          Cancel booking
        </button>
      )}
      {!cancelled && checkInPassed && (
        <p className="mt-3 text-sm font-medium text-red-800">
          Cancellation closed: check-in time ({checkIn}) has passed.
        </p>
      )}
    </li>
  )
}
