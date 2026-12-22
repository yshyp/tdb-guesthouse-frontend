import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Booking, BookingRequest, LocalizedText, RoomAvailability } from '../../api/types'
import { ErrorMessage } from '../../components/Feedback'
import { AlertIcon } from '../../components/icons'
import { LocalizedName } from '../../components/LocalizedName'
import { ui } from '../../components/ui'
import { useLocale, usePickText } from '../../i18n/useLocale'
import { formatNight } from '../../lib/dates'
import { newIdempotencyKey } from '../../lib/idempotency'
import { getErrorMessage } from '../../lib/errors'
import { formatINR } from '../../lib/money'
import { useCreateBooking } from './useCreateBooking'
import {
  maxBookable,
  normalizePhone,
  validateBooking,
  type BookingFormErrors,
  type BookingFormValues,
} from './validation'

interface FieldProps {
  id: string
  label: string
  error?: string
  hint?: string
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => React.ReactNode
}

/** Label + input + error text, wired together with aria-describedby. */
function Field({ id, label, error, hint, children }: FieldProps) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ')
  return (
    <div>
      <label htmlFor={id} className={ui.label}>
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy || undefined })}
      {hint && (
        <p id={`${id}-hint`} className={ui.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={ui.error}>
          <AlertIcon className="mt-0.5 size-4" />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}

const stepButton =
  'grid w-11 shrink-0 place-items-center rounded-md border border-slate-300 bg-white text-lg font-medium text-slate-700 shadow-xs hover:bg-slate-50'

interface BookingFormProps {
  guestHouseId: string
  /** Shown in the booking summary. */
  guestHouseName: LocalizedText
  date: string
  room: RoomAvailability
  /** Called with the confirmed booking after a successful submit. */
  onBooked: (booking: Booking) => void
  /** Reports how many rooms the form currently asks for (0 when the value is not a whole number). */
  onRoomsChange: (rooms: number) => void
}

export function BookingForm({ guestHouseId, guestHouseName, date, room, onBooked, onRoomsChange }: BookingFormProps) {
  const { t } = useTranslation()
  const locale = useLocale()
  const pick = usePickText()
  const [values, setValues] = useState<BookingFormValues>({ name: '', phone: '', email: '', rooms: '1' })
  const [errors, setErrors] = useState<BookingFormErrors>({})
  const mutation = useCreateBooking()
  // Layer 1: a flag in a ref changes immediately, before React re-renders, so a
  // fast second click/Enter cannot slip in while the first request is running.
  const inFlight = useRef(false)
  // Layer 3: the idempotency key lives in a ref so a retry of the SAME booking
  // reuses it. It is replaced when the request changes, and after success.
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null)

  // Tell the room list what is being requested, so it can show the count going down live.
  useEffect(() => {
    const rooms = Number(values.rooms)
    onRoomsChange(values.rooms.trim() !== '' && Number.isInteger(rooms) && rooms > 0 ? rooms : 0)
  }, [values.rooms, onRoomsChange])
  useEffect(() => () => onRoomsChange(0), [onRoomsChange])

  /** One click is exactly one room, kept between 1 and the most this night allows. */
  function stepRooms(delta: number) {
    const current = Number(values.rooms)
    const base = Number.isInteger(current) && current > 0 ? current : 0
    const next = Math.min(Math.max(base + delta, 1), maxBookable(room.remaining))
    update('rooms', String(next))
  }

  function update(field: keyof BookingFormValues, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validateBooking(values, room.remaining)
    setErrors(found)
    const firstInvalid = (['name', 'phone', 'email', 'rooms'] as const).find((field) => found[field])
    if (firstInvalid) {
      // Send keyboard and screen reader users straight to the first field that needs fixing.
      document.getElementById(firstInvalid)?.focus()
      return
    }

    if (inFlight.current) return
    inFlight.current = true

    const details = {
      guestHouseId,
      date,
      roomTypeId: room.roomTypeId,
      name: values.name.trim(),
      phone: normalizePhone(values.phone),
      email: values.email.trim(),
      rooms: Number(values.rooms),
    }
    const fingerprint = JSON.stringify(details)
    if (attempt.current?.fingerprint !== fingerprint) {
      attempt.current = { fingerprint, key: newIdempotencyKey() }
    }
    const request: BookingRequest = { ...details, idempotencyKey: attempt.current.key }

    mutation.mutate(request, {
      onSuccess: (booking) => {
        attempt.current = null // a new booking needs a new key
        onBooked(booking)
        // Only a success clears the form. After a failure the devotee keeps what they typed.
        setValues({ name: '', phone: '', email: '', rooms: '' })
      },
      onSettled: () => {
        inFlight.current = false
      },
    })
  }

  const errorText = (field: keyof BookingFormValues) => {
    const code = errors[field]
    return code ? t(`booking.fieldErrors.${code}`, { max: maxBookable(room.remaining) }) : undefined
  }

  // Display only: the server works out the real amount. Shown once the number of rooms is a whole number.
  const roomsCount = Number(values.rooms)
  const roomsValid = values.rooms.trim() !== '' && Number.isInteger(roomsCount) && roomsCount > 0
  const summaryRow = 'flex justify-between gap-4 py-1.5'

  return (
    <form onSubmit={handleSubmit} noValidate className={`${ui.panel} divide-y divide-slate-200`}>
      <div className="p-4 sm:p-5">
        <h3 className="text-base font-semibold text-slate-900">{t('booking.formTitle', { room: pick(room.name).value })}</h3>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <Field
          id="rooms"
          label={t('booking.rooms')}
          error={errorText('rooms')}
          hint={t('booking.roomsHint', { remaining: room.remaining, max: maxBookable(room.remaining) })}
        >
          {(a11y) => (
            <div className="flex gap-2">
              <button type="button" aria-label={t('booking.decrease')} onClick={() => stepRooms(-1)} className={stepButton}>
                −
              </button>
              <input
                {...a11y}
                type="text"
                inputMode="numeric"
                className={`${ui.input} text-center font-semibold tabular-nums`}
                value={values.rooms}
                onChange={(e) => update('rooms', e.target.value.replace(/\D/g, ''))}
              />
              <button type="button" aria-label={t('booking.increase')} onClick={() => stepRooms(1)} className={stepButton}>
                +
              </button>
            </div>
          )}
        </Field>

        <Field id="name" label={t('booking.name')} error={errorText('name')}>
          {(a11y) => (
            <input
              {...a11y}
              type="text"
              autoComplete="name"
              className={ui.input}
              value={values.name}
              onChange={(e) => update('name', e.target.value)}
            />
          )}
        </Field>

        <Field id="phone" label={t('booking.phone')} error={errorText('phone')} hint={t('booking.phoneHint')}>
          {(a11y) => (
            <input
              {...a11y}
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              className={ui.input}
              value={values.phone}
              onChange={(e) => update('phone', e.target.value)}
            />
          )}
        </Field>

        <Field id="email" label={t('booking.email')} error={errorText('email')} hint={t('booking.emailHint')}>
          {(a11y) => (
            <input
              {...a11y}
              type="email"
              autoComplete="email"
              className={ui.input}
              value={values.email}
              onChange={(e) => update('email', e.target.value)}
            />
          )}
        </Field>
      </div>

      <section aria-labelledby="booking-summary" className="bg-slate-50 p-4 text-sm sm:p-5">
        <h4 id="booking-summary" className="mb-2 font-semibold text-slate-900">
          {t('booking.summary')}
        </h4>
        <dl className="text-slate-700">
          <div className={summaryRow}>
            <dt>{t('rooms.guestHouse')}</dt>
            <dd className="text-right font-medium text-slate-900">
              <LocalizedName text={guestHouseName} />
            </dd>
          </div>
          <div className={summaryRow}>
            <dt>{t('rooms.night')}</dt>
            <dd className="text-right font-medium text-slate-900">{formatNight(date, locale)}</dd>
          </div>
          <div className={summaryRow}>
            <dt>{t('rooms.roomType')}</dt>
            <dd className="text-right font-medium text-slate-900">
              <LocalizedName text={room.name} />
            </dd>
          </div>
          <div className={summaryRow}>
            <dt>{t('booking.summaryRate')}</dt>
            <dd className="text-right font-medium text-slate-900 tabular-nums">
              {roomsValid ? `${formatINR(room.pricePerNight)} × ${roomsCount}` : formatINR(room.pricePerNight)}
            </dd>
          </div>
          <div className={`${summaryRow} mt-1 border-t border-slate-200 pt-3`}>
            <dt className="font-semibold text-slate-900">
              {t('booking.total')}
              <span className="block text-xs font-normal text-slate-600">{t('booking.totalNote')}</span>
            </dt>
            <dd className="text-right text-lg font-semibold text-slate-900 tabular-nums">
              {roomsValid ? formatINR(room.pricePerNight * roomsCount) : '—'}
            </dd>
          </div>
        </dl>
      </section>

      <div className="space-y-3 p-4 sm:p-5">
        {/* Always in the page, so screen readers announce text that is added to it. */}
        <div role="alert">
          {mutation.isError && <ErrorMessage live={false} message={getErrorMessage(mutation.error)} />}
        </div>
        <button
          type="submit"
          disabled={mutation.isPending}
          aria-busy={mutation.isPending}
          className={`${ui.buttonPrimary} w-full`}
        >
          {mutation.isPending ? t('booking.submitting') : t('booking.submit')}
        </button>
      </div>
    </form>
  )
}
