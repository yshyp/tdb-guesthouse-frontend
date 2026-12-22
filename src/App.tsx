import { NavLink, Route, Routes } from 'react-router-dom'
import { BookingPage } from './features/booking/BookingPage'
import { MyBookingsPage } from './features/bookings/MyBookingsPage'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 font-medium ${
    isActive ? 'bg-indigo-700 text-white' : 'text-indigo-800 hover:bg-indigo-50'
  }`

function App() {
  return (
    <div className="mx-auto max-w-2xl p-4">
      <header>
        <h1 className="mb-4 text-2xl font-semibold">Guest House Booking</h1>
        <nav aria-label="Main" className="mb-6 flex gap-2">
          <NavLink to="/" end className={linkClass}>
            Book a room
          </NavLink>
          <NavLink to="/my-bookings" className={linkClass}>
            My bookings
          </NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<BookingPage />} />
          <Route path="/my-bookings" element={<MyBookingsPage />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
