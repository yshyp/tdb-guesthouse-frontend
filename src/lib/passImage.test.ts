import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import type { Booking } from '../api/types'
import { buildPassSvg, svgDataUrl } from './passImage'

const booking: Booking = {
  id: 'BK-0001',
  guestHouseId: 'pamba',
  guestHouseName: { en: 'Pamba <Guest> & House', ml: 'പമ്പ ഗസ്റ്റ് ഹൗസ്' },
  date: '2026-12-23',
  roomTypeId: 'deluxe',
  roomTypeName: { en: 'Deluxe Room', ml: 'ഡീലക്സ് മുറി' },
  name: 'Anil "AK" Kumar',
  phone: '9876543210',
  email: null,
  rooms: 2,
  status: 'confirmed',
  passCode: 'KR7-4PM',
  checkInAt: '2026-12-23T08:30:00.000Z',
  checkedInAt: null,
  createdAt: '2026-12-22T04:00:00.000Z',
}

describe('buildPassSvg', () => {
  it('contains the code, the details and a QR, and no phone number', () => {
    const svg = buildPassSvg(booking, 'en-IN', i18n.getFixedT('en'))
    expect(svg).toContain('KR7-4PM')
    expect(svg).toContain('Deluxe Room')
    expect(svg).toContain('2:00 pm IST')
    expect(svg).toContain('<path d="M')
    expect(svg).not.toContain('9876543210')
  })

  it('escapes text so names cannot break the picture or inject markup', () => {
    const svg = buildPassSvg(booking, 'en-IN', i18n.getFixedT('en'))
    expect(svg).toContain('Pamba &lt;Guest&gt; &amp; House')
    expect(svg).toContain('Anil &quot;AK&quot; Kumar')
    expect(svg).not.toContain('<Guest>')
  })

  it('is written in Malayalam when asked', () => {
    const svg = buildPassSvg(booking, 'ml-IN', i18n.getFixedT('ml'))
    expect(svg).toContain('നിങ്ങളുടെ ബുക്കിംഗ് പാസ്')
  })

  it('makes a data URL that browsers can show in an img tag', () => {
    expect(svgDataUrl('<svg/>')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E')
  })
  it('uses the Malayalam names on a Malayalam pass', () => {
    const svg = buildPassSvg(booking, 'ml-IN', i18n.getFixedT('ml'))
    expect(svg).toContain('പമ്പ ഗസ്റ്റ് ഹൗസ്')
    expect(svg).toContain('ഡീലക്സ് മുറി')
    expect(svg).not.toContain('Deluxe Room')
  })
})
