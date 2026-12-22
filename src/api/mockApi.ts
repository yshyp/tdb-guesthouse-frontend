import { clock } from '../lib/clock'
import { mockApiConfig } from './config'
import { db, inventoryKey, type NightRoom } from './mockDb'
import {
  ApiError,
  type Booking,
  type BookingRequest,
  type GuestHouse,
  type RoomAvailability,
} from './types'

/**
 * Wraps a piece of "server" work in an unreliable network:
 *  1. wait a random 200-1500 ms (configurable),
 *  2. fail with a NETWORK error at `failureRate`,
 *  3. otherwise run the work. It runs only AFTER the delay, so state changes at
 *     the moment the "server" receives the request, like a real backend.
 * Work that throws an ApiError (e.g. NOT_ENOUGH_ROOMS) becomes a rejected Promise.
 */
interface NetworkOptions {
  signal?: AbortSignal
  /** Allow the "saved, but the reply was lost" failure (only for writes). */
  mayFailAfterCommit?: boolean
}

function simulateNetwork<T>(work: () => T, options: NetworkOptions = {}): Promise<T> {
  const { signal, mayFailAfterCommit } = options
  const { minDelayMs, maxDelayMs, failureRate, failAfterCommitRate } = mockApiConfig
  const delay = minDelayMs + Math.random() * (maxDelayMs - minDelayMs)

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      if (Math.random() < failureRate) {
        reject(new ApiError('NETWORK', 'The network request failed.'))
        return
      }
      try {
        const result = work()
        if (mayFailAfterCommit && Math.random() < failAfterCommitRate) {
          // The work above already changed the database; only the reply is lost.
          reject(new ApiError('NETWORK', 'The network request failed.'))
          return
        }
        resolve(result)
      } catch (error) {
        reject(error)
      }
    }, delay)

    // A cancelled request never reaches the "server": stop the timer and reject.
    function onAbort() {
      clearTimeout(timer)
      reject(signal?.reason)
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function toAvailability(room: NightRoom): RoomAvailability {
  return {
    roomTypeId: room.roomTypeId,
    name: room.name,
    pricePerNight: room.pricePerNight,
    remaining: room.remaining,
    checkInAt: room.checkInAt,
  }
}

function requireGuestHouse(id: string): GuestHouse {
  const guestHouse = db.guestHouses.find((g) => g.id === id)
  if (!guestHouse) throw new ApiError('NOT_FOUND', `Unknown guest house "${id}".`)
  return guestHouse
}

export function getGuestHouses(): Promise<GuestHouse[]> {
  return simulateNetwork(() => db.guestHouses.map((g) => ({ ...g })))
}

/** Room types for one night. An unknown night (outside the seven seeded) is empty. */
export function getRooms(
  guestHouseId: string,
  date: string,
  signal?: AbortSignal,
): Promise<RoomAvailability[]> {
  return simulateNetwork(() => {
    requireGuestHouse(guestHouseId)
    return (db.inventory.get(inventoryKey(guestHouseId, date)) ?? []).map(toAvailability)
  }, { signal })
}

export function createBooking(request: BookingRequest): Promise<Booking> {
  return simulateNetwork(
    () => {
    // Same key again = a retry of a booking we already saved: return it, do not book twice.
    const existing = db.idempotency.get(request.idempotencyKey)
    if (existing) {
      // A key identifies ONE booking. Reusing it for different details is a client bug.
      const sameRequest =
        existing.guestHouseId === request.guestHouseId &&
        existing.date === request.date &&
        existing.roomTypeId === request.roomTypeId &&
        existing.phone === request.phone &&
        existing.rooms === request.rooms
      if (!sameRequest) {
        throw new ApiError('INVALID_REQUEST', 'This idempotency key was already used for a different booking.')
      }
      return { ...existing }
    }

    const guestHouse = requireGuestHouse(request.guestHouseId)
    const room = db.inventory
      .get(inventoryKey(request.guestHouseId, request.date))
      ?.find((r) => r.roomTypeId === request.roomTypeId)
    if (!room) throw new ApiError('NOT_FOUND', 'That room type is not available on this night.')

    if (!Number.isInteger(request.rooms) || request.rooms < 1) {
      throw new ApiError('INVALID_REQUEST', 'Number of rooms must be a whole number of at least 1.')
    }

    const now = clock.now()
    if (new Date(room.checkInAt) <= now) {
      throw new ApiError('CHECKIN_PASSED', 'Check-in time for this night has already passed.')
    }
    // The check and the decrement happen in one synchronous block, so two
    // requests can never both take the last room.
    if (request.rooms > room.remaining) {
      throw new ApiError('NOT_ENOUGH_ROOMS', `Only ${room.remaining} room(s) left.`)
    }

    room.remaining -= request.rooms
    db.bookingCounter += 1
    const booking: Booking = {
      id: `BK-${String(db.bookingCounter).padStart(4, '0')}`,
      guestHouseId: guestHouse.id,
      guestHouseName: guestHouse.name,
      date: request.date,
      roomTypeId: room.roomTypeId,
      roomTypeName: room.name,
      name: request.name,
      phone: request.phone,
      rooms: request.rooms,
      status: 'confirmed',
      checkInAt: room.checkInAt,
      createdAt: now.toISOString(),
    }
    db.bookings.push(booking)
    db.idempotency.set(request.idempotencyKey, booking)
    return { ...booking }
    },
    { mayFailAfterCommit: true },
  )
}

export function getBookings(phone: string): Promise<Booking[]> {
  return simulateNetwork(() =>
    db.bookings
      .filter((b) => b.phone === phone)
      .map((b) => ({ ...b }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  )
}

export function cancelBooking(bookingId: string): Promise<Booking> {
  return simulateNetwork(() => {
    const booking = db.bookings.find((b) => b.id === bookingId)
    if (!booking) throw new ApiError('NOT_FOUND', 'Booking not found.')
    if (booking.status === 'cancelled') return { ...booking }
    if (new Date(booking.checkInAt) <= clock.now()) {
      throw new ApiError('CHECKIN_PASSED', 'Check-in time has passed; this booking can no longer be cancelled.')
    }

    // Give the rooms back, so inventory and bookings stay consistent.
    const room = db.inventory
      .get(inventoryKey(booking.guestHouseId, booking.date))
      ?.find((r) => r.roomTypeId === booking.roomTypeId)
    if (room) room.remaining += booking.rooms
    booking.status = 'cancelled'
    return { ...booking }
  })
}
