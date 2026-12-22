/**
 * Behaviour of the fake network. Defaults match the brief: 200-1500 ms delay and
 * a 20% failure rate. The failure rate can be overridden without code changes:
 *   VITE_MOCK_FAILURE_RATE=1 npm run dev   (every call fails)
 *   VITE_MOCK_FAILURE_RATE=0 npm run dev   (never fails)
 */
export interface MockApiConfig {
  minDelayMs: number
  maxDelayMs: number
  /** Probability from 0 to 1 that a call fails with a network error. */
  failureRate: number
  /**
   * Probability that a booking is SAVED on the server but the client still gets a
   * network error (the reply got lost). This is why retries need an idempotency key.
   */
  failAfterCommitRate: number
}

function readEnvFailureRate(): number | undefined {
  const raw: unknown = import.meta.env.VITE_MOCK_FAILURE_RATE
  if (typeof raw !== 'string' || raw.trim() === '') return undefined
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : undefined
}

const DEFAULTS: MockApiConfig = {
  minDelayMs: 200,
  maxDelayMs: 1500,
  failureRate: readEnvFailureRate() ?? 0.2,
  failAfterCommitRate: 0.1,
}

/** Demo PIN for the staff page. A real system would use real accounts. */
export const DEMO_STAFF_PIN = '2468'

export const mockApiConfig: MockApiConfig = { ...DEFAULTS }

export function configureMockApi(overrides: Partial<MockApiConfig>): void {
  Object.assign(mockApiConfig, overrides)
}

export function resetMockApiConfig(): void {
  Object.assign(mockApiConfig, DEFAULTS)
}
