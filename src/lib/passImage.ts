import type { TFunction } from 'i18next'
import type { Booking } from '../api/types'
import { formatDateTime, formatNight } from './dates'
import { pickText } from './localized'
import { qrPath } from './qr'

export const PASS_WIDTH = 600
export const PASS_HEIGHT = 780

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * The pass as a standalone SVG picture: QR, code and the booking details. SVG is
 * text, so it can be built anywhere (browser, tests, the mock "mail server") and
 * stays sharp when printed. The guest's phone number is left off on purpose.
 */
export function buildPassSvg(booking: Booking, locale: string, t: TFunction): string {
  const { path, viewSize } = qrPath(booking.passCode)
  const lines = [
    pickText(booking.guestHouseName, locale).value,
    `${formatNight(booking.date, locale)} · ${pickText(booking.roomTypeName, locale).value} · ${t('bookings.rooms', { count: booking.rooms })}`,
    t('rooms.checkIn', { time: formatDateTime(booking.checkInAt, locale) }),
    t('bookings.passGuest', { name: booking.name }),
  ]
  const text = lines
    .map((line, i) => `<text x="300" y="${528 + i * 36}" font-size="22" text-anchor="middle" fill="#1e293b">${esc(line)}</text>`)
    .join('')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PASS_WIDTH}" height="${PASS_HEIGHT}" viewBox="0 0 ${PASS_WIDTH} ${PASS_HEIGHT}" ` +
    `font-family="'Noto Sans Malayalam','Nirmala UI',system-ui,sans-serif">` +
    `<rect width="${PASS_WIDTH}" height="${PASS_HEIGHT}" fill="#fff"/>` +
    `<rect x="12" y="12" width="${PASS_WIDTH - 24}" height="${PASS_HEIGHT - 24}" rx="20" fill="#eef2ff" stroke="#4338ca" stroke-width="3" stroke-dasharray="10 8"/>` +
    `<text x="300" y="72" font-size="32" font-weight="700" text-anchor="middle" fill="#312e81">${esc(t('bookings.passTitle'))}</text>` +
    `<svg x="140" y="100" width="320" height="320" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges">` +
    `<rect width="${viewSize}" height="${viewSize}" fill="#fff"/><path d="${path}" fill="#000"/></svg>` +
    `<text x="300" y="480" font-size="52" font-weight="700" font-family="ui-monospace,Consolas,monospace" letter-spacing="6" text-anchor="middle" fill="#0f172a">${esc(booking.passCode)}</text>` +
    text +
    `<text x="300" y="716" font-size="18" text-anchor="middle" fill="#475569">${esc(t('bookings.passShow'))}</text>` +
    `</svg>`
  )
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** Draws the SVG onto a canvas and returns a PNG, which phones share and print easily. */
async function svgToPngBlob(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = PASS_WIDTH * 2
    canvas.height = PASS_HEIGHT * 2
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not make a PNG'))), 'image/png'),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Saves the pass as `pass-KR7-4PM.png`. If the browser cannot make a PNG it saves the SVG instead. */
export async function downloadPassImage(booking: Booking, locale: string, t: TFunction): Promise<void> {
  const svg = buildPassSvg(booking, locale, t)
  try {
    saveBlob(await svgToPngBlob(svg), `pass-${booking.passCode}.png`)
  } catch {
    saveBlob(new Blob([svg], { type: 'image/svg+xml' }), `pass-${booking.passCode}.svg`)
  }
}
