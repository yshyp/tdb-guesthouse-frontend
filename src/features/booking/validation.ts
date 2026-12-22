export const MAX_ROOMS_PER_BOOKING = 10

export interface BookingFormValues {
  name: string
  phone: string
  email: string
  rooms: string
}

export type FieldError =
  | 'nameRequired'
  | 'nameTooShort'
  | 'phoneRequired'
  | 'phoneInvalid'
  | 'emailInvalid'
  | 'roomsRequired'
  | 'roomsInvalid'
  | 'roomsTooMany'

export type BookingFormErrors = Partial<Record<keyof BookingFormValues, FieldError>>

/** Strips spaces/dashes and an optional +91 / 0 prefix: "+91 98765-43210" -> "9876543210". */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[\s-]/g, '')
  return digits.replace(/^(\+91|91|0)(?=\d{10}$)/, '')
}

/** Largest number of rooms one booking may take on this night. */
export function maxBookable(remaining: number): number {
  return Math.min(remaining, MAX_ROOMS_PER_BOOKING)
}

/**
 * Pure function: same input, same output, no React. That is why it is easy to
 * unit test. Returns an empty object when the form is valid.
 */
export function validateBooking(values: BookingFormValues, remaining: number): BookingFormErrors {
  const errors: BookingFormErrors = {}

  const name = values.name.trim()
  if (name === '') errors.name = 'nameRequired'
  else if (name.length < 2) errors.name = 'nameTooShort'

  const phone = normalizePhone(values.phone)
  if (phone === '') errors.phone = 'phoneRequired'
  else if (!/^[6-9]\d{9}$/.test(phone)) errors.phone = 'phoneInvalid'

  // Optional, but if something is typed it must look like an address.
  const email = values.email.trim()
  if (email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'emailInvalid'

  const roomsText = values.rooms.trim()
  if (roomsText === '') {
    errors.rooms = 'roomsRequired'
  } else {
    const rooms = Number(roomsText)
    if (!Number.isInteger(rooms) || rooms < 1) errors.rooms = 'roomsInvalid'
    else if (rooms > maxBookable(remaining)) errors.rooms = 'roomsTooMany'
  }

  return errors
}
