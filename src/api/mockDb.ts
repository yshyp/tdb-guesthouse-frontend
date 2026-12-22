import { clock } from '../lib/clock'
import { getNights, istInstant } from '../lib/dates'
import type { Booking, GuestHouse, LocalizedText, OutboxMessage } from './types'

/** Inventory of one room type on one night. `remaining` is the mutable part. */
export interface NightRoom {
  roomTypeId: string
  name: LocalizedText
  pricePerNight: number
  total: number
  remaining: number
  checkInAt: string
}

export interface Db {
  guestHouses: GuestHouse[]
  /** Keyed by `inventoryKey(guestHouseId, date)`. */
  inventory: Map<string, NightRoom[]>
  bookings: Booking[]
  bookingCounter: number
  /** idempotency key -> the booking it created. */
  idempotency: Map<string, Booking>
  /** Wrong-credential attempts since the last success, and when a lock ends (ms), per target. */
  failedAttempts: Map<string, number>
  lockedUntil: Map<string, number>
  outbox: OutboxMessage[]
  /** Staff session token -> expiry (ms). */
  staffTokens: Map<string, number>
}

interface RoomTypeDef {
  id: string
  name: LocalizedText
  pricePerNight: number
  total: number
}

interface GuestHouseDef extends GuestHouse {
  roomTypes: RoomTypeDef[]
}

// Malayalam names are drafts and need checking by a native reader.
const ROOM_NAMES = {
  standard: { en: 'Standard Room', ml: 'സ്റ്റാൻഡേർഡ് മുറി' },
  deluxe: { en: 'Deluxe Room', ml: 'ഡീലക്സ് മുറി' },
  dorm: { en: 'Dormitory Bed', ml: 'ഡോർമിറ്ററി കിടക്ക' },
  family: { en: 'Family Room', ml: 'ഫാമിലി മുറി' },
} satisfies Record<string, LocalizedText>

const DEFINITIONS: GuestHouseDef[] = [
  {
    id: 'sannidhanam',
    name: { en: 'Sannidhanam Guest House', ml: 'സന്നിധാനം ഗസ്റ്റ് ഹൗസ്' },
    location: { en: 'Sannidhanam', ml: 'സന്നിധാനം' },
    roomTypes: [
      { id: 'standard', name: ROOM_NAMES.standard, pricePerNight: 800, total: 10 },
      { id: 'deluxe', name: ROOM_NAMES.deluxe, pricePerNight: 1500, total: 8 },
      { id: 'dorm', name: ROOM_NAMES.dorm, pricePerNight: 300, total: 20 },
    ],
  },
  {
    id: 'pamba',
    name: { en: 'Pamba Guest House', ml: 'പമ്പ ഗസ്റ്റ് ഹൗസ്' },
    location: { en: 'Pamba', ml: 'പമ്പ' },
    roomTypes: [
      { id: 'standard', name: ROOM_NAMES.standard, pricePerNight: 700, total: 12 },
      { id: 'deluxe', name: ROOM_NAMES.deluxe, pricePerNight: 1300, total: 6 },
      { id: 'dorm', name: ROOM_NAMES.dorm, pricePerNight: 250, total: 24 },
    ],
  },
  {
    id: 'nilakkal',
    name: { en: 'Nilakkal Guest House', ml: 'നിലയ്ക്കൽ ഗസ്റ്റ് ഹൗസ്' },
    location: { en: 'Nilakkal', ml: 'നിലയ്ക്കൽ' },
    roomTypes: [
      { id: 'standard', name: ROOM_NAMES.standard, pricePerNight: 600, total: 15 },
      { id: 'family', name: ROOM_NAMES.family, pricePerNight: 1100, total: 5 },
    ],
  },
]

export const STANDARD_CHECK_IN = '14:00'
const HOUR_MS = 60 * 60 * 1000

export function inventoryKey(guestHouseId: string, date: string): string {
  return `${guestHouseId}|${date}`
}

/**
 * Deterministic seed data (no randomness, so tests and demos are repeatable):
 *  - Sannidhanam, night 3: every room type is fully booked.
 *  - Pamba, night 2: Deluxe is sold out. Nilakkal, night 4: Standard is sold out.
 *  - Pamba, tonight: check-in was one hour ago, so tonight cannot be booked.
 *  - Sannidhanam, tonight: nothing is booked, so Deluxe shows 8 remaining.
 */
function remainingFor(
  guestHouseIdx: number,
  dayIdx: number,
  typeIdx: number,
  total: number,
): number {
  if (guestHouseIdx === 0 && dayIdx === 2) return 0
  if (guestHouseIdx === 1 && dayIdx === 1 && typeIdx === 1) return 0
  if (guestHouseIdx === 2 && dayIdx === 3 && typeIdx === 0) return 0
  const booked = (dayIdx * (typeIdx + 1) + guestHouseIdx) % 4
  return Math.max(0, total - booked)
}

export function createDb(): Db {
  const now = clock.now()
  const nights = getNights(now)
  const inventory = new Map<string, NightRoom[]>()

  DEFINITIONS.forEach((gh, guestHouseIdx) => {
    nights.forEach((date, dayIdx) => {
      const checkInAt =
        guestHouseIdx === 1 && dayIdx === 0
          ? new Date(now.getTime() - HOUR_MS).toISOString()
          : istInstant(date, STANDARD_CHECK_IN)

      inventory.set(
        inventoryKey(gh.id, date),
        gh.roomTypes.map((type, typeIdx) => ({
          roomTypeId: type.id,
          name: type.name,
          pricePerNight: type.pricePerNight,
          total: type.total,
          remaining: remainingFor(guestHouseIdx, dayIdx, typeIdx, type.total),
          checkInAt,
        })),
      )
    })
  })

  return {
    guestHouses: DEFINITIONS.map(({ id, name, location }) => ({ id, name, location })),
    inventory,
    bookings: [],
    bookingCounter: 0,
    idempotency: new Map(),
    failedAttempts: new Map(),
    lockedUntil: new Map(),
    staffTokens: new Map(),
    outbox: [],
  }
}

/** The single in-memory "database". Lives until the page is reloaded. */
export const db: Db = createDb()

/** Test helper: throw everything away and reseed (using the current clock). */
export function resetDb(): void {
  Object.assign(db, createDb())
}
