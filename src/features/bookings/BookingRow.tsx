import { useTranslation } from 'react-i18next'
import type { Booking } from '../../api/types'
import { LocalizedName } from '../../components/LocalizedName'
import { ui } from '../../components/ui'
import { useLocale } from '../../i18n/useLocale'
import { formatDateTime, formatNight } from '../../lib/dates'
import { PassCard } from './PassCard'

interface BookingRowProps {
  booking: Booking
  now: Date
  onCancel: (booking: Booking) => void
}

const BADGE_STYLE = {
  confirmed: 'bg-emerald-100 text-emerald-900',
  cancelled: 'bg-slate-100 text-slate-700',
  checkedIn: 'bg-brand-100 text-brand-900',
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
    <li className={`${ui.panel} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">
            <LocalizedName text={booking.guestHouseName} />
          </p>
          <p className="mt-0.5 text-sm text-slate-700">
            {formatNight(booking.date, locale)} · <LocalizedName text={booking.roomTypeName} /> ·{' '}
            {t('bookings.rooms', { count: booking.rooms })}
          </p>
          <p className="text-sm text-slate-700">{t('rooms.checkIn', { time: checkIn })}</p>
          <p className="mt-1 text-xs text-slate-500">{t('bookings.id', { id: booking.id })}</p>
        </div>
        <span className={`${ui.badge} ${BADGE_STYLE[booking.status]}`}>
          {badgeText}
        </span>
      </div>

      {booking.status !== 'cancelled' && <PassCard booking={booking} />}

      {booking.status === 'checkedIn' && booking.checkedInAt && (
        <p className="mt-3 text-sm font-medium text-brand-800">
          {t('bookings.checkedInAt', { time: formatDateTime(booking.checkedInAt, locale) })}
        </p>
      )}
      {booking.status === 'confirmed' && !checkInPassed && (
        <button
          type="button"
          onClick={() => onCancel(booking)}
          className={`mt-4 ${ui.buttonDanger}`}
        >
          {t('bookings.cancel')}
        </button>
      )}
      {booking.status === 'confirmed' && checkInPassed && (
        <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{t('bookings.closed', { time: checkIn })}</p>
      )}
    </li>
  )
}
