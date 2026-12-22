import { useQuery } from '@tanstack/react-query'
import { getBookings } from '../../api/mockApi'

export const bookingsKey = (phone: string) => ['bookings', phone] as const

/** Bookings of one phone number. Disabled until a phone has been submitted. */
export function useBookings(phone: string | null) {
  return useQuery({
    queryKey: bookingsKey(phone ?? ''),
    queryFn: () => getBookings(phone ?? ''),
    enabled: phone !== null,
  })
}
