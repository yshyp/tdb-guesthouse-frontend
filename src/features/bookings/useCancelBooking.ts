import { useMutation, useQueryClient } from '@tanstack/react-query'
import { cancelBooking } from '../../api/mockApi'
import type { Booking } from '../../api/types'
import { roomsKey } from '../rooms/queries'
import { bookingKey, type PassCredentials } from './queries'

/**
 * Cancel with an optimistic update: the pass shows "Cancelled" immediately, and
 * goes back to "Confirmed" if the server refuses or the network fails.
 * There is one booking on screen, so restoring a snapshot of it is safe.
 */
export function useCancelBooking(credentials: PassCredentials | null) {
  const queryClient = useQueryClient()
  const key = bookingKey(credentials ?? { passCode: '', phoneLast4: '' })

  return useMutation({
    mutationFn: (_booking: Booking) => {
      if (!credentials) throw new Error('No credentials')
      return cancelBooking(credentials.passCode, credentials.phoneLast4)
    },

    onMutate: async () => {
      // A refetch that finishes after our optimistic write would overwrite it, so stop them.
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<Booking>(key)
      queryClient.setQueryData<Booking>(key, (b) => (b ? { ...b, status: 'cancelled' } : b))
      return { previous }
    },

    // Put the snapshot back. The caller shows the error (role="alert").
    onError: (_error, _booking, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
    },

    // Success or failure, the server is the truth: reload the booking and the room counts.
    onSettled: (_data, _error, booking) => {
      void queryClient.invalidateQueries({ queryKey: key })
      void queryClient.invalidateQueries({ queryKey: roomsKey(booking.guestHouseId, booking.date) })
    },
  })
}
