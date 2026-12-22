import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  cancelBooking,
  checkInBooking,
  createBooking,
  getOutbox,
  getRooms,
  lookupBooking,
  staffFindBooking,
  staffSignIn,
} from './mockApi'
import { DEMO_STAFF_PIN } from './config'
import { ApiError, type BookingRequest } from './types'
import { setupMockWorld, teardownMockWorld, TEST_NOW } from '../test/testUtils'
import { addDays, toISTDateString } from '../lib/dates'

const tonight = toISTDateString(TEST_NOW)
const request: BookingRequest = {
  guestHouseId: 'sannidhanam',
  date: tonight,
  roomTypeId: 'deluxe',
  name: 'Anil Kumar',
  phone: '9876543210',
  rooms: 2,
  idempotencyKey: 'key-1',
}

beforeEach(setupMockWorld)
afterEach(teardownMockWorld)

describe('mock API', () => {
  it('returns the same booking for a repeated idempotency key and books only once', async () => {
    const first = await createBooking(request)
    const second = await createBooking(request)
    expect(second.id).toBe(first.id)
    const rooms = await getRooms('sannidhanam', tonight)
    expect(rooms.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(6) // not 4
  })

  it('decrements remaining when a booking is made (8 -> 6)', async () => {
    const before = await getRooms('sannidhanam', tonight)
    expect(before.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(8)

    await createBooking(request)

    const after = await getRooms('sannidhanam', tonight)
    expect(after.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(6)
  })

  it('rejects a reused idempotency key with different details', async () => {
    await createBooking(request)
    await expect(createBooking({ ...request, rooms: 3 })).rejects.toMatchObject({ code: 'INVALID_REQUEST' })
    const rooms = await getRooms('sannidhanam', tonight)
    expect(rooms.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(6)
  })

  it('cancelling gives the rooms back (6 -> 8)', async () => {
    const booking = await createBooking(request)
    await cancelBooking(booking.passCode, '3210')
    const rooms = await getRooms('sannidhanam', tonight)
    expect(rooms.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(8)
  })

  it('cancelling twice does not give the rooms back twice', async () => {
    const booking = await createBooking(request)
    await cancelBooking(booking.passCode, '3210')
    await cancelBooking(booking.passCode, '3210')
    const rooms = await getRooms('sannidhanam', tonight)
    expect(rooms.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(8)
  })

  it('rejects more rooms than remain and leaves inventory unchanged', async () => {
    await expect(createBooking({ ...request, rooms: 9, idempotencyKey: 'key-9' })).rejects.toMatchObject({ code: 'NOT_ENOUGH_ROOMS' })
    const rooms = await getRooms('sannidhanam', tonight)
    expect(rooms.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(8)
  })

  it('rejects a booking after check-in time', async () => {
    const error = await createBooking({ ...request, guestHouseId: 'pamba', idempotencyKey: 'key-p' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ code: 'CHECKIN_PASSED' })
  })
})

describe('booking pass', () => {
  it('gives every booking a unique pass code in the KR7-4PM format', async () => {
    const a = await createBooking(request)
    const b = await createBooking({ ...request, idempotencyKey: 'key-2' })
    expect(a.passCode).toMatch(/^[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}$/)
    expect(b.passCode).not.toBe(a.passCode)
  })

  it('a retry with the same idempotency key returns the same pass', async () => {
    const a = await createBooking(request)
    const again = await createBooking(request)
    expect(again.passCode).toBe(a.passCode)
  })

  it('looks a booking up by code plus the last 4 digits, in any case or spacing', async () => {
    const booking = await createBooking(request)
    const found = await lookupBooking(booking.passCode.toLowerCase().replace('-', ' '), '3210')
    expect(found.id).toBe(booking.id)
  })

  it('does not reveal whether the code or the digits were wrong', async () => {
    const booking = await createBooking(request)
    const wrongDigits = await lookupBooking(booking.passCode, '0000').catch((e: unknown) => e)
    const wrongCode = await lookupBooking('AAA-AAA', '3210').catch((e: unknown) => e)
    expect(wrongDigits).toMatchObject({ code: 'NOT_FOUND' })
    expect((wrongDigits as Error).message).toBe((wrongCode as Error).message)
  })

  it('refuses to cancel without the right last 4 digits', async () => {
    const booking = await createBooking(request)
    await expect(cancelBooking(booking.passCode, '9999')).rejects.toMatchObject({ code: 'NOT_FOUND' })
    const rooms = await getRooms('sannidhanam', tonight)
    expect(rooms.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(6)
  })

  it('a lock on one code does not lock other bookings or staff sign-in', async () => {
    const mine = await createBooking(request)
    const other = await createBooking({ ...request, idempotencyKey: 'key-other', phone: '9123456780' })
    for (let i = 0; i < 5; i++) await lookupBooking(mine.passCode, '0000').catch(() => {})
    await expect(lookupBooking(mine.passCode, '3210')).rejects.toMatchObject({ code: 'RATE_LIMITED' })
    expect((await lookupBooking(other.passCode, '6780')).id).toBe(other.id)
    await expect(staffSignIn(DEMO_STAFF_PIN)).resolves.toEqual(expect.any(String))
  })

  it('locks out after 5 wrong attempts, even for the right code', async () => {
    const booking = await createBooking(request)
    for (let i = 0; i < 5; i++) await lookupBooking(booking.passCode, '0000').catch(() => {})
    await expect(lookupBooking(booking.passCode, '3210')).rejects.toMatchObject({ code: 'RATE_LIMITED' })
  })
})

describe('staff check-in', () => {
  it('rejects a wrong PIN and a missing or fake session', async () => {
    await expect(staffSignIn('0000')).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    await expect(staffFindBooking('not-a-token', 'AAA-AAA')).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  })

  it('checks a guest in once, for tonight only', async () => {
    const booking = await createBooking(request) // tonight
    const token = await staffSignIn(DEMO_STAFF_PIN)
    const done = await checkInBooking(token, booking.passCode)
    expect(done.status).toBe('checkedIn')
    expect(done.checkedInAt).not.toBeNull()
    await expect(checkInBooking(token, booking.passCode)).rejects.toMatchObject({ code: 'INVALID_STATE' })
  })

  it('refuses a pass for another night, and a cancelled pass', async () => {
    const token = await staffSignIn(DEMO_STAFF_PIN)
    const tomorrowBooking = await createBooking({
      ...request,
      date: addDays(tonight, 1),
      roomTypeId: 'standard',
      idempotencyKey: 'key-tomorrow',
    })
    await expect(checkInBooking(token, tomorrowBooking.passCode)).rejects.toMatchObject({ code: 'INVALID_STATE' })

    const booking = await createBooking(request)
    await cancelBooking(booking.passCode, '3210')
    await expect(checkInBooking(token, booking.passCode)).rejects.toMatchObject({ code: 'INVALID_STATE' })
  })

  it('a checked-in booking can no longer be cancelled', async () => {
    const booking = await createBooking(request)
    const token = await staffSignIn(DEMO_STAFF_PIN)
    await checkInBooking(token, booking.passCode)
    await expect(cancelBooking(booking.passCode, '3210')).rejects.toMatchObject({ code: 'INVALID_STATE' })
  })
})

describe('pass delivery', () => {
  it('sends an SMS with the code for every booking', async () => {
    const booking = await createBooking(request)
    const outbox = await getOutbox()
    expect(outbox).toHaveLength(1)
    expect(outbox[0]).toMatchObject({ channel: 'sms', to: '+91 9876543210' })
    expect(outbox[0]?.body).toContain(booking.passCode)
    expect(outbox[0]?.attachmentUrl).toBeNull()
  })

  it('also emails the pass picture when an email is given', async () => {
    const booking = await createBooking({ ...request, email: ' anil@example.com ' })
    const outbox = await getOutbox()
    const email = outbox.find((m) => m.channel === 'email')
    expect(booking.email).toBe('anil@example.com')
    expect(email).toMatchObject({ to: 'anil@example.com', subject: `Your booking pass ${booking.passCode}` })
    const svg = decodeURIComponent(email?.attachmentUrl?.split(',')[1] ?? '')
    expect(svg).toContain('<svg')
    expect(svg).toContain(booking.passCode)
    expect(svg).not.toContain(booking.phone) // the phone number is not printed on the picture
  })

  it('does not send the pass again when the same booking is retried', async () => {
    await createBooking({ ...request, email: 'anil@example.com' })
    await createBooking({ ...request, email: 'anil@example.com' })
    expect(await getOutbox()).toHaveLength(2) // one SMS and one email, not four
  })
})
