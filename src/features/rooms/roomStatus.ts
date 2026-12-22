import type { RoomAvailability } from '../../api/types'

export type RoomStatus = 'available' | 'soldOut' | 'checkInPassed'

/** Why (or whether) a room type can be booked right now. */
export function getRoomStatus(room: RoomAvailability, now: Date): RoomStatus {
  if (new Date(room.checkInAt) <= now) return 'checkInPassed'
  if (room.remaining <= 0) return 'soldOut'
  return 'available'
}
