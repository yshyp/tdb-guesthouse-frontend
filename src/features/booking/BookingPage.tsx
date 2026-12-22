import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import type { Booking } from '../../api/types'
import { EmptyState, ErrorMessage, Spinner } from '../../components/Feedback'
import { CheckCircleIcon } from '../../components/icons'
import { ui } from '../../components/ui'
import { useLocale, usePickText } from '../../i18n/useLocale'
import { clock } from '../../lib/clock'
import { formatNight, getNights, toISTDateString } from '../../lib/dates'
import { getErrorMessage } from '../../lib/errors'
import { useGuestHouses, useRooms } from '../rooms/queries'
import { getRoomStatus } from '../rooms/roomStatus'
import { RoomTypeList } from '../rooms/RoomTypeList'
import { GuestHouseSelect, NightSelect } from '../rooms/Selectors'
import { PassCard } from '../bookings/PassCard'
import { BookingForm } from './BookingForm'

/** `anil@example.com` becomes `a***@example.com`, so the screen does not show a whole address. */
function maskEmail(email: string): string {
  const [name = '', domain = ''] = email.split('@')
  return `${name.slice(0, 1)}***@${domain}`
}

export function BookingPage() {
  const { t } = useTranslation()
  const locale = useLocale()
  const pick = usePickText()
  const now = clock.now()
  const nights = getNights(now)
  const guestHousesQuery = useGuestHouses()
  // The URL is the source of truth for the filters: /?gh=pamba&night=2026-12-23
  const [searchParams, setSearchParams] = useSearchParams()

  // Update only gh/night and keep every other param on the link.
  function updateFilters(next: { gh: string; night: string }, replace = false) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev)
        params.set('gh', next.gh)
        params.set('night', next.night)
        return params
      },
      { replace },
    )
  }
  const [roomTypeId, setRoomTypeId] = useState<string | null>(null)
  const [requestedRooms, setRequestedRooms] = useState(0)
  const [confirmed, setConfirmed] = useState<Booking | null>(null)
  const confirmationHeading = useRef<HTMLHeadingElement>(null)

  // After a successful booking, move focus to the confirmation so a keyboard or
  // screen reader user lands on the result instead of being left on a vanished button.
  useEffect(() => {
    if (confirmed) confirmationHeading.current?.focus()
  }, [confirmed])

  const guestHouses = guestHousesQuery.data ?? []
  const ghParam = searchParams.get('gh')
  const nightParam = searchParams.get('night')
  // An unknown or missing value falls back to a default instead of breaking the page.
  const guestHouseId = guestHouses.find((g) => g.id === ghParam)?.id ?? guestHouses[0]?.id
  const night = nights.find((n) => n === nightParam) ?? toISTDateString(now)

  // Write the fallback back into the URL with `replace`, so it adds no history entry.
  useEffect(() => {
    if (guestHouseId === undefined) return
    if (ghParam !== guestHouseId || nightParam !== night) {
      updateFilters({ gh: guestHouseId, night }, true)
    }
  }, [ghParam, nightParam, guestHouseId, night]) // eslint-disable-line react-hooks/exhaustive-deps
  const roomsQuery = useRooms(guestHouseId, night)

  // Only a room that is still bookable counts as selected.
  const selectedRoom =
    roomsQuery.data?.find((r) => r.roomTypeId === roomTypeId && getRoomStatus(r, now) === 'available') ?? null

  if (guestHousesQuery.isPending) return <Spinner label={t('rooms.loadingGuestHouses')} />
  if (guestHousesQuery.isError) {
    return (
      <ErrorMessage
        message={getErrorMessage(guestHousesQuery.error)}
        onRetry={() => void guestHousesQuery.refetch()}
      />
    )
  }

  const guestHouseName = guestHouses.find((g) => g.id === guestHouseId)?.name ?? { en: '', ml: '' }

  return (
    <div className="space-y-6">
      <h2 className={ui.pageTitle}>{t('booking.heading')}</h2>

      {/* Two columns from large screens up: choices on the left, details on the right. One column on phones. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div className="space-y-6">
          <div className={`${ui.panel} grid gap-4 p-4 sm:grid-cols-2 sm:p-5`}>
            <GuestHouseSelect
              guestHouses={guestHouses}
              value={guestHouseId ?? ''}
              onChange={(id) => {
                // No `replace`: each change is a history entry, so Back restores the old choice.
                updateFilters({ gh: id, night })
                setRoomTypeId(null)
                setConfirmed(null)
              }}
            />
            <NightSelect
              nights={nights}
              value={night}
              onChange={(date) => {
                if (guestHouseId) updateFilters({ gh: guestHouseId, night: date })
                setRoomTypeId(null)
                setConfirmed(null)
              }}
            />
          </div>

          {roomsQuery.isPending && <Spinner label={t('rooms.loading')} />}
          {roomsQuery.isError && (
            <ErrorMessage message={getErrorMessage(roomsQuery.error)} onRetry={() => void roomsQuery.refetch()} />
          )}
          {roomsQuery.isSuccess && roomsQuery.data.length === 0 && (
            <EmptyState title={t('rooms.emptyTitle')} hint={t('rooms.emptyHint')} />
          )}
          {roomsQuery.isSuccess && roomsQuery.data.length > 0 && (
            <RoomTypeList
              rooms={roomsQuery.data}
              selectedId={selectedRoom?.roomTypeId ?? null}
              now={now}
              onSelect={(id) => {
                setRoomTypeId(id)
                setConfirmed(null)
              }}
              requested={selectedRoom ? { roomTypeId: selectedRoom.roomTypeId, rooms: requestedRooms } : null}
            />
          )}
        </div>

        <aside className="lg:sticky lg:top-6">
          {/* A permanent live region: it is in the page before any booking, so screen readers announce what appears in it. */}
          <div role="status">
            {confirmed && (
              <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 sm:p-5">
                <div className="flex items-start gap-2">
                  <CheckCircleIcon className="mt-0.5 size-5 text-emerald-700" />
                  <h3 ref={confirmationHeading} tabIndex={-1} className="text-base font-semibold">
                    {t('booking.confirmedTitle', { id: confirmed.id })}
                  </h3>
                </div>
                <p className="mt-1">
                  {t('booking.confirmedDetail', {
                    rooms: confirmed.rooms,
                    room: pick(confirmed.roomTypeName).value,
                    guestHouse: pick(confirmed.guestHouseName).value,
                    date: formatNight(confirmed.date, locale),
                  })}
                </p>
                <PassCard booking={confirmed} showNote />
                <p className="mt-3">{t('booking.sentSms', { phone: `••••••${confirmed.phone.slice(-4)}` })}</p>
                {confirmed.email && <p>{t('booking.sentEmail', { email: maskEmail(confirmed.email) })}</p>}
              </div>
            )}
          </div>

          {selectedRoom && guestHouseId ? (
            <BookingForm
              key={`${guestHouseId}|${night}|${selectedRoom.roomTypeId}`}
              guestHouseId={guestHouseId}
              guestHouseName={guestHouseName}
              date={night}
              room={selectedRoom}
              onBooked={setConfirmed}
              onRoomsChange={setRequestedRooms}
            />
          ) : (
            !confirmed && (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
                {t('booking.selectPrompt')}
              </div>
            )
          )}
        </aside>
      </div>
    </div>
  )
}
