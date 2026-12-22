import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Booking, BookingRequest, RoomAvailability } from '../../api/types'
import { ErrorMessage } from '../../components/Feedback'
import { formatNight } from '../../lib/dates'
import { newIdempotencyKey } from '../../lib/idempotency'
import { getErrorMessage } from '../../lib/errors'
import { useCreateBooking } from './useCreateBooking'
import {
  maxBookable,
  normalizePhone,
  validateBooking,
  type BookingFormErrors,
  type BookingFormValues,
  type FieldError,
} from './validation'

const ERROR_TEXT: Record<FieldError, (remaining: number) => string> = {
  nameRequired: () => 'Enter your name.',
  nameTooShort: () => 'Name must be at least 2 characters.',
  phoneRequired: () => 'Enter your mobile number.',
  phoneInvalid: () => 'Enter a valid 10-digit Indian mobile number, for example 9876543210.',
  roomsRequired: () => 'Enter how many rooms you need.',
  roomsInvalid: () => 'Rooms must be a whole number of at least 1.',
  roomsTooMany: (remaining) => `You can book at most ${maxBookable(remaining)} room(s) for this night.`,
}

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
  /** Reports how many rooms the form currently asks for (0 when the value is not a whole number). */
  onRoomsChange: (rooms: number) => void
}

export function BookingForm({ guestHouseId, date, room, onRoomsChange }: BookingFormProps) {
  const [values, setValues] = useState<BookingFormValues>({ name: '', phone: '', rooms: '1' })
  const [errors, setErrors] = useState<BookingFormErrors>({})
  const [confirmed, setConfirmed] = useState<Booking | null>(null)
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
    if (Object.keys(found).length > 0) return

    if (inFlight.current) return
    inFlight.current = true

    const details = {
      guestHouseId,
      date,
      roomTypeId: room.roomTypeId,
      name: values.name.trim(),
      phone: normalizePhone(values.phone),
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
        setConfirmed(booking)
        // Only a success clears the form. After a failure the devotee keeps what they typed.
        setValues({ name: '', phone: '', rooms: '' })
      },
      onSettled: () => {
        inFlight.current = false
      },
    })
  }

  const errorText = (field: keyof BookingFormValues) => {
    const code = errors[field]
    return code ? ERROR_TEXT[code](room.remaining) : undefined
  }

  return (
    <div className="space-y-4">
      {confirmed && (
        <div role="status" className="rounded-md border border-green-700 bg-green-50 p-3 text-green-900">
          <p className="font-medium">Booking confirmed: {confirmed.id}</p>
          <p className="text-sm">
            {confirmed.rooms} × {confirmed.roomTypeName} at {confirmed.guestHouseName} on{' '}
            {formatNight(confirmed.date)}.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <h2 className="text-lg font-semibold">Book {room.name}</h2>

        <Field id="name" label="Full name" error={errorText('name')}>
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

        <Field id="phone" label="Mobile number" error={errorText('phone')} hint="10 digits, for example 9876543210">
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

        <Field
          id="rooms"
          label="Number of rooms"
          error={errorText('rooms')}
          hint={`${room.remaining} left, up to ${maxBookable(room.remaining)} per booking`}
        >
          {(a11y) => (
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Decrease rooms"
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
                aria-label="Increase rooms"
                onClick={() => stepRooms(1)}
                className="w-11 rounded-md border border-slate-400 bg-white text-lg font-medium hover:bg-slate-100"
              >
                +
              </button>
            </div>
          )}
        </Field>

        {mutation.isError && <ErrorMessage message={getErrorMessage(mutation.error)} />}

        <button
          type="submit"
          disabled={mutation.isPending}
          aria-busy={mutation.isPending}
          className="rounded-md bg-indigo-700 px-4 py-2 font-medium text-white hover:bg-indigo-800 disabled:opacity-60"
        >
          {mutation.isPending ? 'Booking…' : 'Book now'}
        </button>
      </form>
    </div>
  )
}
