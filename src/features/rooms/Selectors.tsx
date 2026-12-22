import { useTranslation } from 'react-i18next'
import type { GuestHouse } from '../../api/types'
import { useLocale } from '../../i18n/useLocale'
import { formatNight } from '../../lib/dates'

const selectClass =
  'w-full rounded-md border border-slate-400 bg-white px-3 py-2 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600'

interface GuestHouseSelectProps {
  guestHouses: GuestHouse[]
  value: string
  onChange: (id: string) => void
}

export function GuestHouseSelect({ guestHouses, value, onChange }: GuestHouseSelectProps) {
  const { t } = useTranslation()
  return (
    <div>
      <label htmlFor="guest-house" className="mb-1 block font-medium">
        {t('rooms.guestHouse')}
      </label>
      <select
        id="guest-house"
        className={selectClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {guestHouses.map((g) => (
          <option key={g.id} value={g.id} lang="en">
            {g.name}
          </option>
        ))}
      </select>
    </div>
  )
}

interface NightSelectProps {
  nights: string[]
  value: string
  onChange: (date: string) => void
}

export function NightSelect({ nights, value, onChange }: NightSelectProps) {
  const { t } = useTranslation()
  const locale = useLocale()
  return (
    <div>
      <label htmlFor="night" className="mb-1 block font-medium">
        {t('rooms.night')}
      </label>
      <select
        id="night"
        className={selectClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {nights.map((date) => (
          <option key={date} value={date}>
            {formatNight(date, locale)}
          </option>
        ))}
      </select>
    </div>
  )
}
