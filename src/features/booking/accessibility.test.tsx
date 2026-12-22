import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../../App'
import { addDays, formatNight, toISTDateString } from '../../lib/dates'
import { renderWithProviders, setupMockWorld, teardownMockWorld, TEST_NOW } from '../../test/testUtils'

beforeEach(setupMockWorld)
afterEach(teardownMockWorld)

type User = ReturnType<typeof userEvent.setup>

/** Press Tab until the focused element matches, like a keyboard user moving through the page. */
async function tabTo(user: User, matches: (el: Element) => boolean, label: string) {
  for (let i = 0; i < 40; i++) {
    await user.tab()
    if (document.activeElement && matches(document.activeElement)) return
  }
  throw new Error(`Tab never reached: ${label}`)
}

const isLabelled = (text: string) => (el: Element) => el.getAttribute('aria-label') === text
const hasId = (id: string) => (el: Element) => el.id === id

describe('keyboard only', () => {
  it('books a room from the first tab stop to the confirmation without a mouse', async () => {
    const user = userEvent.setup()
    renderWithProviders(<App />)
    await screen.findByRole('group', { name: 'Room type' })

    // First tab stop is the skip link.
    await user.tab()
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveFocus()

    await tabTo(user, hasId('guest-house'), 'guest house')
    await tabTo(user, hasId('night'), 'night')

    // Arrow keys / Space work on the native radio group.
    await tabTo(user, (el) => el.getAttribute('type') === 'radio', 'room type radio')
    await user.keyboard(' ')
    expect(screen.getByRole('radio', { name: /standard room/i })).toBeChecked()

    await tabTo(user, hasId('name'), 'name')
    await user.keyboard('Anil Kumar')
    await tabTo(user, hasId('phone'), 'phone')
    await user.keyboard('9876543210')

    await tabTo(user, isLabelled('Increase rooms'), 'increase rooms')
    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('Number of rooms')).toHaveValue('2')

    await tabTo(user, (el) => el.getAttribute('type') === 'submit', 'submit')
    await user.keyboard('{Enter}')

    // Focus lands on the confirmation heading, which is inside a live region.
    const heading = await screen.findByRole('heading', { name: /Booking confirmed: BK-0001/ })
    expect(heading).toHaveFocus()
    expect(heading.closest('[role="status"]')).not.toBeNull()
  })

  it('moves focus to the first invalid field and links it to its error text', async () => {
    const user = userEvent.setup()
    renderWithProviders(<App />)
    await user.click(await screen.findByRole('radio', { name: /standard room/i }))
    await user.click(screen.getByRole('button', { name: 'Book now' }))

    const name = screen.getByLabelText('Full name')
    expect(name).toHaveFocus()
    expect(name).toHaveAttribute('aria-invalid', 'true')
    const errorId = name.getAttribute('aria-describedby')!
    expect(document.getElementById(errorId)).toHaveTextContent('Enter your name.')
  })

  it('has landmarks, a labelled radio group and labelled form controls', async () => {
    renderWithProviders(<App />)
    await screen.findByRole('group', { name: 'Room type' })
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.getByLabelText('Guest house')).toBeInTheDocument()
    expect(screen.getByLabelText('Night')).toBeInTheDocument()
    expect(screen.getByLabelText('Language')).toBeInTheDocument()
  })
})

describe('Malayalam', () => {
  it('switches labels, buttons and date format, keeps IST, and remembers the choice', async () => {
    const user = userEvent.setup()
    renderWithProviders(<App />)
    const tonight = toISTDateString(TEST_NOW)
    const tomorrow = addDays(tonight, 1)
    await screen.findByRole('group', { name: 'Room type' })
    expect(screen.getByRole('option', { name: formatNight(tomorrow, 'en-IN') })).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Language'), 'ml')

    expect(document.documentElement.lang).toBe('ml')
    expect(localStorage.getItem('language')).toBe('ml')
    expect(screen.getByLabelText('ഗസ്റ്റ് ഹൗസ്')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'എന്റെ ബുക്കിംഗുകൾ' })).toBeInTheDocument()

    // The night list is now formatted in Malayalam, and it is a different string.
    const mlTomorrow = formatNight(tomorrow, 'ml-IN')
    expect(mlTomorrow).not.toBe(formatNight(tomorrow, 'en-IN'))
    expect(screen.getByRole('option', { name: mlTomorrow })).toBeInTheDocument()

    // Time zone is still India (the tests run in New York): 14:00 check-in.
    const group = screen.getByRole('group', { name: 'മുറിയുടെ തരം' })
    expect(within(group).getAllByText(/IST/).length).toBeGreaterThan(0)

    await user.click(within(group).getAllByRole('radio')[0]!)
    expect(screen.getByRole('button', { name: 'ഇപ്പോൾ ബുക്ക് ചെയ്യുക' })).toBeInTheDocument()
    expect(screen.getByLabelText('മുറികളുടെ എണ്ണം')).toBeInTheDocument()
  })

  it('shows guest house and room names from the API in Malayalam, marked as Malayalam', async () => {
    const user = userEvent.setup()
    renderWithProviders(<App />)
    await user.selectOptions(await screen.findByLabelText('Language'), 'ml')
    const group = await screen.findByRole('group', { name: 'മുറിയുടെ തരം' })
    expect(within(group).getByText('സ്റ്റാൻഡേർഡ് മുറി')).toHaveAttribute('lang', 'ml')
    expect(within(group).queryByText('Standard Room')).not.toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'സന്നിധാനം ഗസ്റ്റ് ഹൗസ്' })).toHaveAttribute('lang', 'ml')
  })

  it('shows the English names, marked as English, in English', async () => {
    renderWithProviders(<App />)
    const group = await screen.findByRole('group', { name: 'Room type' })
    expect(within(group).getByText('Standard Room')).toHaveAttribute('lang', 'en')
    expect(screen.getByRole('option', { name: 'Sannidhanam Guest House' })).toHaveAttribute('lang', 'en')
  })

  it('shows validation errors in Malayalam', async () => {
    const user = userEvent.setup()
    renderWithProviders(<App />)
    await user.selectOptions(await screen.findByLabelText('Language'), 'ml')
    await user.click((await screen.findAllByRole('radio'))[0]!)
    await user.click(screen.getByRole('button', { name: 'ഇപ്പോൾ ബുക്ക് ചെയ്യുക' }))
    expect(screen.getByText('നിങ്ങളുടെ പേര് നൽകുക.')).toBeInTheDocument()
  })

  it('starts in the saved language', async () => {
    localStorage.setItem('language', 'ml')
    const { default: i18n } = await import('../../i18n')
    await i18n.changeLanguage(localStorage.getItem('language') ?? 'en')
    renderWithProviders(<App />)
    expect(await screen.findByLabelText('ഗസ്റ്റ് ഹൗസ്')).toBeInTheDocument()
  })
})
