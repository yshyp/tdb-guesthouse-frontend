import i18n from '../i18n'
import { clock } from '../lib/clock'
import { toISTDateString } from '../lib/dates'
import { generatePassCode, normalizePassCode } from '../lib/passCode'
import { buildPassSvg, svgDataUrl } from '../lib/passImage'
import { DEMO_STAFF_PIN, mockApiConfig } from './config'
import { db, inventoryKey, type NightRoom } from './mockDb'
import {
  ApiError,
  type Booking,
  type BookingRequest,
  type GuestHouse,
  type OutboxMessage,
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

/**
 * Sends the pass the way a real backend would: an SMS with the code, and, when an
 * email was given, an email with the pass picture attached. Here "sending" only
 * records the message in `db.outbox`; a real system needs a server and an email/SMS provider.
 */
function deliverPass(booking: Booking, now: Date): void {
  const t = i18n.getFixedT('en')
  const sentAt = now.toISOString()
  db.outbox.push({
    id: `MSG-${db.outbox.length + 1}`,
    channel: 'sms',
    to: `+91 ${booking.phone}`,
    subject: null,
    body: `Booking ${booking.id} confirmed. Your pass code is ${booking.passCode}. Show it at the guest house. Keep it safe: with the last 4 digits of this number it lets you view or cancel the booking.`,
    attachmentUrl: null,
    sentAt,
  })
  if (booking.email) {
    db.outbox.push({
      id: `MSG-${db.outbox.length + 1}`,
      channel: 'email',
      to: booking.email,
      subject: `Your booking pass ${booking.passCode}`,
      body: `Hello ${booking.name},\n\nYour booking ${booking.id} at ${booking.guestHouseName.en} is confirmed. Your pass is attached as a picture. Show the QR code, or tell the staff the code ${booking.passCode}, when you arrive.`,
      attachmentUrl: svgDataUrl(buildPassSvg(booking, 'en-IN', t)),
      sentAt,
    })
  }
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
        existing.email === (request.email?.trim() || null) &&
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
      email: request.email?.trim() || null,
      rooms: request.rooms,
      status: 'confirmed',
      passCode: uniquePassCode(),
      checkInAt: room.checkInAt,
      checkedInAt: null,
      createdAt: now.toISOString(),
    }
    db.bookings.push(booking)
    db.idempotency.set(request.idempotencyKey, booking)
    deliverPass(booking, now)
    return { ...booking }
    },
    { mayFailAfterCommit: true },
  )
}

const MAX_FAILED_ATTEMPTS = 5
const LOCK_MS = 30_000
const STAFF_SESSION_MS = 30 * 60_000

function uniquePassCode(): string {
  let code = generatePassCode()
  while (db.bookings.some((b) => b.passCode === code)) code = generatePassCode()
  return code
}

/**
 * After too many wrong guesses at ONE target (a pass code, or the staff PIN) the
 * "server" refuses that target for a while, so it cannot be brute-forced. The lock is per
 * target, so one person guessing cannot lock everybody else out.
 */
const STAFF_TARGET = 'staff'

function assertNotLocked(target: string): void {
  if ((db.lockedUntil.get(target) ?? 0) > clock.now().getTime()) {
    throw new ApiError('RATE_LIMITED', 'Too many wrong attempts. Please wait a little and try again.')
  }
}

function recordFailure(target: string): void {
  const attempts = (db.failedAttempts.get(target) ?? 0) + 1
  if (attempts >= MAX_FAILED_ATTEMPTS) {
    db.failedAttempts.delete(target)
    db.lockedUntil.set(target, clock.now().getTime() + LOCK_MS)
  } else {
    db.failedAttempts.set(target, attempts)
  }
}

/**
 * The pass code plus the last 4 digits of the phone are the devotee's credential:
 * the code alone (for example seen on a shared screen) is not enough. One message
 * for both mistakes, so an attacker learns nothing about which part was right.
 */
function findOwnBooking(passCode: string, phoneLast4: string): Booking {
  const code = normalizePassCode(passCode)
  assertNotLocked(code)
  const booking = db.bookings.find((b) => b.passCode === code && b.phone.endsWith(phoneLast4) && phoneLast4.length === 4)
  if (!booking) {
    recordFailure(code)
    throw new ApiError('NOT_FOUND', 'No booking matches that code and number.')
  }
  db.failedAttempts.delete(code)
  return booking
}

export function lookupBooking(passCode: string, phoneLast4: string): Promise<Booking> {
  return simulateNetwork(() => ({ ...findOwnBooking(passCode, phoneLast4) }))
}

export function cancelBooking(passCode: string, phoneLast4: string): Promise<Booking> {
  return simulateNetwork(() => {
    const booking = findOwnBooking(passCode, phoneLast4)
    if (booking.status === 'cancelled') return { ...booking }
    if (booking.status === 'checkedIn') {
      throw new ApiError('INVALID_STATE', 'This booking is already checked in.')
    }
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

// ---- Staff side: sign in with a PIN, then look up and check in passes. ----

function requireStaff(token: string): void {
  const expiresAt = db.staffTokens.get(token)
  if (expiresAt === undefined || expiresAt <= clock.now().getTime()) {
    db.staffTokens.delete(token)
    throw new ApiError('UNAUTHORIZED', 'Please sign in again.')
  }
}

/** Returns a session token that expires after 30 minutes. */
export function staffSignIn(pin: string): Promise<string> {
  return simulateNetwork(() => {
    assertNotLocked(STAFF_TARGET)
    if (pin !== DEMO_STAFF_PIN) {
      recordFailure(STAFF_TARGET)
      throw new ApiError('UNAUTHORIZED', 'That PIN is not correct.')
    }
    db.failedAttempts.delete(STAFF_TARGET)
    const token = crypto.randomUUID()
    db.staffTokens.set(token, clock.now().getTime() + STAFF_SESSION_MS)
    return token
  })
}

export function staffFindBooking(token: string, passCode: string): Promise<Booking> {
  return simulateNetwork(() => {
    requireStaff(token)
    const booking = db.bookings.find((b) => b.passCode === normalizePassCode(passCode))
    if (!booking) throw new ApiError('NOT_FOUND', 'No booking has that code.')
    return { ...booking }
  })
}

/** Marks a pass as used. Only a confirmed booking for tonight can be checked in, and only once. */
export function checkInBooking(token: string, passCode: string): Promise<Booking> {
  return simulateNetwork(() => {
    requireStaff(token)
    const booking = db.bookings.find((b) => b.passCode === normalizePassCode(passCode))
    if (!booking) throw new ApiError('NOT_FOUND', 'No booking has that code.')
    if (booking.status !== 'confirmed') {
      throw new ApiError('INVALID_STATE', 'This pass is cancelled or was already used.')
    }
    const now = clock.now()
    if (booking.date !== toISTDateString(now)) {
      throw new ApiError('INVALID_STATE', 'This pass is for a different night.')
    }
    booking.status = 'checkedIn'
    booking.checkedInAt = now.toISOString()
    return { ...booking }
  })
}

/** Developer tool: what the mock server has "sent", newest first. Not part of the devotee flow. */
export function getOutbox(): Promise<OutboxMessage[]> {
  return Promise.resolve(db.outbox.map((m) => ({ ...m })).reverse())
}
