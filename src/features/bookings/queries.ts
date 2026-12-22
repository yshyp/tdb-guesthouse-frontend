import { useQuery } from '@tanstack/react-query'
import { lookupBooking } from '../../api/mockApi'
import { ApiError } from '../../api/types'

export interface PassCredentials {
  passCode: string
  phoneLast4: string
}

export const bookingKey = (c: PassCredentials) => ['booking', c.passCode, c.phoneLast4] as const

/** The booking behind a pass. Disabled until the devotee has submitted the form. */
export function useBooking(credentials: PassCredentials | null) {
  return useQuery({
    queryKey: bookingKey(credentials ?? { passCode: '', phoneLast4: '' }),
    queryFn: () => lookupBooking(credentials?.passCode ?? '', credentials?.phoneLast4 ?? ''),
    enabled: credentials !== null,
    // Only a network failure is worth a second try. Retrying a wrong code would count
    // as two wrong attempts towards the lock.
    retry: (count, error) => error instanceof ApiError && error.code === 'NETWORK' && count < 1,
  })
}
