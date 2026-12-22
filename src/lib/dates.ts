/**
 * Date helpers. A "night" is an IST calendar date string, `YYYY-MM-DD`.
 * Everything shown to the user is formatted with timeZone 'Asia/Kolkata', so the
 * output does not depend on the device's timezone.
 */
export const IST = 'Asia/Kolkata'
export const NIGHTS_COUNT = 7

/** The IST calendar date (`YYYY-MM-DD`) of an instant. 'en-CA' formats as ISO. */
export function toISTDateString(instant: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant)
}

/** Add whole days to a `YYYY-MM-DD` string (done in UTC, so no DST surprises). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** The ISO instant for a wall-clock time (`HH:mm`) on an IST date. */
export function istInstant(date: string, time: string): string {
  return new Date(`${date}T${time}:00+05:30`).toISOString()
}

/** The bookable nights: tonight and the next six. */
export function getNights(now: Date): string[] {
  const today = toISTDateString(now)
  return Array.from({ length: NIGHTS_COUNT }, (_, i) => addDays(today, i))
}

export function formatNight(date: string, locale = 'en-IN'): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: IST,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${date}T00:00:00+05:30`))
}

export function formatTime(iso: string, locale = 'en-IN'): string {
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: IST,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
  return `${time} IST`
}

export function formatDateTime(iso: string, locale = 'en-IN'): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: IST,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso)) + ' IST'
}
