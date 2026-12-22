import { useTranslation } from 'react-i18next'
import type { RoomAvailability } from '../../api/types'
import { useLocale } from '../../i18n/useLocale'
import { formatTime } from '../../lib/dates'
import { getRoomStatus } from './roomStatus'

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
 * announcements all come from the browser. Unbookable types are `disabled` and
 * show the reason as visible text.
 */
export function RoomTypeList({ rooms, selectedId, now, onSelect, requested }: RoomTypeListProps) {
  const { t } = useTranslation()
  const locale = useLocale()

  function statusText(room: RoomAvailability, status: ReturnType<typeof getRoomStatus>, holding: number) {
    if (status === 'soldOut') return t('rooms.soldOut')
    if (status === 'checkInPassed') return t('rooms.checkInPassed')
    if (holding > 0) {
      return t('rooms.leftSelected', { count: room.remaining - holding, selected: holding })
    }
    return t('rooms.left', { count: room.remaining })
  }

  return (
    <fieldset>
      <legend className="mb-2 font-medium">{t('rooms.roomType')}</legend>
      <ul className="space-y-2">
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
                className={`flex items-start gap-3 rounded-md border p-3 ${
                  disabled
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500'
                    : 'cursor-pointer border-slate-400 bg-white has-checked:border-indigo-600 has-checked:bg-indigo-50'
                }`}
              >
                <input
                  id={inputId}
                  type="radio"
                  name="roomType"
                  className="mt-1 size-4"
                  value={room.roomTypeId}
                  checked={selectedId === room.roomTypeId}
                  disabled={disabled}
                  onChange={() => onSelect(room.roomTypeId)}
                />
                <span className="flex-1">
                  <span className="flex flex-wrap justify-between gap-x-4">
                    <span className="font-medium" lang="en">
                      {room.name}
                    </span>
                    <span>{t('rooms.pricePerNight', { price: room.pricePerNight })}</span>
                  </span>
                  <span className="block text-sm">
                    {t('rooms.checkIn', { time: formatTime(room.checkInAt, locale) })}
                  </span>
                  <span className={`block text-sm ${disabled ? 'font-medium text-red-800' : ''}`}>
                    {statusText(room, status, holding)}
                  </span>
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}
