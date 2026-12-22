/** Text the server keeps in both languages, such as a guest house or room type name. */
export interface LocalizedText {
  en: string
  ml: string
}

export interface GuestHouse {
  id: string
  name: LocalizedText
  location: LocalizedText
}

/** One room type on one night at one guest house, as the devotee sees it. */
export interface RoomAvailability {
  roomTypeId: string
  name: LocalizedText
  pricePerNight: number
  remaining: number
  /** ISO instant. After this moment the night can no longer be booked. */
  checkInAt: string
}

export interface BookingRequest {
  guestHouseId: string
  /** IST night, `YYYY-MM-DD`. */
  date: string
  roomTypeId: string
  name: string
  phone: string
  rooms: number
  /** Optional. The pass is also emailed here. */
  email?: string
  /**
   * Chosen by the client, one per intended booking. If the same key arrives
   * twice the server returns the first booking instead of creating another.
   */
  idempotencyKey: string
}

export type BookingStatus = 'confirmed' | 'cancelled' | 'checkedIn'

export interface Booking {
  id: string
  guestHouseId: string
  guestHouseName: LocalizedText
  date: string
  roomTypeId: string
  roomTypeName: LocalizedText
  name: string
  phone: string
  email: string | null
  rooms: number
  status: BookingStatus
  /** Short code printed on the pass and encoded in its QR, like `KR7-4PM`. */
  passCode: string
  checkInAt: string
  /** Set when staff scan the pass at the guest house. */
  checkedInAt: string | null
  createdAt: string
}

export type ApiErrorCode =
  | 'NETWORK'
  | 'NOT_FOUND'
  | 'NOT_ENOUGH_ROOMS'
  | 'CHECKIN_PASSED'
  | 'INVALID_REQUEST'
  | 'UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'INVALID_STATE'

/** Every failure from the mock API is an ApiError, so the UI can branch on `code`. */
export class ApiError extends Error {
  code: ApiErrorCode

  constructor(code: ApiErrorCode, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

/** A message the mock "server" sent to a devotee. The dev-only outbox page shows these. */
export interface OutboxMessage {
  id: string
  channel: 'sms' | 'email'
  to: string
  subject: string | null
  body: string
  /** The pass picture attached to an email, as a data URL. */
  attachmentUrl: string | null
  sentAt: string
}
