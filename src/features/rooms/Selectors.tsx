import { useTranslation } from 'react-i18next'
import type { GuestHouse } from '../../api/types'
import { ui } from '../../components/ui'
import { useLocale, usePickText } from '../../i18n/useLocale'
import { formatNight } from '../../lib/dates'

interface GuestHouseSelectProps {
  guestHouses: GuestHouse[]
  value: string
  onChange: (id: string) => void
}

export function GuestHouseSelect({ guestHouses, value, onChange }: GuestHouseSelectProps) {
  const { t } = useTranslation()
  const pick = usePickText()
  return (
    <div>
      <label htmlFor="guest-house" className={ui.label}>
        {t('rooms.guestHouse')}
      </label>
      <select id="guest-house" className={ui.input} value={value} onChange={(e) => onChange(e.target.value)}>
        {guestHouses.map((g) => {
          const name = pick(g.name)
          return (
            <option key={g.id} value={g.id} lang={name.lang}>
              {name.value}
            </option>
          )
        })}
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
      <label htmlFor="night" className={ui.label}>
        {t('rooms.night')}
      </label>
      <select id="night" className={ui.input} value={value} onChange={(e) => onChange(e.target.value)}>
        {nights.map((date) => (
          <option key={date} value={date}>
            {formatNight(date, locale)}
          </option>
        ))}
      </select>
    </div>
  )
}
