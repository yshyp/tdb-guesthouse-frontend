import { BookingPage } from './features/booking/BookingPage'

function App() {
  return (
    <div className="mx-auto max-w-2xl p-4">
      <header>
        <h1 className="mb-6 text-2xl font-semibold">Guest House Booking</h1>
      </header>
      <main>
        <BookingPage />
      </main>
    </div>
  )
}

export default App
