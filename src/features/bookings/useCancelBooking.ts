import { useMutation, useQueryClient } from '@tanstack/react-query'
import { cancelBooking } from '../../api/mockApi'
import type { Booking } from '../../api/types'
import { roomsKey } from '../rooms/queries'
import { bookingsKey } from './queries'

/**
 * Cancel with an optimistic update: the row shows "Cancelled" immediately, and
 * goes back to "Confirmed" if the server refuses or the network fails.
 */
export function useCancelBooking(phone: string) {
  const queryClient = useQueryClient()
  const key = bookingsKey(phone)

  return useMutation({
    mutationFn: (booking: Booking) => cancelBooking(booking.id),

    onMutate: async (booking) => {
      // A refetch that finishes after our optimistic write would overwrite it, so stop them.
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<Booking[]>(key)
      queryClient.setQueryData<Booking[]>(key, (list) =>
        list?.map((b) => (b.id === booking.id ? { ...b, status: 'cancelled' } : b)),
      )
      return { previous }
    },

    // Put the snapshot back. The caller shows the error (role="alert").
    onError: (_error, _booking, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
    },

    // Success or failure, the server is the truth: reload the list and the room counts.
    onSettled: (_data, _error, booking) => {
      void queryClient.invalidateQueries({ queryKey: key })
      void queryClient.invalidateQueries({ queryKey: roomsKey(booking.guestHouseId, booking.date) })
    },
  })
}
