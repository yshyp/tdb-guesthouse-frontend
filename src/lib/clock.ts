/**
 * A tiny injectable clock. Production code calls `clock.now()` instead of
 * `new Date()`, so tests can freeze time without fake timers (which would also
 * freeze the mock API's setTimeout delays).
 */
let override: Date | null = null

export const clock = {
  now: (): Date => (override ? new Date(override) : new Date()),
}

/** Test helper: pin the clock. Pass `null` to go back to real time. */
export function setClock(date: Date | null): void {
  override = date
}
