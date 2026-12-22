import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { checkInBooking, staffFindBooking, staffSignIn } from '../../api/mockApi'
import { DEMO_STAFF_PIN } from '../../api/config'
import { ApiError, type Booking } from '../../api/types'
import { ErrorMessage } from '../../components/Feedback'
import { CheckCircleIcon } from '../../components/icons'
import { LocalizedName } from '../../components/LocalizedName'
import { ui } from '../../components/ui'
import { useLocale } from '../../i18n/useLocale'
import { formatDateTime, formatNight } from '../../lib/dates'
import { getErrorMessage } from '../../lib/errors'
import { isValidPassCode, normalizePassCode } from '../../lib/passCode'
import { PassCard } from '../bookings/PassCard'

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
        <h2 className={ui.pageTitle}>{t('staff.heading')}</h2>
        {token && (
          <button
            type="button"
            onClick={() => {
              setToken(null)
              setBooking(null)
              setDone(null)
            }}
            className={ui.buttonSecondary}
          >
            {t('staff.signOut')}
          </button>
        )}
      </div>

      {!token ? (
        <form onSubmit={handleSignIn} noValidate className={`${ui.panel} max-w-md space-y-4 p-4 sm:p-5`}>
          <div>
            <label htmlFor="staff-pin" className={ui.label}>
              {t('staff.pinLabel')}
            </label>
            <input
              id="staff-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className={`${ui.input} max-w-xs`}
            />
            {import.meta.env.DEV && (
              <p className={ui.hint}>{t('staff.pinHint', { pin: DEMO_STAFF_PIN })}</p>
            )}
          </div>
          <button type="submit" disabled={signIn.isPending} aria-busy={signIn.isPending} className={ui.buttonPrimary}>
            {t('staff.signIn')}
          </button>
        </form>
      ) : (
        <>
          <form onSubmit={handleFind} noValidate className={`${ui.panel} max-w-2xl space-y-4 p-4 sm:p-5`}>
            <div>
              <label htmlFor="staff-code" className={ui.label}>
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
                className={`${ui.input} font-mono uppercase tracking-widest`}
              />
              {codeInvalid && (
                <p id="staff-code-error" className={ui.error}>
                  {t('staff.codeInvalid')}
                </p>
              )}
            </div>
            <button type="submit" disabled={find.isPending} aria-busy={find.isPending} className={ui.buttonPrimary}>
              {t('staff.find')}
            </button>
          </form>

          {booking && (
            <div className={`${ui.panel} max-w-2xl p-4 sm:p-5`}>
              <p className="font-semibold text-slate-900">
                <LocalizedName text={booking.guestHouseName} />
              </p>
              <p className="text-sm text-slate-700">
                {formatNight(booking.date, locale)} · <LocalizedName text={booking.roomTypeName} /> ·{' '}
                {t('bookings.rooms', { count: booking.rooms })}
              </p>
              <p className="text-sm text-slate-700">
                {t('staff.guest', { name: booking.name, phone: booking.phone })}
              </p>
              <PassCard booking={booking} />
              {booking.checkedInAt && (
                <p className="mt-3 text-sm font-medium text-brand-800">
                  {t('bookings.checkedInAt', { time: formatDateTime(booking.checkedInAt, locale) })}
                </p>
              )}
              {booking.status === 'confirmed' && (
                <button
                  type="button"
                  onClick={() => checkIn.mutate(booking.passCode)}
                  disabled={checkIn.isPending}
                  aria-busy={checkIn.isPending}
                  className={`mt-3 ${ui.buttonPrimary}`}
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
          <p className="flex max-w-2xl items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-900">
            <CheckCircleIcon className="size-5 text-emerald-700" />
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
