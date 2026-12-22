import { QRCodeSVG } from 'qrcode.react'
import { useTranslation } from 'react-i18next'
import type { Booking } from '../../api/types'

/**
 * The booking pass: the code in large type (to read out or write down) and the
 * same code as a QR for staff to scan. The QR holds only the code, never personal data.
 */
export function PassCard({ booking, showNote = false }: { booking: Booking; showNote?: boolean }) {
  const { t } = useTranslation()
  return (
    <section
      aria-labelledby={`pass-${booking.id}`}
      className="mt-3 flex flex-wrap items-center gap-4 rounded-md border border-dashed border-indigo-400 bg-indigo-50 p-3"
    >
      <QRCodeSVG
        value={booking.passCode}
        size={112}
        marginSize={2}
        title={t('bookings.qrTitle', { code: booking.passCode })}
      />
      <div className="min-w-0 flex-1">
        <h4 id={`pass-${booking.id}`} className="text-sm font-medium text-indigo-900">
          {t('bookings.passTitle')}
        </h4>
        <p className="font-mono text-2xl font-bold tracking-widest" translate="no">
          {booking.passCode}
        </p>
        {showNote && <p className="mt-1 text-sm text-slate-700">{t('bookings.passKeep')}</p>}
      </div>
    </section>
  )
}
