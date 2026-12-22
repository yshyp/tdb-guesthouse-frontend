import { useMutation, useQueryClient } from '@tanstack/react-query'
import { cancelBooking } from '../../api/mockApi'
import type { Booking } from '../../api/types'
import { roomsKey } from '../rooms/queries'
import { bookingsKey } from './queries'

const CANCEL_KEY = ['cancelBooking'] as const

/**
 * Cancel with an optimistic update: the row shows "Cancelled" immediately, and
 * goes back to "Confirmed" if the server refuses or the network fails.
 */
export function useCancelBooking(phone: string) {
  const queryClient = useQueryClient()
  const key = bookingsKey(phone)

  return useMutation({
    mutationKey: CANCEL_KEY,
    mutationFn: (booking: Booking) => cancelBooking(booking.id),

    onMutate: async (booking) => {
      // A refetch that finishes after our optimistic write would overwrite it, so stop them.
      await queryClient.cancelQueries({ queryKey: key })
      queryClient.setQueryData<Booking[]>(key, (list) =>
        list?.map((b) => (b.id === booking.id ? { ...b, status: 'cancelled' } : b)),
      )
    },

    // Undo only THIS booking. Restoring a whole-list snapshot would also undo
    // other cancellations that are still waiting for their answer.
    // The caller shows the error (role="alert").
    onError: (_error, booking) => {
      queryClient.setQueryData<Booking[]>(key, (list) =>
        list?.map((b) => (b.id === booking.id ? booking : b)),
      )
    },

    // Success or failure, the server is the truth: reload the list and the room counts.
    onSettled: (_data, _error, booking) => {
      void queryClient.invalidateQueries({ queryKey: roomsKey(booking.guestHouseId, booking.date) })
      // Reload the list only when no other cancel is still waiting (this one counts as 1).
      // Otherwise the refetch would show that other booking as Confirmed again.
      if (queryClient.isMutating({ mutationKey: CANCEL_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: key })
      }
    },
  })
}
