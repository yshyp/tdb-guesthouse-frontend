import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createBooking } from '../../api/mockApi'
import type { RoomAvailability } from '../../api/types'
import { roomsKey } from '../rooms/queries'

export function useCreateBooking() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createBooking,
    onSuccess: (booking) => {
      const key = roomsKey(booking.guestHouseId, booking.date)
      // The server confirmed the booking, so update the cached count right away
      // (8 -> 6) instead of waiting for a refetch that could itself fail...
      queryClient.setQueryData<RoomAvailability[]>(key, (rooms) =>
        rooms?.map((room) =>
          room.roomTypeId === booking.roomTypeId
            ? { ...room, remaining: Math.max(0, room.remaining - booking.rooms) }
            : room,
        ),
      )
      // ...then re-sync with the server in the background.
      void queryClient.invalidateQueries({ queryKey: key })
    },
  })
}
