import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLocation } from 'react-router-dom'
import * as mockApi from '../../api/mockApi'
import type { RoomAvailability } from '../../api/types'
import { addDays, toISTDateString } from '../../lib/dates'
import { renderWithProviders, setupMockWorld, teardownMockWorld, TEST_NOW } from '../../test/testUtils'
import { BookingPage } from './BookingPage'

vi.mock('../../api/mockApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/mockApi')>()
  return { ...actual, getRooms: vi.fn(actual.getRooms) }
})

const tonight = toISTDateString(TEST_NOW)
const tomorrow = addDays(tonight, 1)

function room(name: string): RoomAvailability {
  return { roomTypeId: name, name: { en: name, ml: name }, pricePerNight: 100, remaining: 3, checkInAt: '2099-01-01T08:30:00Z' }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

function Location() {
  const { search } = useLocation()
  return <output data-testid="search">{search}</output>
}

beforeEach(setupMockWorld)
afterEach(() => {
  teardownMockWorld()
  vi.mocked(mockApi.getRooms).mockReset()
})

describe('shareable filters', () => {
  it('reads the selection from the URL', async () => {
    renderWithProviders(<BookingPage />, `/?gh=pamba&night=${tomorrow}`)
    expect(await screen.findByLabelText('Guest house')).toHaveValue('pamba')
    expect(screen.getByLabelText('Night')).toHaveValue(tomorrow)
  })

  it('falls back to defaults for invalid params and fixes the URL', async () => {
    renderWithProviders(
      <>
        <BookingPage />
        <Location />
      </>,
      '/?gh=nowhere&night=1999-01-01',
    )
    expect(await screen.findByLabelText('Guest house')).toHaveValue('sannidhanam')
    await waitFor(() =>
      expect(screen.getByTestId('search')).toHaveTextContent(`?gh=sannidhanam&night=${tonight}`),
    )
  })

  it('writes changes to the URL', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <BookingPage />
        <Location />
      </>,
    )
    await user.selectOptions(await screen.findByLabelText('Guest house'), 'nilakkal')
    await waitFor(() => expect(screen.getByTestId('search')).toHaveTextContent('gh=nilakkal'))
  })

  it('keeps other query params when the filters change', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <BookingPage />
        <Location />
      </>,
      '/?lang=ml',
    )
    await user.selectOptions(await screen.findByLabelText('Guest house'), 'pamba')
    await waitFor(() => expect(screen.getByTestId('search')).toHaveTextContent('gh=pamba'))
    expect(screen.getByTestId('search')).toHaveTextContent('lang=ml')
  })

  it('never shows a slow response for a selection that is no longer current', async () => {
    const user = userEvent.setup()
    const a = deferred<RoomAvailability[]>()
    const b = deferred<RoomAvailability[]>()
    vi.mocked(mockApi.getRooms).mockImplementation((gh) => (gh === 'sannidhanam' ? a.promise : b.promise))

    renderWithProviders(<BookingPage />)
    await user.selectOptions(await screen.findByLabelText('Guest house'), 'pamba') // request B

    b.resolve([room('Room from B')])
    expect(await screen.findByText('Room from B')).toBeInTheDocument()

    a.resolve([room('Room from A')]) // A answers late
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText('Room from A')).not.toBeInTheDocument()
    expect(screen.getByText('Room from B')).toBeInTheDocument()
  })

  it('cancels the old request when the selection changes', async () => {
    const user = userEvent.setup()
    vi.mocked(mockApi.getRooms).mockImplementation(() => new Promise(() => {}))
    renderWithProviders(<BookingPage />)
    await user.selectOptions(await screen.findByLabelText('Guest house'), 'pamba')

    await waitFor(() => expect(mockApi.getRooms).toHaveBeenCalledTimes(2))
    const firstSignal = vi.mocked(mockApi.getRooms).mock.calls[0]?.[2]
    expect(firstSignal?.aborted).toBe(true)
  })
})
