import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Booking } from '../../api/types'
import { DownloadIcon } from '../../components/icons'
import { QrCodeSvg } from '../../components/QrCodeSvg'
import { ui } from '../../components/ui'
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
      className="mt-3 rounded-lg border border-slate-200 bg-white p-4 text-slate-900"
    >
      <div className="flex items-center gap-4">
        <div className="rounded-md border border-slate-200 p-1.5">
          <QrCodeSvg value={booking.passCode} size={96} title={t('bookings.qrTitle', { code: booking.passCode })} />
        </div>
        <div className="min-w-0">
          <h4 id={`pass-${booking.id}`} className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
            {t('bookings.passTitle')}
          </h4>
          <p className="mt-0.5 font-mono text-2xl font-bold tracking-widest text-slate-900" translate="no">
            {booking.passCode}
          </p>
        </div>
      </div>
      {showNote && <p className="mt-3 text-sm text-slate-600">{t('bookings.passKeep')}</p>}
      <button type="button" onClick={() => void handleDownload()} className={`mt-3 ${ui.buttonSecondary}`}>
        <DownloadIcon />
        {t('bookings.download')}
      </button>
      {downloadFailed && (
        <p role="alert" className="mt-1.5 text-sm font-medium text-red-700">
          {t('bookings.downloadError')}
        </p>
      )}
    </section>
  )
}
