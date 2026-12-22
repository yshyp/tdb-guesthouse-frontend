import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as mockApi from '../../api/mockApi'
import { ApiError, type Booking } from '../../api/types'
import { db } from '../../api/mockDb'
import { addDays, formatNight, toISTDateString } from '../../lib/dates'
import { renderWithProviders, setupMockWorld, teardownMockWorld, TEST_NOW } from '../../test/testUtils'
import { MyBookingsPage } from './MyBookingsPage'

vi.mock('../../api/mockApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/mockApi')>()
  return { ...actual, cancelBooking: vi.fn(actual.cancelBooking) }
})

const PHONE = '9876543210'
const tonight = toISTDateString(TEST_NOW)
const tomorrow = addDays(tonight, 1)

function seedBooking(overrides: Partial<Booking> = {}): Booking {
  const booking: Booking = {
    id: `BK-${String(db.bookings.length + 1).padStart(4, '0')}`,
    guestHouseId: 'sannidhanam',
    guestHouseName: 'Sannidhanam Guest House',
    date: tomorrow,
    roomTypeId: 'deluxe',
    roomTypeName: 'Deluxe Room',
    name: 'Anil Kumar',
    phone: PHONE,
    rooms: 2,
    status: 'confirmed',
    checkInAt: `${tomorrow}T08:30:00.000Z`, // 14:00 IST
    createdAt: TEST_NOW.toISOString(),
    ...overrides,
  }
  db.bookings.push(booking)
  return booking
}

async function lookUp() {
  const user = userEvent.setup()
  renderWithProviders(<MyBookingsPage />)
  await user.type(screen.getByLabelText('Mobile number used for booking'), PHONE)
  await user.click(screen.getByRole('button', { name: 'Find bookings' }))
  return user
}

beforeEach(setupMockWorld)
afterEach(() => {
  teardownMockWorld()
  vi.mocked(mockApi.cancelBooking).mockReset()
  vi.mocked(mockApi.cancelBooking).mockImplementation(
    // restore the real implementation for the next test
    (...args) => (vi.importActual('../../api/mockApi') as Promise<typeof mockApi>).then((m) => m.cancelBooking(...args)),
  )
})

describe('My bookings', () => {
  it('lists bookings with dates shown in IST even though the test clock is in New York', async () => {
    expect(new Date('2026-12-22T12:00:00Z').getTimezoneOffset()).toBe(300) // New York, not IST
    seedBooking()
    await lookUp()

    const row = (await screen.findByText('Sannidhanam Guest House')).closest('li')!
    expect(within(row).getByText(/Deluxe Room/)).toBeInTheDocument()
    expect(within(row).getByText(new RegExp(formatNight(tomorrow)))).toBeInTheDocument()
    expect(within(row).getByText('Confirmed')).toBeInTheDocument()
    // 08:30 UTC is 3:30 am in New York but 2:00 pm in India.
    expect(within(row).getByText(/2:00 pm IST/i)).toBeInTheDocument()
  })

  it('shows an empty state when the number has no bookings', async () => {
    await lookUp()
    expect(await screen.findByText('No bookings found')).toBeInTheDocument()
  })

  it('rejects a phone number that is not a valid mobile', async () => {
    const user = userEvent.setup()
    renderWithProviders(<MyBookingsPage />)
    await user.type(screen.getByLabelText('Mobile number used for booking'), '123')
    await user.click(screen.getByRole('button', { name: 'Find bookings' }))
    expect(screen.getByText(/valid 10-digit/i)).toBeInTheDocument()
  })

  it('shows Cancelled at once (optimistic) before the server answers, then keeps it', async () => {
    seedBooking()
    const gate: { release: () => void } = { release: () => {} }
    const real = await vi.importActual<typeof mockApi>('../../api/mockApi')
    vi.mocked(mockApi.cancelBooking).mockImplementation(async (id) => {
      await new Promise<void>((r) => (gate.release = r))
      return real.cancelBooking(id)
    })
    const user = await lookUp()
    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))

    // The server has not answered yet, but the screen already says Cancelled.
    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
    expect(db.bookings[0]?.status).toBe('confirmed')

    gate.release()
    await waitFor(() => expect(db.bookings[0]?.status).toBe('cancelled'))
    expect(screen.getByText('Cancelled')).toBeInTheDocument()
  })

  it('rolls back and shows an error when the cancel fails', async () => {
    seedBooking()
    vi.mocked(mockApi.cancelBooking).mockRejectedValue(new ApiError('NETWORK', 'The network request failed.'))
    const user = await lookUp()
    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))

    // The alert region is always on the page; wait for the error text to arrive in it.
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/network request failed/i))
    expect(await screen.findByText('Confirmed')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument()
    expect(screen.queryByText('Cancelled')).not.toBeInTheDocument()
  })

  it('a failed cancel does not undo another cancel that is still waiting', async () => {
    seedBooking({ date: tomorrow })
    seedBooking({ date: addDays(tonight, 2), checkInAt: `${addDays(tonight, 2)}T08:30:00.000Z` })
    const real = await vi.importActual<typeof mockApi>('../../api/mockApi')
    const gate: { release: () => void } = { release: () => {} }
    vi.mocked(mockApi.cancelBooking).mockImplementation(async (id) => {
      if (id === 'BK-0001') throw new ApiError('NETWORK', 'The network request failed.')
      await new Promise<void>((r) => (gate.release = r)) // BK-0002 stays pending
      return real.cancelBooking(id)
    })
    const user = await lookUp()
    const buttons = await screen.findAllByRole('button', { name: 'Cancel booking' })

    await user.click(buttons[1]!) // BK-0002: pending
    await user.click(screen.getAllByRole('button', { name: 'Cancel booking' })[0]!) // BK-0001: fails

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/network request failed/i))
    // BK-0001 is back to Confirmed, BK-0002 is still shown as Cancelled.
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]!).getByText('Confirmed')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('Cancelled')).toBeInTheDocument()
    gate.release()
  })

  it('has no cancel button once check-in has passed, and says why', async () => {
    seedBooking({ date: tonight, checkInAt: '2026-12-22T03:00:00.000Z' }) // 08:30 IST; the test clock says 09:30 IST
    await lookUp()
    expect(await screen.findByText(/Cancellation closed: check-in time \(.*IST\) has passed/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })
})
