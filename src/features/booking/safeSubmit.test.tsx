import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureMockApi } from '../../api/config'
import * as mockApi from '../../api/mockApi'
import { db } from '../../api/mockDb'
import { renderWithProviders, setupMockWorld, teardownMockWorld } from '../../test/testUtils'
import { BookingPage } from './BookingPage'

vi.mock('../../api/mockApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/mockApi')>()
  return { ...actual, createBooking: vi.fn(actual.createBooking) }
})

beforeEach(setupMockWorld)
afterEach(() => {
  teardownMockWorld()
  vi.mocked(mockApi.createBooking).mockClear()
})

async function fillForm(rooms = '2') {
  const user = userEvent.setup()
  renderWithProviders(<BookingPage />)
  await user.click(await screen.findByRole('radio', { name: /deluxe room/i }))
  await user.type(screen.getByLabelText('Full name'), 'Anil Kumar')
  await user.type(screen.getByLabelText('Mobile number'), '9876543210')
  await user.clear(screen.getByLabelText('Number of rooms'))
  await user.type(screen.getByLabelText('Number of rooms'), rooms)
  return user
}

describe('safe submit', () => {
  it('a double click sends one request and creates one booking', async () => {
    configureMockApi({ minDelayMs: 50, maxDelayMs: 50 }) // keep the first request in flight
    await fillForm()
    const form = screen.getByRole('button', { name: 'Book now' }).closest('form')!

    // Two submits back to back, faster than React can disable the button.
    fireEvent.submit(form)
    fireEvent.submit(form)

    expect(await screen.findByText(/Booking confirmed/)).toBeInTheDocument()
    expect(mockApi.createBooking).toHaveBeenCalledTimes(1)
    expect(db.bookings).toHaveLength(1)
  })

  it('disables the button and marks it busy while the request runs', async () => {
    configureMockApi({ minDelayMs: 50, maxDelayMs: 50 })
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: 'Book now' }))
    const busy = screen.getByRole('button', { name: 'Booking…' })
    expect(busy).toBeDisabled()
    expect(busy).toHaveAttribute('aria-busy', 'true')
    await screen.findByText(/Booking confirmed/)
  })

  it('keeps the form values after a failure', async () => {
    const user = await fillForm()
    configureMockApi({ failureRate: 1 }) // rooms are loaded; now make the booking call fail
    await user.click(screen.getByRole('button', { name: 'Book now' }))

    expect(await screen.findByText(/network request failed/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Full name')).toHaveValue('Anil Kumar')
    expect(screen.getByLabelText('Mobile number')).toHaveValue('9876543210')
    expect(screen.getByLabelText('Number of rooms')).toHaveValue('2')
    expect(db.bookings).toHaveLength(0)
  })

  it('a retry after "saved but the reply was lost" does not book twice', async () => {
    const user = await fillForm()
    configureMockApi({ failAfterCommitRate: 1 })
    await user.click(screen.getByRole('button', { name: 'Book now' }))

    // The server saved it, but the devotee only sees an error.
    expect(await screen.findByText(/network request failed/i)).toBeInTheDocument()
    expect(db.bookings).toHaveLength(1)
    expect(screen.getByLabelText('Full name')).toHaveValue('Anil Kumar')

    configureMockApi({ failAfterCommitRate: 0 })
    await user.click(screen.getByRole('button', { name: 'Book now' }))

    expect(await screen.findByText(/Booking confirmed: BK-0001/)).toBeInTheDocument()
    expect(db.bookings).toHaveLength(1) // still one booking
    const keys = vi.mocked(mockApi.createBooking).mock.calls.map(([r]) => r.idempotencyKey)
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBe(keys[1]) // the retry reused the same key
    expect(await screen.findByText('6 rooms left')).toBeInTheDocument() // 8 - 2, not 8 - 4
  })

  it('uses a new key when the details change, and after a success', async () => {
    const user = await fillForm('2')
    configureMockApi({ failureRate: 1 })
    await user.click(screen.getByRole('button', { name: 'Book now' }))
    await screen.findByText(/network request failed/i)

    await user.clear(screen.getByLabelText('Number of rooms'))
    await user.type(screen.getByLabelText('Number of rooms'), '3')
    configureMockApi({ failureRate: 0 })
    await user.click(screen.getByRole('button', { name: 'Book now' }))
    await screen.findByText(/Booking confirmed/)

    const keys = vi.mocked(mockApi.createBooking).mock.calls.map(([r]) => r.idempotencyKey)
    expect(keys[0]).not.toBe(keys[1])
    await waitFor(() => expect(db.bookings).toHaveLength(1))
    expect(db.bookings[0]?.rooms).toBe(3)
  })
})
