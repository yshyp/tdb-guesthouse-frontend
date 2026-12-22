import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { EmptyState, ErrorMessage, Spinner } from '../../components/Feedback'
import { clock } from '../../lib/clock'
import { getNights, toISTDateString } from '../../lib/dates'
import { getErrorMessage } from '../../lib/errors'
import { useGuestHouses, useRooms } from '../rooms/queries'
import { getRoomStatus } from '../rooms/roomStatus'
import { RoomTypeList } from '../rooms/RoomTypeList'
import { GuestHouseSelect, NightSelect } from '../rooms/Selectors'
import { BookingForm } from './BookingForm'

export function BookingPage() {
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

  if (guestHousesQuery.isPending) return <Spinner label="Loading guest houses…" />
  if (guestHousesQuery.isError) {
    return (
      <ErrorMessage
        message={getErrorMessage(guestHousesQuery.error)}
        onRetry={() => void guestHousesQuery.refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <GuestHouseSelect
          guestHouses={guestHouses}
          value={guestHouseId ?? ''}
          onChange={(id) => {
            // No `replace`: each change is a history entry, so Back restores the old choice.
            updateFilters({ gh: id, night })
            setRoomTypeId(null)
          }}
        />
        <NightSelect
          nights={nights}
          value={night}
          onChange={(date) => {
            if (guestHouseId) updateFilters({ gh: guestHouseId, night: date })
            setRoomTypeId(null)
          }}
        />
      </div>

      {roomsQuery.isPending && <Spinner label="Loading rooms…" />}
      {roomsQuery.isError && (
        <ErrorMessage message={getErrorMessage(roomsQuery.error)} onRetry={() => void roomsQuery.refetch()} />
      )}
      {roomsQuery.isSuccess && roomsQuery.data.length === 0 && (
        <EmptyState title="No rooms for this night" hint="Try another night or guest house." />
      )}
      {roomsQuery.isSuccess && roomsQuery.data.length > 0 && (
        <RoomTypeList rooms={roomsQuery.data} selectedId={selectedRoom?.roomTypeId ?? null} now={now} onSelect={setRoomTypeId}
          requested={selectedRoom ? { roomTypeId: selectedRoom.roomTypeId, rooms: requestedRooms } : null}
        />
      )}

      {selectedRoom && guestHouseId && (
        <BookingForm key={`${guestHouseId}|${night}|${selectedRoom.roomTypeId}`} guestHouseId={guestHouseId} date={night} room={selectedRoom} onRoomsChange={setRequestedRooms} />
      )}
    </div>
  )
}
