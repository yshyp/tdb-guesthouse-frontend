import { useTranslation } from 'react-i18next'
import type { RoomAvailability } from '../../api/types'
import { AlertIcon, BedIcon, ClockIcon } from '../../components/icons'
import { LocalizedName } from '../../components/LocalizedName'
import { useLocale } from '../../i18n/useLocale'
import { formatTime } from '../../lib/dates'
import { formatINR } from '../../lib/money'
import { getRoomStatus, type RoomStatus } from './roomStatus'

interface RoomTypeListProps {
  rooms: RoomAvailability[]
  selectedId: string | null
  now: Date
  onSelect: (roomTypeId: string) => void
  /** Rooms the form is asking for on the selected type; shown as already taken. */
  requested?: { roomTypeId: string; rooms: number } | null
}

/**
 * A native radio group inside a fieldset: arrow keys, focus and screen reader
 * announcements all come from the browser. Each option is a full-width row, so the
 * whole row is the click target. Unbookable types are `disabled` and show the reason
 * as visible text, not only as a colour.
 */
export function RoomTypeList({ rooms, selectedId, now, onSelect, requested }: RoomTypeListProps) {
  const { t } = useTranslation()
  const locale = useLocale()

  function availabilityText(room: RoomAvailability, holding: number) {
    if (holding > 0) return t('rooms.leftSelected', { count: room.remaining - holding, selected: holding })
    return t('rooms.left', { count: room.remaining })
  }

  function unavailableText(status: RoomStatus) {
    return status === 'soldOut' ? t('rooms.soldOut') : t('rooms.checkInPassed')
  }

  return (
    <fieldset>
      <legend className="mb-3 text-base font-semibold text-slate-900">{t('rooms.roomType')}</legend>
      <ul className="space-y-2.5">
        {rooms.map((room) => {
          const status = getRoomStatus(room, now)
          const disabled = status !== 'available'
          const holding =
            requested?.roomTypeId === room.roomTypeId ? Math.min(requested.rooms, room.remaining) : 0
          const inputId = `room-${room.roomTypeId}`
          return (
            <li key={room.roomTypeId}>
              <label
                htmlFor={inputId}
                className={`flex items-start gap-3 rounded-lg border p-4 ${
                  disabled
                    ? 'cursor-not-allowed border-slate-200 bg-slate-50'
                    : 'cursor-pointer border-slate-300 bg-white hover:border-brand-300 has-checked:border-brand-600 has-checked:bg-brand-50 has-checked:ring-1 has-checked:ring-brand-600'
                }`}
              >
                <input
                  id={inputId}
                  type="radio"
                  name="roomType"
                  className="mt-0.5 size-4 accent-brand-700 disabled:opacity-50"
                  value={room.roomTypeId}
                  checked={selectedId === room.roomTypeId}
                  disabled={disabled}
                  onChange={() => onSelect(room.roomTypeId)}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span className={`font-semibold ${disabled ? 'text-slate-500' : 'text-slate-900'}`}>
                      <LocalizedName text={room.name} />
                    </span>
                    <span className={`text-sm font-semibold tabular-nums ${disabled ? 'text-slate-500' : 'text-slate-900'}`}>
                      {t('rooms.pricePerNight', { price: formatINR(room.pricePerNight) })}
                    </span>
                  </span>
                  <span className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <ClockIcon className="size-4 text-slate-400" />
                      {t('rooms.checkIn', { time: formatTime(room.checkInAt, locale) })}
                    </span>
                    {!disabled && (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
                        <BedIcon className="size-4" />
                        <span>{availabilityText(room, holding)}</span>
                      </span>
                    )}
                  </span>
                  {disabled && (
                    <span className="mt-2.5 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      <AlertIcon className="mt-0.5 size-4 text-amber-700" />
                      <span>{unavailableText(status)}</span>
                    </span>
                  )}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}
