import QRCode from 'qrcode'

/** One SVG path that draws every dark square of the QR code for `value`. */
export function qrPath(value: string, margin = 2): { path: string; viewSize: number } {
  const { size, data } = QRCode.create(value, { errorCorrectionLevel: 'M' }).modules
  let path = ''
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (data[y * size + x]) path += `M${x + margin} ${y + margin}h1v1h-1z`
    }
  }
  return { path, viewSize: size + margin * 2 }
}
