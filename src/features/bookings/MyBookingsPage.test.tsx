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

const CODE = 'KR7-4PM'
const LAST4 = '3210'
const tonight = toISTDateString(TEST_NOW)
const tomorrow = addDays(tonight, 1)

function seedBooking(overrides: Partial<Booking> = {}): Booking {
  const booking: Booking = {
    id: `BK-${String(db.bookings.length + 1).padStart(4, '0')}`,
    guestHouseId: 'sannidhanam',
    guestHouseName: { en: 'Sannidhanam Guest House', ml: 'സന്നിധാനം ഗസ്റ്റ് ഹൗസ്' },
    date: tomorrow,
    roomTypeId: 'deluxe',
    roomTypeName: { en: 'Deluxe Room', ml: 'ഡീലക്സ് മുറി' },
    name: 'Anil Kumar',
    phone: '9876543210',
    email: null,
    rooms: 2,
    status: 'confirmed',
    passCode: CODE,
    checkInAt: `${tomorrow}T08:30:00.000Z`, // 14:00 IST
    checkedInAt: null,
    createdAt: TEST_NOW.toISOString(),
    ...overrides,
  }
  db.bookings.push(booking)
  return booking
}

async function lookUp(code = CODE, last4 = LAST4) {
  const user = userEvent.setup()
  renderWithProviders(<MyBookingsPage />)
  await user.type(screen.getByLabelText('Booking code'), code)
  await user.type(screen.getByLabelText('Last 4 digits of your mobile number'), last4)
  await user.click(screen.getByRole('button', { name: 'Find booking' }))
  return user
}

beforeEach(setupMockWorld)
afterEach(async () => {
  teardownMockWorld()
  const real = await vi.importActual<typeof mockApi>('../../api/mockApi')
  vi.mocked(mockApi.cancelBooking).mockReset()
  vi.mocked(mockApi.cancelBooking).mockImplementation(real.cancelBooking)
})

describe('My bookings (pass lookup)', () => {
  it('shows the booking, its pass code and QR, with dates in IST although the test clock is New York', async () => {
    expect(new Date('2026-12-22T12:00:00Z').getTimezoneOffset()).toBe(300) // New York, not IST
    seedBooking()
    await lookUp()

    const row = (await screen.findByText('Sannidhanam Guest House')).closest('li')!
    expect(within(row).getByText(/Deluxe Room/)).toBeInTheDocument()
    expect(within(row).getByText(new RegExp(formatNight(tomorrow)))).toBeInTheDocument()
    expect(within(row).getByText('Confirmed')).toBeInTheDocument()
    expect(within(row).getByText(CODE)).toBeInTheDocument()
    expect(within(row).getByTitle(`QR code for booking ${CODE}`)).toBeInTheDocument()
    // 08:30 UTC is 3:30 am in New York but 2:00 pm in India.
    expect(within(row).getByText(/2:00 pm IST/i)).toBeInTheDocument()
  })

  it('accepts the code in lower case without the dash', async () => {
    seedBooking()
    await lookUp('kr74pm')
    expect(await screen.findByText('Sannidhanam Guest House')).toBeInTheDocument()
  })

  it('shows one error for a wrong code or wrong digits', async () => {
    seedBooking()
    await lookUp(CODE, '0000')
    const message = await screen.findByText(/could not find that booking/i)
    expect(message.closest('[role="alert"]')).not.toBeNull()
  })

  it('checks the form before asking the server, and focuses the first problem', async () => {
    const user = userEvent.setup()
    renderWithProviders(<MyBookingsPage />)
    await user.click(screen.getByRole('button', { name: 'Find booking' }))
    expect(screen.getByLabelText('Booking code')).toHaveFocus()
    expect(screen.getByText(/6-character code/i)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Booking code'), CODE)
    await user.type(screen.getByLabelText('Last 4 digits of your mobile number'), '12')
    await user.click(screen.getByRole('button', { name: 'Find booking' }))
    expect(screen.getByText('Enter exactly 4 digits.')).toBeInTheDocument()
  })

  it('shows Cancelled at once (optimistic) before the server answers, then keeps it', async () => {
    seedBooking()
    const gate: { release: () => void } = { release: () => {} }
    const real = await vi.importActual<typeof mockApi>('../../api/mockApi')
    vi.mocked(mockApi.cancelBooking).mockImplementation(async (code, last4) => {
      await new Promise<void>((r) => (gate.release = r))
      return real.cancelBooking(code, last4)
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

  it('has no cancel button once check-in has passed, and says why', async () => {
    seedBooking({ date: tonight, checkInAt: '2026-12-22T03:00:00.000Z' }) // 08:30 IST; the test clock says 09:30 IST
    await lookUp()
    expect(await screen.findByText(/Cancellation closed: check-in time \(.*IST\) has passed/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })

  it('shows a checked-in pass without a cancel button', async () => {
    seedBooking({ date: tonight, status: 'checkedIn', checkedInAt: TEST_NOW.toISOString() })
    await lookUp()
    expect(await screen.findByText('Checked in')).toBeInTheDocument()
    expect(screen.getByText(/Checked in at/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })
})
