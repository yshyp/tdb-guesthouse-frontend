import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEMO_STAFF_PIN } from '../../api/config'
import { createBooking } from '../../api/mockApi'
import { db } from '../../api/mockDb'
import { toISTDateString } from '../../lib/dates'
import { renderWithProviders, setupMockWorld, teardownMockWorld, TEST_NOW } from '../../test/testUtils'
import { StaffPage } from './StaffPage'

beforeEach(setupMockWorld)
afterEach(teardownMockWorld)

async function makeBooking() {
  return createBooking({
    guestHouseId: 'sannidhanam',
    date: toISTDateString(TEST_NOW),
    roomTypeId: 'deluxe',
    name: 'Anil Kumar',
    phone: '9876543210',
    rooms: 2,
    idempotencyKey: 'staff-test',
  })
}

async function signIn(pin = DEMO_STAFF_PIN) {
  const user = userEvent.setup()
  renderWithProviders(<StaffPage />)
  await user.type(screen.getByLabelText('Staff PIN'), pin)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  return user
}

describe('staff check-in page', () => {
  it('rejects a wrong PIN and stays on the sign-in screen', async () => {
    await signIn('0000')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/Not allowed/i))
    expect(screen.queryByLabelText(/Booking code/)).not.toBeInTheDocument()
  })

  it('signs in, finds a pass by its code and checks the guest in', async () => {
    const booking = await makeBooking()
    const user = await signIn()
    await user.type(await screen.findByLabelText(/Booking code/), booking.passCode.toLowerCase())
    await user.click(screen.getByRole('button', { name: 'Find pass' }))

    expect(await screen.findByText(/Anil Kumar/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Check in guest' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(`Checked in: ${booking.id}`))
    expect(db.bookings[0]?.status).toBe('checkedIn')
    expect(screen.queryByRole('button', { name: 'Check in guest' })).not.toBeInTheDocument()
  })

  it('shows an error for an unknown code', async () => {
    const user = await signIn()
    await user.type(await screen.findByLabelText(/Booking code/), 'AAA-AAA')
    await user.click(screen.getByRole('button', { name: 'Find pass' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/could not find/i))
  })

  it('signs out', async () => {
    const user = await signIn()
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(screen.getByLabelText('Staff PIN')).toBeInTheDocument()
  })
})
