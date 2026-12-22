import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBooking, getRooms } from './mockApi'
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
}

beforeEach(setupMockWorld)
afterEach(teardownMockWorld)

describe('mock API', () => {
  it('decrements remaining when a booking is made (8 -> 6)', async () => {
    const before = await getRooms('sannidhanam', tonight)
    expect(before.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(8)

    await createBooking(request)

    const after = await getRooms('sannidhanam', tonight)
    expect(after.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(6)
  })

  it('rejects more rooms than remain and leaves inventory unchanged', async () => {
    await expect(createBooking({ ...request, rooms: 9 })).rejects.toMatchObject({ code: 'NOT_ENOUGH_ROOMS' })
    const rooms = await getRooms('sannidhanam', tonight)
    expect(rooms.find((r) => r.roomTypeId === 'deluxe')?.remaining).toBe(8)
  })

  it('rejects a booking after check-in time', async () => {
    const error = await createBooking({ ...request, guestHouseId: 'pamba' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ code: 'CHECKIN_PASSED' })
  })
})
