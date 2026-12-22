import { ApiError } from '../api/types'

/** Turns anything thrown by the API into a sentence a devotee can act on. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'NETWORK':
        return 'The network request failed. Please check your connection and try again.'
      case 'NOT_ENOUGH_ROOMS':
        return 'Someone else just booked these rooms. Fewer rooms are left now; please choose a smaller number.'
      case 'CHECKIN_PASSED':
        return 'Check-in time for this night has passed, so it can no longer be changed.'
      case 'NOT_FOUND':
        return 'We could not find that item. Please refresh and try again.'
      case 'INVALID_REQUEST':
        return 'Some details were not accepted. Please check the form and try again.'
    }
  }
  return 'Something went wrong. Please try again.'
}
