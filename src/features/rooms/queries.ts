import { useQuery } from '@tanstack/react-query'
import { getGuestHouses, getRooms } from '../../api/mockApi'

export const guestHousesKey = ['guestHouses'] as const
export const roomsKey = (guestHouseId: string, date: string) =>
  ['rooms', guestHouseId, date] as const

/** Guest houses almost never change, so cache them for the whole session. */
export function useGuestHouses() {
  return useQuery({
    queryKey: guestHousesKey,
    queryFn: getGuestHouses,
    staleTime: Infinity,
  })
}

/**
 * Rooms for one (guest house, night). The pair is the query key, so every
 * selection has its own cache entry: switching back to a night we already
 * loaded is instant and makes no request.
 */
export function useRooms(guestHouseId: string | undefined, date: string) {
  return useQuery({
    queryKey: roomsKey(guestHouseId ?? '', date),
    // TanStack Query aborts `signal` when the key changes, so old requests are cancelled.
    queryFn: ({ signal }) => getRooms(guestHouseId ?? '', date, signal),
    enabled: guestHouseId !== undefined,
    staleTime: 30_000,
  })
}
