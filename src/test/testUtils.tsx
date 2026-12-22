import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { configureMockApi, resetMockApiConfig } from '../api/config'
import { resetDb } from '../api/mockDb'
import i18n from '../i18n'
import { setClock } from '../lib/clock'
import { createQueryClient } from '../lib/queryClient'

/** 09:30 IST on 22 Dec 2026: before the 14:00 check-in, so tonight is bookable. */
export const TEST_NOW = new Date('2026-12-22T04:00:00Z')

/** Fast, reliable network + a frozen clock + a fresh database. Call in beforeEach. */
export function setupMockWorld(): void {
  setClock(TEST_NOW)
  configureMockApi({ minDelayMs: 0, maxDelayMs: 0, failureRate: 0, failAfterCommitRate: 0 })
  resetDb()
  localStorage.clear()
  document.documentElement.style.fontSize = ''
  delete document.documentElement.dataset.contrast
  void i18n.changeLanguage('en')
}

export function teardownMockWorld(): void {
  setClock(null)
  resetMockApiConfig()
}

export function renderWithProviders(ui: ReactElement, initialUrl = '/') {
  const client = createQueryClient({ retry: false })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialUrl]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}
