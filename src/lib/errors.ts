import i18n from '../i18n'
import { ApiError } from '../api/types'

/** Turns anything thrown by the API into a sentence a devotee can act on, in the current language. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'NETWORK':
        return i18n.t('errors.network')
      case 'NOT_ENOUGH_ROOMS':
        return i18n.t('errors.notEnoughRooms')
      case 'CHECKIN_PASSED':
        return i18n.t('errors.checkInPassed')
      case 'NOT_FOUND':
        return i18n.t('errors.notFound')
      case 'INVALID_REQUEST':
        return i18n.t('errors.invalid')
      case 'UNAUTHORIZED':
        return i18n.t('errors.unauthorized')
      case 'RATE_LIMITED':
        return i18n.t('errors.rateLimited')
      case 'INVALID_STATE':
        return i18n.t('errors.invalidState')
    }
  }
  return i18n.t('errors.generic')
}
