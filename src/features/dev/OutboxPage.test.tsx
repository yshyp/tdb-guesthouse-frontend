import { screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBooking } from '../../api/mockApi'
import { toISTDateString } from '../../lib/dates'
import { renderWithProviders, setupMockWorld, teardownMockWorld, TEST_NOW } from '../../test/testUtils'
import { OutboxPage } from './OutboxPage'

beforeEach(setupMockWorld)
afterEach(teardownMockWorld)

describe('outbox page', () => {
  it('is empty before any booking', async () => {
    renderWithProviders(<OutboxPage />)
    expect(await screen.findByText('No messages yet')).toBeInTheDocument()
  })

  it('shows the SMS and the email with its pass picture', async () => {
    const booking = await createBooking({
      guestHouseId: 'sannidhanam',
      date: toISTDateString(TEST_NOW),
      roomTypeId: 'deluxe',
      name: 'Anil Kumar',
      phone: '9876543210',
      email: 'anil@example.com',
      rooms: 1,
      idempotencyKey: 'outbox-test',
    })
    renderWithProviders(<OutboxPage />)
    expect(await screen.findByText('SMS to +91 9876543210')).toBeInTheDocument()
    expect(screen.getByText('Email to anil@example.com')).toBeInTheDocument()
    expect(screen.getByText(`Your booking pass ${booking.passCode}`)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Pass picture attached/ })).toHaveAttribute('src', expect.stringContaining('data:image/svg+xml'))
  })
})
