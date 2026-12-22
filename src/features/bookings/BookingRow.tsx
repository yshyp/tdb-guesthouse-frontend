import { useTranslation } from 'react-i18next'
import type { Booking } from '../../api/types'
import { useLocale } from '../../i18n/useLocale'
import { formatDateTime, formatNight } from '../../lib/dates'
import { PassCard } from './PassCard'

interface BookingRowProps {
  booking: Booking
  now: Date
  onCancel: (booking: Booking) => void
}

const BADGE_STYLE = {
  confirmed: 'bg-green-100 text-green-900',
  cancelled: 'bg-slate-200 text-slate-800',
  checkedIn: 'bg-indigo-100 text-indigo-900',
} as const

export function BookingRow({ booking, now, onCancel }: BookingRowProps) {
  const { t } = useTranslation()
  const locale = useLocale()
  const checkInPassed = new Date(booking.checkInAt) <= now
  const checkIn = formatDateTime(booking.checkInAt, locale)
  const badgeText = {
    confirmed: t('bookings.confirmedBadge'),
    cancelled: t('bookings.cancelledBadge'),
    checkedIn: t('bookings.checkedInBadge'),
  }[booking.status]

  return (
    <li className="rounded-md border border-slate-300 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium" lang="en">
            {booking.guestHouseName}
          </p>
          <p className="text-sm text-slate-700">
            {formatNight(booking.date, locale)} · <span lang="en">{booking.roomTypeName}</span> ·{' '}
            {t('bookings.rooms', { count: booking.rooms })}
          </p>
          <p className="text-sm text-slate-700">{t('rooms.checkIn', { time: checkIn })}</p>
          <p className="text-xs text-slate-600">{t('bookings.id', { id: booking.id })}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${BADGE_STYLE[booking.status]}`}>
          {badgeText}
        </span>
      </div>

      {booking.status !== 'cancelled' && <PassCard booking={booking} />}

      {booking.status === 'checkedIn' && booking.checkedInAt && (
        <p className="mt-3 text-sm font-medium text-indigo-900">
          {t('bookings.checkedInAt', { time: formatDateTime(booking.checkedInAt, locale) })}
        </p>
      )}
      {booking.status === 'confirmed' && !checkInPassed && (
        <button
          type="button"
          onClick={() => onCancel(booking)}
          className="mt-3 rounded-md border border-red-700 px-3 py-1.5 font-medium text-red-800 hover:bg-red-50"
        >
          {t('bookings.cancel')}
        </button>
      )}
      {booking.status === 'confirmed' && checkInPassed && (
        <p className="mt-3 text-sm font-medium text-red-800">{t('bookings.closed', { time: checkIn })}</p>
      )}
    </li>
  )
}
