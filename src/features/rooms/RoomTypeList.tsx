import type { RoomAvailability } from '../../api/types'
import { formatTime } from '../../lib/dates'
import { getRoomStatus, type RoomStatus } from './roomStatus'

const STATUS_TEXT: Record<RoomStatus, (room: RoomAvailability) => string> = {
  available: (room) => `${room.remaining} ${room.remaining === 1 ? 'room' : 'rooms'} left`,
  soldOut: () => 'Fully booked',
  checkInPassed: () => 'Check-in time has passed. This night can no longer be booked.',
}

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
  return (
    <fieldset>
      <legend className="mb-2 font-medium">Room type</legend>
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
                    <span className="font-medium">{room.name}</span>
                    <span>₹{room.pricePerNight} / night</span>
                  </span>
                  <span className="block text-sm">Check-in: {formatTime(room.checkInAt)}</span>
                  <span className={`block text-sm ${disabled ? 'font-medium text-red-800' : ''}`}>
                    {status === 'available' && holding > 0
                      ? `${room.remaining - holding} ${room.remaining - holding === 1 ? 'room' : 'rooms'} left (${holding} selected by you)`
                      : STATUS_TEXT[status](room)}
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
