import { qrPath } from '../lib/qr'

/** A QR code as inline SVG. The title gives it an accessible name. */
export function QrCodeSvg({ value, size, title }: { value: string; size: number; title: string }) {
  const { path, viewSize } = qrPath(value)
  return (
    <svg
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      width={size}
      height={size}
      role="img"
      shapeRendering="crispEdges"
      className="shrink-0"
    >
      <title>{title}</title>
      <rect width={viewSize} height={viewSize} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
