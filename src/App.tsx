import { useTranslation } from 'react-i18next'
import { NavLink, Route, Routes } from 'react-router-dom'
import { LanguageSwitch } from './components/LanguageSwitch'
import { BookingPage } from './features/booking/BookingPage'
import { MyBookingsPage } from './features/bookings/MyBookingsPage'
import { OutboxPage } from './features/dev/OutboxPage'
import { StaffPage } from './features/staff/StaffPage'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 font-medium ${
    isActive ? 'bg-indigo-700 text-white' : 'text-indigo-800 hover:bg-indigo-50'
  }`

function App() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto max-w-2xl p-4">
      {/* First tab stop: lets keyboard users jump past the header. */}
      <a
        href="#main"
        className="sr-only rounded-md bg-white px-3 py-2 font-medium text-indigo-800 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        {t('app.skip')}
      </a>
      <header>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold">{t('app.title')}</h1>
          <LanguageSwitch />
        </div>
        <nav aria-label={t('nav.label')} className="mb-6 flex gap-2">
          <NavLink to="/" end className={linkClass}>
            {t('nav.book')}
          </NavLink>
          <NavLink to="/my-bookings" className={linkClass}>
            {t('nav.myBookings')}
          </NavLink>
          {import.meta.env.DEV && (
            <NavLink to="/outbox" className={linkClass}>
              Outbox
            </NavLink>
          )}
          <NavLink to="/staff" className={linkClass}>
            {t('nav.staff')}
          </NavLink>
        </nav>
      </header>
      <main id="main" tabIndex={-1} className="outline-none">
        <Routes>
          <Route path="/" element={<BookingPage />} />
          <Route path="/my-bookings" element={<MyBookingsPage />} />
          <Route path="/staff" element={<StaffPage />} />
          {import.meta.env.DEV && <Route path="/outbox" element={<OutboxPage />} />}
        </Routes>
      </main>
    </div>
  )
}

export default App
