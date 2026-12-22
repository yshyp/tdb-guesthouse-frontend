/**
 * Booking pass codes look like `KR7-4PM`. The alphabet leaves out characters that
 * are easy to mix up when read aloud or copied by hand: I, L, O, 0 and 1.
 */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const GROUP = 3

/** A random code. Uses crypto, so codes cannot be guessed from earlier ones. */
export function generatePassCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(GROUP * 2))
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length])
  return `${chars.slice(0, GROUP).join('')}-${chars.slice(GROUP).join('')}`
}

/** Accepts `kr7 4pm`, `KR74PM` or `kr7-4pm` and returns `KR7-4PM`. Anything else comes back cleaned but unchanged in shape. */
export function normalizePassCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return clean.length === GROUP * 2 ? `${clean.slice(0, GROUP)}-${clean.slice(GROUP)}` : clean
}

export function isValidPassCode(code: string): boolean {
  return new RegExp(`^[${ALPHABET}]{${GROUP}}-[${ALPHABET}]{${GROUP}}$`).test(code)
}
