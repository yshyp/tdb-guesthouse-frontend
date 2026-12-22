import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Booking } from '../../api/types'
import { QrCodeSvg } from '../../components/QrCodeSvg'
import { useLocale } from '../../i18n/useLocale'
import { downloadPassImage } from '../../lib/passImage'

/**
 * The booking pass: the code in large type (to read out or write down), the same
 * code as a QR for staff to scan, and a button to save it as a picture.
 * The QR holds only the code, never personal data.
 */
export function PassCard({ booking, showNote = false }: { booking: Booking; showNote?: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const [downloadFailed, setDownloadFailed] = useState(false)

  async function handleDownload() {
    try {
      setDownloadFailed(false)
      await downloadPassImage(booking, locale, t)
    } catch {
      setDownloadFailed(true)
    }
  }

  return (
    <section
      aria-labelledby={`pass-${booking.id}`}
      className="mt-3 flex flex-wrap items-center gap-4 rounded-md border border-dashed border-indigo-400 bg-indigo-50 p-3"
    >
      <QrCodeSvg value={booking.passCode} size={112} title={t('bookings.qrTitle', { code: booking.passCode })} />
      <div className="min-w-0 flex-1">
        <h4 id={`pass-${booking.id}`} className="text-sm font-medium text-indigo-900">
          {t('bookings.passTitle')}
        </h4>
        <p className="font-mono text-2xl font-bold tracking-widest" translate="no">
          {booking.passCode}
        </p>
        {showNote && <p className="mt-1 text-sm text-slate-700">{t('bookings.passKeep')}</p>}
        <button
          type="button"
          onClick={() => void handleDownload()}
          className="mt-2 rounded-md border border-indigo-700 px-3 py-1.5 text-sm font-medium text-indigo-900 hover:bg-indigo-100"
        >
          {t('bookings.download')}
        </button>
        {downloadFailed && (
          <p role="alert" className="mt-1 text-sm font-medium text-red-800">
            {t('bookings.downloadError')}
          </p>
        )}
      </div>
    </section>
  )
}
