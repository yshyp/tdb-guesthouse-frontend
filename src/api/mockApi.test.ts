import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cancelBooking, createBooking, getRooms } from './mockApi'
import { ApiError, type BookingRequest } from './types'
import { setupMockWorld, teardownMockWorld, TEST_NOW } from '../test/testUtils'
import { toISTDateString } from '../lib/dates'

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
    await cancelBooking(booking.id)
    const rooms = await getRooms('sannidhanam', tonight)
    expect(rooms.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(8)
  })

  it('cancelling twice does not give the rooms back twice', async () => {
    const booking = await createBooking(request)
    await cancelBooking(booking.id)
    await cancelBooking(booking.id)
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
