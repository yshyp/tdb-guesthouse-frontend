import { useTranslation } from 'react-i18next'
import { NavLink, Route, Routes } from 'react-router-dom'
import { DisplayMenu } from './accessibility/DisplayMenu'
import { HomeIcon } from './components/icons'
import { LanguageSwitch } from './components/LanguageSwitch'
import { BookingPage } from './features/booking/BookingPage'
import { MyBookingsPage } from './features/bookings/MyBookingsPage'
import { OutboxPage } from './features/dev/OutboxPage'
import { StaffPage } from './features/staff/StaffPage'

/** Tab-style links. NavLink sets aria-current="page" on the active one, so it is announced too. */
const tabClass = ({ isActive }: { isActive: boolean }) =>
  `-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium ${
    isActive
      ? 'border-brand-700 text-brand-800'
      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
  }`

function App() {
  const { t } = useTranslation()
  return (
    <div className="min-h-screen bg-white">
      {/* First tab stop: lets keyboard users jump past the header. */}
      <a
        href="#main"
        className="sr-only rounded-md bg-brand-700 px-3 py-2 font-medium text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10"
      >
        {t('app.skip')}
      </a>
      <header className="border-b border-slate-200 bg-white">
        {/* relative: the Display panel is positioned against this box. */}
        <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-md bg-brand-700 text-white">
                <HomeIcon className="size-5" />
              </span>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">{t('app.title')}</h1>
            </div>
            <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2 sm:gap-3">
              <DisplayMenu />
              <LanguageSwitch />
            </div>
          </div>
          {/* Scrolls sideways on narrow screens instead of wrapping, so longer Malayalam labels never break the bar. */}
          <nav aria-label={t('nav.label')} className="-mx-1 flex overflow-x-auto">
            <NavLink to="/" end className={tabClass}>
              {t('nav.book')}
            </NavLink>
            <NavLink to="/my-bookings" className={tabClass}>
              {t('nav.myBookings')}
            </NavLink>
            {import.meta.env.DEV && (
              <NavLink to="/outbox" className={tabClass}>
                Outbox
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-600 uppercase">
                  dev
                </span>
              </NavLink>
            )}
            <NavLink to="/staff" className={tabClass}>
              {t('nav.staff')}
            </NavLink>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-6 outline-none sm:px-6 sm:py-8">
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
