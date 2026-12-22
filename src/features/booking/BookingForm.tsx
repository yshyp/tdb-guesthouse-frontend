import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Booking, BookingRequest, RoomAvailability } from '../../api/types'
import { ErrorMessage } from '../../components/Feedback'
import { newIdempotencyKey } from '../../lib/idempotency'
import { getErrorMessage } from '../../lib/errors'
import { useCreateBooking } from './useCreateBooking'
import {
  maxBookable,
  normalizePhone,
  validateBooking,
  type BookingFormErrors,
  type BookingFormValues,
} from './validation'

const inputClass =
  'w-full rounded-md border border-slate-400 bg-white px-3 py-2 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600'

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
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy || undefined })}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-slate-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-medium text-red-800">
          {error}
        </p>
      )}
    </div>
  )
}

interface BookingFormProps {
  guestHouseId: string
  date: string
  room: RoomAvailability
  /** Called with the confirmed booking after a successful submit. */
  onBooked: (booking: Booking) => void
  /** Reports how many rooms the form currently asks for (0 when the value is not a whole number). */
  onRoomsChange: (rooms: number) => void
}

export function BookingForm({ guestHouseId, date, room, onBooked, onRoomsChange }: BookingFormProps) {
  const { t } = useTranslation()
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

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <h3 className="text-lg font-semibold">{t('booking.formTitle', { room: room.name })}</h3>

        <Field id="name" label={t('booking.name')} error={errorText('name')}>
          {(a11y) => (
            <input
              {...a11y}
              type="text"
              autoComplete="name"
              className={inputClass}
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
              className={inputClass}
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
              className={inputClass}
              value={values.email}
              onChange={(e) => update('email', e.target.value)}
            />
          )}
        </Field>

        <Field
          id="rooms"
          label={t('booking.rooms')}
          error={errorText('rooms')}
          hint={t('booking.roomsHint', { remaining: room.remaining, max: maxBookable(room.remaining) })}
        >
          {(a11y) => (
            <div className="flex gap-2">
              <button
                type="button"
                aria-label={t('booking.decrease')}
                onClick={() => stepRooms(-1)}
                className="w-11 rounded-md border border-slate-400 bg-white text-lg font-medium hover:bg-slate-100"
              >
                −
              </button>
              <input
                {...a11y}
                type="text"
                inputMode="numeric"
                className={`${inputClass} text-center`}
                value={values.rooms}
                onChange={(e) => update('rooms', e.target.value.replace(/\D/g, ''))}
              />
              <button
                type="button"
                aria-label={t('booking.increase')}
                onClick={() => stepRooms(1)}
                className="w-11 rounded-md border border-slate-400 bg-white text-lg font-medium hover:bg-slate-100"
              >
                +
              </button>
            </div>
          )}
        </Field>

        {/* Always in the page, so screen readers announce text that is added to it. */}
        <div role="alert">
          {mutation.isError && <ErrorMessage live={false} message={getErrorMessage(mutation.error)} />}
        </div>

        <button
          type="submit"
          disabled={mutation.isPending}
          aria-busy={mutation.isPending}
          className="rounded-md bg-indigo-700 px-4 py-2 font-medium text-white hover:bg-indigo-800 disabled:opacity-60"
        >
          {mutation.isPending ? t('booking.submitting') : t('booking.submit')}
        </button>
      </form>
    </div>
  )
}
