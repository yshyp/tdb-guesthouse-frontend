import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { renderWithProviders, setupMockWorld, teardownMockWorld } from '../test/testUtils'
import { applyDisplaySettings, loadDisplaySettings } from './displaySettings'

beforeEach(setupMockWorld)
afterEach(teardownMockWorld)

const root = document.documentElement

async function openMenu() {
  const user = userEvent.setup()
  renderWithProviders(<App />)
  const button = screen.getByRole('button', { name: 'Display' })
  await user.click(button)
  return { user, button }
}

describe('Display menu', () => {
  it('opens and closes, and Escape returns focus to the button', async () => {
    const { user, button } = await openMenu()
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('group', { name: 'Display settings' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('group', { name: 'Display settings' })).not.toBeInTheDocument()
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveFocus()
  })

  it('closes when keyboard focus leaves it, so it never covers the focused element', async () => {
    const { user, button } = await openMenu()
    await user.tab() // text size
    await user.tab() // high contrast
    await user.tab() // reset
    expect(screen.getByRole('button', { name: 'Reset to default' })).toHaveFocus()
    expect(screen.getByRole('group', { name: 'Display settings' })).toBeInTheDocument()

    await user.tab()
    expect(screen.getByLabelText('Language')).toHaveFocus()
    expect(screen.queryByRole('group', { name: 'Display settings' })).not.toBeInTheDocument()
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('stays open while focus moves back to the Display button', async () => {
    const { user, button } = await openMenu()
    await user.tab()
    await user.tab({ shift: true })
    expect(button).toHaveFocus()
    expect(screen.getByRole('group', { name: 'Display settings' })).toBeInTheDocument()
  })

  it('makes the text larger and remembers it', async () => {
    const { user } = await openMenu()
    expect(screen.getByRole('radio', { name: 'Normal' })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: 'Largest' }))
    expect(root.style.fontSize).toBe('150%')
    expect(loadDisplaySettings().textSize).toBe('largest')

    await user.click(screen.getByRole('radio', { name: 'Large' }))
    expect(root.style.fontSize).toBe('125%')
  })

  it('turns high contrast on and off and remembers it', async () => {
    const { user } = await openMenu()
    const toggle = screen.getByRole('switch', { name: /High contrast/ })

    await user.click(toggle)
    expect(toggle).toBeChecked()
    expect(root.dataset.contrast).toBe('high')
    expect(loadDisplaySettings().highContrast).toBe(true)

    await user.click(toggle)
    expect(root.dataset.contrast).toBeUndefined()
  })

  it('can be used with the keyboard alone', async () => {
    const user = userEvent.setup()
    renderWithProviders(<App />)
    screen.getByRole('button', { name: 'Display' }).focus()
    await user.keyboard('{Enter}')
    await user.tab()
    expect(screen.getByRole('radio', { name: 'Normal' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'Large' })).toBeChecked()
    expect(root.style.fontSize).toBe('125%')
    await user.tab()
    expect(screen.getByRole('switch', { name: /High contrast/ })).toHaveFocus()
    await user.keyboard(' ')
    expect(root.dataset.contrast).toBe('high')
  })

  it('resets both settings to the default', async () => {
    const { user } = await openMenu()
    await user.click(screen.getByRole('radio', { name: 'Largest' }))
    await user.click(screen.getByRole('switch', { name: /High contrast/ }))

    await user.click(screen.getByRole('button', { name: 'Reset to default' }))
    expect(root.style.fontSize).toBe('')
    expect(root.dataset.contrast).toBeUndefined()
    expect(screen.getByRole('radio', { name: 'Normal' })).toBeChecked()
  })

  it('starts with the saved settings', async () => {
    localStorage.setItem('display', JSON.stringify({ textSize: 'large', highContrast: true }))
    applyDisplaySettings(loadDisplaySettings())
    expect(root.style.fontSize).toBe('125%')
    expect(root.dataset.contrast).toBe('high')

    await openMenu()
    expect(screen.getByRole('radio', { name: 'Large' })).toBeChecked()
    expect(screen.getByRole('switch', { name: /High contrast/ })).toBeChecked()
  })

  it('ignores a damaged saved value', () => {
    localStorage.setItem('display', '{not json')
    expect(loadDisplaySettings()).toEqual({ textSize: 'normal', highContrast: false })
    localStorage.setItem('display', JSON.stringify({ textSize: 'huge', highContrast: 'yes' }))
    expect(loadDisplaySettings()).toEqual({ textSize: 'normal', highContrast: false })
  })

  it('is labelled in Malayalam', async () => {
    const user = userEvent.setup()
    renderWithProviders(<App />)
    await user.selectOptions(screen.getByLabelText('Language'), 'ml')
    await user.click(screen.getByRole('button', { name: 'ഡിസ്പ്ലേ' }))
    expect(screen.getByRole('radio', { name: 'ഏറ്റവും വലുത്' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: /ഉയർന്ന കോൺട്രാസ്റ്റ്/ })).toBeInTheDocument()
  })
})
