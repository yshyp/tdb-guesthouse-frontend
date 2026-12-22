import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as passImage from '../../lib/passImage'
import { createBooking } from '../../api/mockApi'
import { addDays, toISTDateString } from '../../lib/dates'
import { renderWithProviders, setupMockWorld, teardownMockWorld, TEST_NOW } from '../../test/testUtils'
import { BookingPage } from './BookingPage'

vi.mock('../../lib/passImage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/passImage')>()
  return { ...actual, downloadPassImage: vi.fn(async () => {}) }
})

beforeEach(setupMockWorld)
afterEach(teardownMockWorld)

async function selectDeluxe() {
  const user = userEvent.setup()
  renderWithProviders(<BookingPage />)
  await user.click(await screen.findByRole('radio', { name: /deluxe room/i }))
  return user
}

describe('BookingPage', () => {
  it('shows room types with remaining rooms and check-in time', async () => {
    renderWithProviders(<BookingPage />)
    const deluxe = await screen.findByRole('radio', { name: /deluxe room/i })
    expect(deluxe).toBeEnabled()
    expect(screen.getByText('8 rooms left')).toBeInTheDocument()
    expect(screen.getAllByText(/Check-in: 2:00 pm IST/i).length).toBeGreaterThan(0)
  })

  it('books rooms and the remaining count drops from 8 to 6', async () => {
    const user = await selectDeluxe()
    await user.type(screen.getByLabelText('Full name'), 'Anil Kumar')
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.clear(screen.getByLabelText('Number of rooms'))
    await user.type(screen.getByLabelText('Number of rooms'), '2')
    // Live: the count already shows the 2 rooms as taken, before we submit.
    expect(screen.getByText('6 rooms left (2 selected by you)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Book now' }))

    expect(await screen.findByText(/Booking confirmed: BK-0001/)).toBeInTheDocument()
    expect(await screen.findByText('6 rooms left')).toBeInTheDocument()
  })

  it('shows the booking pass with its code and QR after booking', async () => {
    const user = await selectDeluxe()
    await user.type(screen.getByLabelText('Full name'), 'Anil Kumar')
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.click(screen.getByRole('button', { name: 'Book now' }))

    const code = await screen.findByText(/^[A-Z2-9]{3}-[A-Z2-9]{3}$/)
    expect(screen.getByTitle(`QR code for booking ${code.textContent}`)).toBeInTheDocument()
    expect(screen.getByText(/Keep this code safe/)).toBeInTheDocument()
  })

  it('sends the pass by SMS and, with an email, by email, and says so', async () => {
    const user = await selectDeluxe()
    await user.type(screen.getByLabelText('Full name'), 'Anil Kumar')
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.type(screen.getByLabelText('Email (optional)'), 'anil@example.com')
    await user.click(screen.getByRole('button', { name: 'Book now' }))

    expect(await screen.findByText(/sent by SMS to ••••••3210/)).toBeInTheDocument()
    expect(screen.getByText(/sent by email to a\*\*\*@example.com/)).toBeInTheDocument()
  })

  it('rejects a badly formed email before booking', async () => {
    const user = await selectDeluxe()
    await user.type(screen.getByLabelText('Full name'), 'Anil Kumar')
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.type(screen.getByLabelText('Email (optional)'), 'anil@')
    await user.click(screen.getByRole('button', { name: 'Book now' }))
    expect(screen.getByText(/valid email address/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Email (optional)')).toHaveFocus()
    expect(screen.queryByText(/Booking confirmed/)).not.toBeInTheDocument()
  })

  it('offers to download the pass as a picture', async () => {
    const user = await selectDeluxe()
    await user.type(screen.getByLabelText('Full name'), 'Anil Kumar')
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.click(screen.getByRole('button', { name: 'Book now' }))
    await screen.findByText(/Booking confirmed/)

    vi.mocked(passImage.downloadPassImage).mockClear()
    await user.click(screen.getByRole('button', { name: 'Download pass image' }))
    expect(passImage.downloadPassImage).toHaveBeenCalledTimes(1)
    expect(vi.mocked(passImage.downloadPassImage).mock.calls[0]?.[0].passCode).toMatch(/^[A-Z2-9]{3}-[A-Z2-9]{3}$/)
  })

  it('shows prices in rupees and a booking summary with the total', async () => {
    const user = await selectDeluxe()
    expect(screen.getByText('₹1,500 / night')).toBeInTheDocument()
    const summary = screen.getByRole('region', { name: 'Booking summary' })
    expect(within(summary).getByText('Sannidhanam Guest House')).toBeInTheDocument()
    expect(within(summary).getByText('₹1,500')).toBeInTheDocument() // 1 room by default

    await user.click(screen.getByRole('button', { name: 'Increase rooms' }))
    expect(within(summary).getByText('₹1,500 × 2')).toBeInTheDocument()
    expect(within(summary).getByText('₹3,000')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Number of rooms'))
    expect(within(summary).getByText('—')).toBeInTheDocument()
  })

  it('asks the devotee to pick a room type before showing the form', async () => {
    renderWithProviders(<BookingPage />)
    expect(await screen.findByText(/Select an available room type/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Book now' })).not.toBeInTheDocument()
  })

  it('blocks submitting more rooms than remaining', async () => {
    const user = await selectDeluxe()
    await user.type(screen.getByLabelText('Full name'), 'Anil Kumar')
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.clear(screen.getByLabelText('Number of rooms'))
    await user.type(screen.getByLabelText('Number of rooms'), '9')
    await user.click(screen.getByRole('button', { name: 'Book now' }))

    expect(await screen.findByText(/at most 8 room/i)).toBeInTheDocument()
    expect(screen.queryByText(/Booking confirmed/)).not.toBeInTheDocument()
  })

  it('shows the count going down live as the number of rooms changes', async () => {
    const user = await selectDeluxe()
    expect(screen.getByText('7 rooms left (1 selected by you)')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Number of rooms'))
    await user.type(screen.getByLabelText('Number of rooms'), '5')
    expect(screen.getByText('3 rooms left (5 selected by you)')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Number of rooms'))
    expect(screen.getByText('8 rooms left')).toBeInTheDocument()
  })

  it('the + and - buttons change the number of rooms by exactly one', async () => {
    const user = await selectDeluxe()
    const rooms = screen.getByLabelText('Number of rooms')
    await user.click(screen.getByRole('button', { name: 'Increase rooms' }))
    expect(rooms).toHaveValue('2')
    await user.click(screen.getByRole('button', { name: 'Increase rooms' }))
    expect(rooms).toHaveValue('3')
    await user.click(screen.getByRole('button', { name: 'Decrease rooms' }))
    expect(rooms).toHaveValue('2')
  })

  it('stops the + button at the most rooms allowed', async () => {
    const user = await selectDeluxe() // 8 left
    const rooms = screen.getByLabelText('Number of rooms')
    for (let i = 0; i < 12; i++) await user.click(screen.getByRole('button', { name: 'Increase rooms' }))
    expect(rooms).toHaveValue('8')
  })

  it('disables sold-out room types and shows why', async () => {
    const user = userEvent.setup()
    renderWithProviders(<BookingPage />)
    await screen.findByRole('radio', { name: /deluxe room/i })
    // Pamba, tomorrow: Deluxe is sold out.
    await user.selectOptions(screen.getByLabelText('Guest house'), 'pamba')
    await user.selectOptions(screen.getByLabelText('Night'), addDays(toISTDateString(TEST_NOW), 1))
    expect(await screen.findByText('Fully booked')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /deluxe room/i })).toBeDisabled()
  })

  it('disables room types whose check-in time has passed and says so', async () => {
    const user = userEvent.setup()
    renderWithProviders(<BookingPage />)
    await screen.findByRole('radio', { name: /deluxe room/i })
    await user.selectOptions(screen.getByLabelText('Guest house'), 'pamba') // tonight is the default night
    const list = await screen.findByRole('group', { name: 'Room type' })
    await within(list).findAllByText(/check-in time has passed/i)
    for (const radio of within(list).getAllByRole('radio')) expect(radio).toBeDisabled()
  })

  it('refreshes the room list when the server says rooms ran out', async () => {
    const user = await selectDeluxe()
    // Someone else takes 7 of the 8 rooms after our list was loaded.
    await createBooking({
      guestHouseId: 'sannidhanam',
      date: toISTDateString(TEST_NOW),
      roomTypeId: 'deluxe',
      name: 'Other Devotee',
      phone: '9123456780',
      rooms: 7,
      idempotencyKey: 'other-devotee',
    })
    await user.type(screen.getByLabelText('Full name'), 'Anil Kumar')
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.clear(screen.getByLabelText('Number of rooms'))
    await user.type(screen.getByLabelText('Number of rooms'), '3')
    await user.click(screen.getByRole('button', { name: 'Book now' }))

    expect(await screen.findByText(/Fewer rooms are left now/)).toBeInTheDocument()
    expect(await screen.findByText(/1 left, up to 1 per booking/)).toBeInTheDocument()
  })
})
