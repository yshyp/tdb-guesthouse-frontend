import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { checkInBooking, staffFindBooking, staffSignIn } from '../../api/mockApi'
import { DEMO_STAFF_PIN } from '../../api/config'
import { ApiError, type Booking } from '../../api/types'
import { ErrorMessage } from '../../components/Feedback'
import { useLocale } from '../../i18n/useLocale'
import { formatDateTime, formatNight } from '../../lib/dates'
import { getErrorMessage } from '../../lib/errors'
import { isValidPassCode, normalizePassCode } from '../../lib/passCode'
import { PassCard } from '../bookings/PassCard'

const inputClass =
  'w-full rounded-md border border-slate-400 bg-white px-3 py-2 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600'
const primaryButton =
  'rounded-md bg-indigo-700 px-4 py-2 font-medium text-white hover:bg-indigo-800 disabled:opacity-60'

/**
 * Staff screen for the guest house desk. The session token lives only in this
 * component's state: closing the tab signs out, and nothing is left in storage.
 */
export function StaffPage() {
  const { t } = useTranslation()
  const locale = useLocale()
  const [token, setToken] = useState<string | null>(null)
  const [pin, setPin] = useState('')
  const [code, setCode] = useState('')
  const [codeInvalid, setCodeInvalid] = useState(false)
  const [booking, setBooking] = useState<Booking | null>(null)
  const [done, setDone] = useState<Booking | null>(null)

  // An expired or rejected session sends the user back to the PIN screen.
  function handleAuthLoss(error: unknown) {
    if (error instanceof ApiError && error.code === 'UNAUTHORIZED') {
      setToken(null)
      setBooking(null)
    }
  }

  const signIn = useMutation({
    mutationFn: staffSignIn,
    onSuccess: (newToken) => {
      setToken(newToken)
      setPin('')
      find.reset()
      checkIn.reset()
    },
  })
  const find = useMutation({
    mutationFn: (passCode: string) => staffFindBooking(token ?? '', passCode),
    onSuccess: (found) => {
      setBooking(found)
      setDone(null)
    },
    onError: handleAuthLoss,
  })
  const checkIn = useMutation({
    mutationFn: (passCode: string) => checkInBooking(token ?? '', passCode),
    onSuccess: (updated) => {
      setBooking(updated)
      setDone(updated)
      setCode('')
    },
    onError: handleAuthLoss,
  })

  function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pin.trim() === '') {
      document.getElementById('staff-pin')?.focus()
      return
    }
    signIn.mutate(pin.trim())
  }

  function handleFind(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const passCode = normalizePassCode(code)
    if (!isValidPassCode(passCode)) {
      setCodeInvalid(true)
      document.getElementById('staff-code')?.focus()
      return
    }
    setCodeInvalid(false)
    checkIn.reset()
    find.mutate(passCode)
  }

  const activeError = [checkIn.error, find.error, signIn.error].find((e) => e !== null)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{t('staff.heading')}</h2>
        {token && (
          <button
            type="button"
            onClick={() => {
              setToken(null)
              setBooking(null)
              setDone(null)
            }}
            className="rounded-md border border-slate-400 px-3 py-1.5 font-medium hover:bg-slate-100"
          >
            {t('staff.signOut')}
          </button>
        )}
      </div>

      {!token ? (
        <form onSubmit={handleSignIn} noValidate className="space-y-3">
          <div>
            <label htmlFor="staff-pin" className="mb-1 block font-medium">
              {t('staff.pinLabel')}
            </label>
            <input
              id="staff-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className={`${inputClass} w-48`}
            />
            {import.meta.env.DEV && (
              <p className="mt-1 text-sm text-slate-600">{t('staff.pinHint', { pin: DEMO_STAFF_PIN })}</p>
            )}
          </div>
          <button type="submit" disabled={signIn.isPending} aria-busy={signIn.isPending} className={primaryButton}>
            {t('staff.signIn')}
          </button>
        </form>
      ) : (
        <>
          <form onSubmit={handleFind} noValidate className="space-y-3">
            <div>
              <label htmlFor="staff-code" className="mb-1 block font-medium">
                {t('staff.codeLabel')}
              </label>
              <input
                id="staff-code"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value)}
                aria-invalid={codeInvalid}
                aria-describedby={codeInvalid ? 'staff-code-error' : undefined}
                className={`${inputClass} font-mono uppercase tracking-widest`}
              />
              {codeInvalid && (
                <p id="staff-code-error" className="mt-1 text-sm font-medium text-red-800">
                  {t('staff.codeInvalid')}
                </p>
              )}
            </div>
            <button type="submit" disabled={find.isPending} aria-busy={find.isPending} className={primaryButton}>
              {t('staff.find')}
            </button>
          </form>

          {booking && (
            <div className="rounded-md border border-slate-300 bg-white p-4">
              <p className="font-medium" lang="en">
                {booking.guestHouseName}
              </p>
              <p className="text-sm text-slate-700">
                {formatNight(booking.date, locale)} · <span lang="en">{booking.roomTypeName}</span> ·{' '}
                {t('bookings.rooms', { count: booking.rooms })}
              </p>
              <p className="text-sm text-slate-700">
                {t('staff.guest', { name: booking.name, phone: booking.phone })}
              </p>
              <PassCard booking={booking} />
              {booking.checkedInAt && (
                <p className="mt-2 text-sm font-medium text-indigo-900">
                  {t('bookings.checkedInAt', { time: formatDateTime(booking.checkedInAt, locale) })}
                </p>
              )}
              {booking.status === 'confirmed' && (
                <button
                  type="button"
                  onClick={() => checkIn.mutate(booking.passCode)}
                  disabled={checkIn.isPending}
                  aria-busy={checkIn.isPending}
                  className={`mt-3 ${primaryButton}`}
                >
                  {t('staff.checkIn')}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* Permanent live regions, so results and errors are announced. */}
      <div role="status">
        {done && (
          <p className="rounded-md border border-green-700 bg-green-50 p-3 font-medium text-green-900">
            {t('staff.done', { id: done.id })}
          </p>
        )}
      </div>
      <div role="alert">
        {activeError && <ErrorMessage live={false} message={getErrorMessage(activeError)} />}
      </div>
    </div>
  )
}
